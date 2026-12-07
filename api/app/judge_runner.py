"""Run submitted code inside a disposable container on the configured judge host."""

import json
import os
import selectors
import subprocess
import time
from uuid import uuid4

IMAGE = 'python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016'
OUTPUT_LIMIT = 16 * 1024
MEMORY_EXIT = 71
INPUT_ENDED_EXIT = 72
CONTAINER_PROGRAM = """
import io
import json
import resource
import sys

job = json.loads(sys.stdin.readline())
sys.stdin = io.StringIO(job["stdin"])
try:
    resource.setrlimit(resource.RLIMIT_AS, (64 * 1024 * 1024,) * 2)
    resource.setrlimit(resource.RLIMIT_NPROC, (16, 16))
    exec(compile(job["source"], "submission.py", "exec"), {"__name__": "__main__"})
except MemoryError:
    sys.exit(71)
except EOFError:
    sys.exit(72)
"""


def docker(*args, timeout=12):
    return subprocess.run(['docker', *args], capture_output=True, timeout=timeout, check=True)


def communicate_bounded(process, data, seconds):
    pending = memoryview(data)
    stdout = bytearray()
    output_size = 0
    deadline = time.monotonic() + seconds
    with selectors.DefaultSelector() as selector:
        for stream, event in ((process.stdin, selectors.EVENT_WRITE), (process.stdout, selectors.EVENT_READ),
                              (process.stderr, selectors.EVENT_READ)):
            os.set_blocking(stream.fileno(), False)
            selector.register(stream, event)
        while selector.get_map():
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                return 'time_limit', ''
            for event, _ in selector.select(remaining):
                stream = event.fileobj
                if stream is process.stdin:
                    try:
                        sent = os.write(event.fd, pending)
                    except BrokenPipeError:
                        sent = len(pending)
                    pending = pending[sent:]
                    if not pending:
                        selector.unregister(stream)
                        stream.close()
                    continue
                chunk = os.read(event.fd, 4096)
                if not chunk:
                    selector.unregister(stream)
                    continue
                output_size += len(chunk)
                if output_size > OUTPUT_LIMIT:
                    return 'output_limit', ''
                if stream is process.stdout:
                    stdout.extend(chunk)
    try:
        process.wait(timeout=max(deadline - time.monotonic(), 0.001))
    except subprocess.TimeoutExpired:
        return 'time_limit', ''
    return 'completed', stdout.decode('utf-8', errors='replace')


def run_case(source, stdin, *, slot=None):
    name = f'astudio-judge-slot-{slot}' if slot else 'astudio-judge-' + uuid4().hex
    image = os.getenv('STUDIO_JUDGE_IMAGE', IMAGE)
    runtime = os.getenv('STUDIO_JUDGE_RUNTIME')
    runtime_args = ['--runtime', runtime] if runtime else []
    # Docker's cgroup also contains gVisor's own threads and memory overhead.
    process_limit, memory = ('96', '128m') if runtime == 'runsc' else ('16', '64m')
    try:
        if slot and docker('ps', '-aq', '--filter', f'name=^/{name}$').stdout.strip():
            docker('rm', '-f', name)
        docker('create', '--name', name, '--label', 'algorithm-studio.judge=true', '--pull', 'never',
               '--interactive', '--network', 'none', '--read-only', '--ipc', 'none',
               '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
               '--user', '65534:65534', '--pids-limit', process_limit, '--cpus', '0.5',
               '--memory', memory, '--memory-swap', memory, '--ulimit', 'core=0',
               '--log-driver', 'none', *runtime_args, image, 'python', '-ISBu', '-c', CONTAINER_PROGRAM)
        payload = (json.dumps({'source':source, 'stdin':stdin}) + '\n').encode()
        with subprocess.Popen(['docker', 'start', '--attach', '--interactive', name],
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE) as process:
            try:
                status, output = communicate_bounded(process, payload, seconds=4)
            finally:
                if process.poll() is None:
                    process.kill()
        if status != 'completed':
            return status, ''
        state = json.loads(docker('inspect', '--format', '{{json .State}}', name).stdout)
        if state['OOMKilled'] or state['ExitCode'] == MEMORY_EXIT:
            return 'memory_limit', ''
        if state['Error'] or state['Running']:
            return 'judge_error', ''
        if state['ExitCode'] == INPUT_ENDED_EXIT:
            return 'input_ended', output
        if state['ExitCode']:
            return 'runtime_error', ''
        return 'completed', output
    except (OSError, ValueError, subprocess.SubprocessError):
        return 'judge_error', ''
    finally:
        try:
            docker('rm', '-f', name)
        except (OSError, subprocess.SubprocessError):
            pass


def grade(source, cases, *, run=run_case, examples=None):
    passed = 0
    verdict = 'accepted'
    for case in cases:
        status, output = run(source, case['stdin'])
        matches = status == 'completed' and output.split() == case['expected'].split()
        if examples is not None:
            examples.append({
                'status': ('accepted' if matches else 'wrong_answer') if status == 'completed' else status,
                'output': output,
            })
        if status == 'judge_error':
            return status, None
        if status != 'completed':
            verdict = 'runtime_error' if status == 'input_ended' else status
            break
        if matches:
            passed += 1
        elif verdict == 'accepted':
            verdict = 'wrong_answer'
    return verdict, (100 * passed) // len(cases)

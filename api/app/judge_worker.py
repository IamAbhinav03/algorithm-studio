"""Drain the Python submission queue. Run on the isolated judge host."""

import argparse
import fcntl
from functools import partial
import os
from pathlib import Path
import tempfile
import time
from uuid import uuid4

from psycopg.types.json import Jsonb

from .db import connect
from .judge_runner import grade, run_case


def claim():
    with connect() as conn, conn.cursor() as cur:
        cur.execute("UPDATE python_submissions SET status='judge_error',lease_until=NULL,lease_token=NULL "
                    "WHERE status='running' AND lease_until<=now() AND deliveries>=3")
        cur.execute("""
            WITH next AS (
                SELECT id,user_id FROM python_submissions
                WHERE status='queued' OR (status='running' AND lease_until<=now() AND deliveries<3)
                ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
            )
            UPDATE python_submissions job SET status='running',deliveries=deliveries+1,
                lease_until=now()+interval '15 minutes',lease_token=%s
            FROM next WHERE job.id=next.id AND job.user_id=next.user_id
            RETURNING job.*
        """, (uuid4(),))
        return cur.fetchone()


def finish(job, status, score, examples=None):
    with connect() as conn, conn.cursor() as cur:
        cur.execute("UPDATE python_submissions SET status=%s,score=%s,example_results=%s,lease_until=NULL,lease_token=NULL "
                    "WHERE id=%s AND user_id=%s AND lease_token=%s AND status='running'",
                    (status, score, Jsonb(examples) if examples is not None else None,
                     job['id'], job['user_id'], job['lease_token']))
        return cur.rowcount == 1


def run_once(slot):
    job = claim()
    if not job:
        return False
    examples = [] if job['mode'] == 'examples' else None
    verdict, score = grade(job['source'], job['cases'], run=partial(run_case, slot=slot), examples=examples)
    finish(job, verdict, score, examples)
    return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--once', action='store_true')
    parser.add_argument('--slot', type=int, choices=(1, 2), default=1)
    args = parser.parse_args()
    if os.getenv('STUDIO_ENABLE_PYTHON_JUDGE') != 'true':
        raise SystemExit('Enable the Python judge on this dedicated worker first.')
    lock_dir = Path(os.getenv('STUDIO_JUDGE_LOCK_DIR') or Path(tempfile.gettempdir()) / f'astudio-judge-{os.getuid()}')
    lock_dir.mkdir(mode=0o700, exist_ok=True)
    with (lock_dir / f'slot-{args.slot}.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit(f'Judge slot {args.slot} is already running.') from None
        if args.once:
            run_once(args.slot)
            return
        while True:
            if not run_once(args.slot):
                time.sleep(1)


if __name__ == '__main__':
    main()

import os

import pytest

from app.judge_runner import grade, run_case


@pytest.mark.skipif(os.getenv('STUDIO_TEST_JUDGE_DOCKER') != 'true', reason='Requires a disposable Docker judge')
@pytest.mark.parametrize(('source', 'expected'), [
    ('print(int(input()) * 2)', ('completed', '6\n')),
    ('while True: pass', ('time_limit', '')),
    ('print(len(bytearray(100 * 1024 * 1024)))', ('memory_limit', '')),
    ('raise MemoryError', ('memory_limit', '')),
    ('print("x" * 50000)', ('output_limit', '')),
    ('raise ValueError("bad input")', ('runtime_error', '')),
])
def test_real_sandbox_verdict(source, expected):
    assert run_case(source, '3\n') == expected


def test_grade_scores_aggregate_without_publishing_cases(monkeypatch):
    monkeypatch.setattr('app.judge_runner.run_case', lambda _, data: ('completed', data))
    cases = [{'stdin': '2\n', 'expected': '2'}, {'stdin': '3\n', 'expected': '4'}]
    assert grade('test source', cases) == ('wrong_answer', 50)

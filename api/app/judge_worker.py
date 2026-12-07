"""Drain the Python submission queue. Run on the isolated judge host."""

import argparse
import os
import time
from uuid import uuid4

from .db import connect
from .judge_runner import grade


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


def finish(job, status, score):
    with connect() as conn, conn.cursor() as cur:
        cur.execute("UPDATE python_submissions SET status=%s,score=%s,lease_until=NULL,lease_token=NULL "
                    "WHERE id=%s AND user_id=%s AND lease_token=%s AND status='running'",
                    (status, score, job['id'], job['user_id'], job['lease_token']))
        return cur.rowcount == 1


def run_once():
    job = claim()
    if not job:
        return False
    verdict, score = grade(job['source'], job['cases'])
    finish(job, verdict, score)
    return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--once', action='store_true')
    args = parser.parse_args()
    if os.getenv('STUDIO_ENABLE_PYTHON_JUDGE') != 'true':
        raise SystemExit('Enable the Python judge on this dedicated worker first.')
    if args.once:
        run_once()
        return
    while True:
        if not run_once():
            time.sleep(1)


if __name__ == '__main__':
    main()

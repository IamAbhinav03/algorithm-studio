"""Publish the built-in Python problem without creating a sign-in account."""
from uuid import UUID

from psycopg.types.json import Jsonb

from .db import connect
from .publish_sample import SAMPLE_OWNER_ID

SAMPLE_ID = UUID('d9e84f2a-240b-4d66-b738-4c66f470d234')
SAMPLE = {
    'title': 'Merge two sorted lists',
    'statement': (
        'You are given two lists of integers, each already sorted from smallest to largest. '
        'Merge them into one sorted list. Keep every number, including duplicates. '
        'Aim for O(n + m) time by taking the next number from one of the two lists.\n\n'
        'Input\n'
        'The first line contains n and m, the two list lengths. The second line contains n integers '
        'for the first list. The third line contains m integers for the second list. '
        'A list of length zero is represented by a blank line.\n\n'
        'Output\n'
        'Print one line of space-separated integers in sorted order, without brackets or commas. '
        'In Python, print(*result) prints the values in this format. If both lists are empty, print a blank line.\n\n'
        'Constraints\n'
        '0 ≤ n, m ≤ 100. Every value is between −1,000 and 1,000.\n\n'
        'In the first example, take 1 from the first list, then 2 from each list. '
        'Continue with 6, 7 and 9, keeping both copies of 2.'
    ),
    'draft_code': (
        'def merge(left, right):\n'
        '    # Return the merged list here.\n'
        '    return []\n\n'
        'n, m = map(int, input().split())\n'
        'left = list(map(int, input().split()))\n'
        'right = list(map(int, input().split()))\n'
        'print(*merge(left, right))\n'
    ),
    'cases': [
        {'stdin': '3 3\n1 2 7\n2 6 9\n', 'expected': '1 2 2 6 7 9\n', 'public': True},
        {'stdin': '0 3\n\n-5 0 0\n', 'expected': '-5 0 0\n', 'public': True},
        {'stdin': '0 0\n\n\n', 'expected': '\n', 'public': False},
        {'stdin': '3 0\n-8 -3 10\n\n', 'expected': '-8 -3 10\n', 'public': False},
        {'stdin': '4 2\n-1000 -2 -2 1000\n-3 1000\n', 'expected': '-1000 -3 -2 -2 1000 1000\n', 'public': False},
        {'stdin': '1 4\n0\n-7 -1 0 2\n', 'expected': '-7 -1 0 0 2\n', 'public': False},
    ],
}


def publish_python_sample():
    with connect() as conn, conn.cursor() as cur:
        cur.execute('INSERT INTO users (id,name) VALUES (%s,%s) ON CONFLICT DO NOTHING',
                    (SAMPLE_OWNER_ID, 'Algorithm Studio'))
        content = Jsonb(SAMPLE)
        cur.execute('''
            INSERT INTO python_challenges(id,owner_id,draft,revision,published_revision,published)
            VALUES (%s,%s,%s,2,1,%s)
            ON CONFLICT (id) DO UPDATE SET
                draft=EXCLUDED.draft, published=EXCLUDED.published, revision=3, published_revision=2
            WHERE python_challenges.owner_id=EXCLUDED.owner_id
                AND python_challenges.revision=2
                AND python_challenges.published_revision=1
                AND python_challenges.draft=python_challenges.published
                AND python_challenges.published<>EXCLUDED.published
        ''', (SAMPLE_ID, SAMPLE_OWNER_ID, content, content))
    return SAMPLE_ID


if __name__ == '__main__':
    print(f'Published Python sample: {publish_python_sample()}')

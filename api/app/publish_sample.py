"""Publish the sample challenge without creating sign-in accounts or fixtures."""
from psycopg.types.json import Jsonb

from .db import connect

SAMPLE_OWNER_ID = 'algorithm-studio-sample'
SAMPLE_CONTENT = {
    'title': 'Merge sort: Which value goes first?',
    'description': 'Compare the first values of two sorted halves. Decide which value to take when they tie.',
    'template': 'merge-sort',
    'cases': [
        {'input': [4, 2, 7, 2], 'expected': [2, 2, 4, 7], 'public': True},
        {'input': [9, 0, 9, -1], 'expected': [-1, 0, 9, 9], 'public': False},
        {'input': [3, 3, 3], 'expected': [3, 3, 3], 'public': False},
    ],
}


def publish_sample():
    with connect() as conn, conn.cursor() as cur:
        cur.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))', (SAMPLE_OWNER_ID,))
        cur.execute('SELECT id FROM challenges WHERE owner_id=%s', (SAMPLE_OWNER_ID,))
        existing = cur.fetchone()
        if existing:
            return existing['id']

        cur.execute('INSERT INTO users (id,name) VALUES (%s,%s) ON CONFLICT DO NOTHING',
                    (SAMPLE_OWNER_ID, 'Algorithm Studio'))
        content = Jsonb(SAMPLE_CONTENT)
        cur.execute('INSERT INTO challenges (owner_id,draft) VALUES (%s,%s) RETURNING id',
                    (SAMPLE_OWNER_ID, content))
        challenge_id = cur.fetchone()['id']
        cur.execute('INSERT INTO publications (challenge_id,version,content) VALUES (%s,1,%s) RETURNING id',
                    (challenge_id, content))
        publication_id = cur.fetchone()['id']
        cur.execute('UPDATE challenges SET current_publication_id=%s,revision=2 WHERE id=%s',
                    (publication_id, challenge_id))
        return challenge_id


if __name__ == '__main__':
    print(f'Published sample challenge: {publish_sample()}')

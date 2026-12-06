"""Explicit, repeatable seed for a published synthetic practice challenge."""
from psycopg.types.json import Jsonb
from .db import connect, setup


def seed():
    setup(seed_fixtures=True)
    content = {'title':'Sort a small array', 'description':'Put the numbers in ascending order.', 'template':'merge-sort', 'cases':[{'input':[4,2,7,2], 'expected':[2,2,4,7], 'public':True}, {'input':[9,0,9,-1], 'expected':[-1,0,9,9], 'public':False}]}
    with connect() as conn, conn.cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(hashtextextended('studio-sample-seed',0))")
        cur.execute("SELECT challenge_id FROM fixture_seeds WHERE key='merge-sort-sample-v1'")
        row=cur.fetchone()
        if row: return row['challenge_id']
        cur.execute("INSERT INTO challenges(owner_id,draft) VALUES ('professor',%s) RETURNING id",(Jsonb(content),))
        challenge_id=cur.fetchone()['id']
        cur.execute('INSERT INTO publications(challenge_id,version,content) VALUES (%s,1,%s) RETURNING id',(challenge_id,Jsonb(content)))
        cur.execute('UPDATE challenges SET current_publication_id=%s WHERE id=%s',(cur.fetchone()['id'],challenge_id))
        cur.execute("INSERT INTO fixture_seeds VALUES ('merge-sort-sample-v1',%s)",(challenge_id,))
        return challenge_id

if __name__ == '__main__':
    print(f'Sample challenge: {seed()}')

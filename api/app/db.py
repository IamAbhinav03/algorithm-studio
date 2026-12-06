import os
from pathlib import Path
import psycopg
from psycopg.rows import dict_row


class DatabaseUnavailable(RuntimeError):
    pass


def connect():
    url = os.environ.get('STUDIO_DATABASE_URL')
    if not url or url.startswith('@Microsoft.KeyVault('):
        raise DatabaseUnavailable('Database connection is not configured')
    try:
        return psycopg.connect(url, row_factory=dict_row)
    except psycopg.OperationalError as exc:
        raise DatabaseUnavailable('Database connection failed') from exc


def migrate(cur):
    for migration in sorted((Path(__file__).parents[1] / 'migrations').glob('*.sql')):
        cur.execute(migration.read_text())


def setup(*, seed_fixtures=False):
    with connect() as conn:
        with conn.cursor() as cur:
            migrate(cur)
            if seed_fixtures:
                for actor, name, roles in [('student','Student',['student']), ('student-2','Student 2',['student']), ('ta','Teaching assistant',['student','ta']), ('professor','Professor',['professor']), ('admin','Administrator',['admin'])]:
                    cur.execute('INSERT INTO users VALUES (%s,%s) ON CONFLICT DO NOTHING', (actor,name))
                    for role in roles:
                        cur.execute('INSERT INTO roles VALUES (%s,%s) ON CONFLICT DO NOTHING', (actor,role))

if __name__ == '__main__':
    setup()

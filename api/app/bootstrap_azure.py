"""Initialise the Azure schema and grant the web app its database privileges."""

import os

import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict

from .db import migrate


def bootstrap(admin_url: str, runtime_url: str) -> None:
    runtime = conninfo_to_dict(runtime_url)
    if runtime.get('user') != 'studio_runtime' or not runtime.get('password'):
        raise ValueError('Invalid runtime database credentials')

    role = sql.Identifier(runtime['user'])
    password = sql.Literal(runtime['password'])
    with psycopg.connect(admin_url) as conn, conn.cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(hashtext('algorithm-studio-bootstrap'))")
        migrate(cur)
        cur.execute('SELECT 1 FROM pg_roles WHERE rolname = %s', (runtime['user'],))
        command = sql.SQL('ALTER ROLE {} LOGIN PASSWORD {}' if cur.fetchone()
                          else 'CREATE ROLE {} LOGIN PASSWORD {}')
        cur.execute(command.format(role, password))
        cur.execute(sql.SQL('GRANT CONNECT ON DATABASE {} TO {}').format(
            sql.Identifier(conn.info.dbname), role))
        cur.execute(sql.SQL('GRANT USAGE ON SCHEMA public TO {}').format(role))
        cur.execute(sql.SQL(
            'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {}'
        ).format(role))
        cur.execute(sql.SQL(
            'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {}'
        ).format(role))


if __name__ == '__main__':
    try:
        bootstrap(os.environ['STUDIO_BOOTSTRAP_DATABASE_URL'], os.environ['STUDIO_DATABASE_URL'])
    except (psycopg.Error, KeyError, ValueError) as exc:
        # Connection and SQL error text can include credentials. Log only the type.
        raise SystemExit(f'Database bootstrap failed ({type(exc).__name__})') from None
    print('Database bootstrap complete.')

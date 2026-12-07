"""Initialise the Azure schema and grant the web app its database privileges."""

import os

import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict

from .db import migrate


def bootstrap(admin_url: str, runtime_url: str, judge_password: str | None = None) -> None:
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
        if judge_password:
            cur.execute("SELECT 1 FROM pg_roles WHERE rolname = 'studio_judge'")
            command = 'ALTER ROLE' if cur.fetchone() else 'CREATE ROLE'
            cur.execute(sql.SQL(command + ' studio_judge LOGIN PASSWORD {}').format(sql.Literal(judge_password)))
            cur.execute(sql.SQL('GRANT CONNECT ON DATABASE {} TO studio_judge').format(
                sql.Identifier(conn.info.dbname)))
            cur.execute('GRANT USAGE ON SCHEMA public TO studio_judge')
            cur.execute('GRANT SELECT ON python_submissions TO studio_judge')
            cur.execute('GRANT UPDATE (status,score,example_results,lease_until,lease_token,deliveries) '
                        'ON python_submissions TO studio_judge')


if __name__ == '__main__':
    try:
        judge_password = os.getenv('STUDIO_JUDGE_DB_PASSWORD')
        if judge_password and judge_password.startswith('@Microsoft.KeyVault('):
            raise ValueError('Judge password reference is pending')
        bootstrap(os.environ['STUDIO_BOOTSTRAP_DATABASE_URL'], os.environ['STUDIO_DATABASE_URL'], judge_password)
    except (psycopg.Error, KeyError, ValueError) as exc:
        # Connection and SQL error text can include credentials. Log only the type.
        raise SystemExit(f'Database bootstrap failed ({type(exc).__name__})') from None
    print('Database bootstrap complete.')

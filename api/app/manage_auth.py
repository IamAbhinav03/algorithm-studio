import argparse
from getpass import getpass
import re
from uuid import uuid4

from .auth import GOOGLE_ISSUER, password_hasher
from .db import connect


def set_test_account(email, name):
    password = getpass('Test account password: ')
    if not 12 <= len(password) <= 256:
        raise SystemExit('Choose a password with 12 to 256 characters.')
    if password != getpass('Confirm password: '):
        raise SystemExit('Passwords differ.')
    hashed = password_hasher.hash(password)
    with connect() as conn, conn.cursor() as cur:
        cur.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))', ('test:' + email,))
        cur.execute('SELECT user_id FROM auth_test_accounts WHERE email=%s', (email,))
        existing = cur.fetchone()
        if existing:
            cur.execute('UPDATE auth_test_accounts SET password_hash=%s,enabled=true WHERE email=%s', (hashed,email))
            cur.execute('DELETE FROM auth_sessions WHERE user_id=%s', (existing['user_id'],))
        else:
            user_id = str(uuid4())
            cur.execute('INSERT INTO users VALUES (%s,%s)', (user_id, name[:150]))
            cur.execute('INSERT INTO auth_test_accounts(email,user_id,password_hash) VALUES (%s,%s,%s)', (email,user_id,hashed))
            cur.execute("INSERT INTO roles VALUES (%s,'student')", (user_id,))


def disable_test_account(email):
    with connect() as conn, conn.cursor() as cur:
        cur.execute('UPDATE auth_test_accounts SET enabled=false WHERE email=%s RETURNING user_id', (email,))
        account = cur.fetchone()
        if not account:
            raise SystemExit('Test account was not found.')
        cur.execute('DELETE FROM auth_sessions WHERE user_id=%s', (account['user_id'],))


def bootstrap_admin(email):
    with connect() as conn, conn.cursor() as cur:
        cur.execute('SELECT user_id FROM auth_identities WHERE issuer=%s AND email=%s', (GOOGLE_ISSUER,email))
        users = cur.fetchall()
        if len(users) != 1:
            raise SystemExit('Expected one verified Workspace user. Have the account sign in first.')
        cur.execute("INSERT INTO roles VALUES (%s,'admin') ON CONFLICT DO NOTHING", (users[0]['user_id'],))


def main():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest='command', required=True)
    for command in ('allow-test', 'disable-test', 'bootstrap-admin'):
        sub = commands.add_parser(command)
        sub.add_argument('email')
        if command == 'allow-test':
            sub.add_argument('--name', required=True)
    args = parser.parse_args()
    email = args.email.strip().lower()
    if len(email) > 254 or not re.fullmatch(r'[^@\s]+@[^@\s]+', email):
        raise SystemExit('Provide a valid email address.')
    if args.command == 'allow-test':
        set_test_account(email, args.name)
    elif args.command == 'disable-test':
        disable_test_account(email)
    else:
        bootstrap_admin(email)


if __name__ == '__main__':
    main()

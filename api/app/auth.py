import base64
from dataclasses import dataclass
import hashlib
import os
import re
from secrets import compare_digest, token_urlsafe
from typing import Literal
from urllib.parse import urlencode, urlsplit
from uuid import uuid4

import httpx
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from pydantic import BaseModel, Field

from .db import connect

router = APIRouter(prefix='/api/auth')
GOOGLE_ISSUER = 'https://accounts.google.com'
SESSION_SECONDS = 8 * 60 * 60
LOOPBACK = {'localhost', '127.0.0.1', '::1'}
FIXTURE_IDS = {'student', 'student-2', 'ta', 'professor', 'admin'}
password_hasher = PasswordHasher()
dummy_hash = password_hasher.hash(token_urlsafe(32))


@dataclass(frozen=True)
class Settings:
    origin: str
    host: str
    secure: bool
    fixtures: bool
    test_login: bool
    google_client: str
    google_secret: str
    hosted_domain: str
    student_pattern: str
    admin_email: str
    admin_client: str
    admin_secret: str

    @property
    def google(self):
        return bool(self.google_client and self.google_secret and self.hosted_domain)

    @property
    def google_admin(self):
        return bool(self.admin_client and self.admin_secret
                    and not self.admin_secret.startswith('@Microsoft.KeyVault(')
                    and re.fullmatch(r'[a-z0-9.]+@gmail[.]com', self.admin_email))

    @property
    def redirect_uri(self):
        return self.origin + '/api/auth/google/callback'

    def cookie(self, name):
        return ('__Host-' if self.secure else '') + 'studio-' + name


@dataclass(frozen=True)
class Identity:
    session: str | None
    fixture: str | None


def settings():
    origin = os.getenv('STUDIO_PUBLIC_ORIGIN', 'http://127.0.0.1:4177').rstrip('/')
    url = urlsplit(origin)
    if (not url.hostname or url.path or url.query or url.fragment or url.username or url.password
            or (url.scheme != 'https' and not (url.scheme == 'http' and url.hostname in LOOPBACK))):
        raise RuntimeError('STUDIO_PUBLIC_ORIGIN must be an HTTPS origin or an HTTP loopback origin')
    client = os.getenv('STUDIO_GOOGLE_CLIENT_ID', '').strip()
    secret = os.getenv('STUDIO_GOOGLE_CLIENT_SECRET', '').strip()
    domain = os.getenv('STUDIO_GOOGLE_HOSTED_DOMAIN', '').strip().lower()
    student_pattern = os.getenv('STUDIO_STUDENT_EMAIL_PATTERN', '').strip()
    if student_pattern:
        re.compile(student_pattern)
    admin_email = os.getenv('STUDIO_GOOGLE_ADMIN_EMAIL', '').strip().lower()
    admin_client = os.getenv('STUDIO_GOOGLE_ADMIN_CLIENT_ID', '').strip()
    admin_secret = os.getenv('STUDIO_GOOGLE_ADMIN_CLIENT_SECRET', '').strip()
    if not admin_client and not admin_secret:
        admin_client, admin_secret = client, secret
    configured = bool(client or secret or domain or admin_email)
    return Settings(
        origin, url.hostname, url.scheme == 'https',
        url.hostname in LOOPBACK and not configured and os.getenv('STUDIO_ENABLE_FIXTURES', '').lower() == 'true',
        url.hostname in LOOPBACK and os.getenv('STUDIO_ENABLE_TEST_LOGIN', '').lower() == 'true',
        client, secret, domain, student_pattern, admin_email, admin_client, admin_secret,
    )


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def destination(value):
    if (value and value.startswith('/') and not value.startswith('//') and len(value) <= 300
            and '\\' not in value and not any(ord(ch) <= 32 or ord(ch) == 127 for ch in value)
            and (value == '/' or re.match(r'^/(lessons|challenges|practice|compare|profile|admin)(?:[/#?]|$)', value))):
        return value
    return '/challenges'


def verify_origin(request, config):
    if request.headers.get('origin') != config.origin or request.headers.get('x-studio-request') != '1':
        raise HTTPException(403, 'Request origin could not be verified')


def request_identity(request: Request) -> Identity:
    config = settings()
    session = request.cookies.get(config.cookie('session'))
    fixture = request.headers.get('x-studio-actor') if config.fixtures and request.url.hostname in LOOPBACK else None
    if request.method not in {'GET', 'HEAD', 'OPTIONS'} and session:
        verify_origin(request, config)
    return Identity(session, fixture)


def actor(cur, identity):
    if identity.session:
        cur.execute(
            'SELECT u.id,u.name FROM auth_sessions s JOIN users u ON u.id=s.user_id '
            'WHERE s.verifier_hash=%s AND s.expires_at>now()',
            (digest(identity.session),),
        )
    elif identity.fixture in FIXTURE_IDS:
        cur.execute('SELECT id,name FROM users WHERE id=%s', (identity.fixture,))
    else:
        raise HTTPException(401, 'Sign in to continue')
    user = cur.fetchone()
    if not user:
        raise HTTPException(401, 'Sign in to continue')
    cur.execute('SELECT role FROM roles WHERE user_id=%s ORDER BY role', (user['id'],))
    return {**user, 'roles': [row['role'] for row in cur.fetchall()], 'fixture': not bool(identity.session)}


def put_cookie(response, config, name, verifier, max_age):
    response.set_cookie(config.cookie(name), verifier, max_age=max_age, path='/',
                        secure=config.secure, httponly=True, samesite='lax')


def clear_cookie(response, config, name):
    response.delete_cookie(config.cookie(name), path='/', secure=config.secure, httponly=True, samesite='lax')


def establish_session(cur, request, response, config, user_id):
    previous = request.cookies.get(config.cookie('session'))
    if previous:
        cur.execute('DELETE FROM auth_sessions WHERE verifier_hash=%s', (digest(previous),))
    cur.execute('DELETE FROM auth_sessions WHERE expires_at<=now()')
    verifier = token_urlsafe(32)
    cur.execute('INSERT INTO auth_sessions VALUES (%s,%s,now()+make_interval(secs=>%s))',
                (digest(verifier), user_id, SESSION_SECONDS))
    put_cookie(response, config, 'session', verifier, SESSION_SECONDS)


@router.get('/methods')
def auth_methods(request: Request):
    config = settings()
    methods = {'google': config.google, 'test_login': config.test_login and request.url.hostname in LOOPBACK,
               'fixtures': config.fixtures and request.url.hostname in LOOPBACK}
    if config.google_admin:
        methods['google_admin'] = True
    return methods


@router.get('/google')
def google_start(request: Request, next: str = '', account: Literal['workspace', 'admin'] = 'workspace'):
    config = settings()
    admin_login = account == 'admin'
    if not (config.google_admin if admin_login else config.google):
        raise HTTPException(404, 'Google sign-in is unavailable')
    browser, verifier, state, nonce = (token_urlsafe(32) for _ in range(4))
    with connect() as conn, conn.cursor() as cur:
        cur.execute('DELETE FROM auth_google_flows WHERE expires_at<=now()')
        cur.execute('DELETE FROM auth_rate_limits WHERE expires_at<=now()')
        ip = request.client.host if request.client else 'unknown'
        if not charge_attempt(cur, 'google:' + ip, 120):
            raise HTTPException(429, 'Too many sign-in attempts. Try again later.')
        cur.execute(
            "INSERT INTO auth_google_flows (browser_hash,state_hash,verifier,nonce,destination,expires_at,admin_login) "
            "VALUES (%s,%s,%s,%s,%s,now()+interval '10 minutes',%s)",
            (digest(browser), digest(state), verifier, nonce, destination(next), admin_login),
        )
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
    params = {
        'client_id': config.admin_client if admin_login else config.google_client,
        'redirect_uri': config.redirect_uri, 'response_type': 'code',
        'scope': 'openid email profile', 'state': state, 'nonce': nonce,
        'code_challenge': challenge, 'code_challenge_method': 'S256',
    }
    if admin_login:
        params['prompt'] = 'select_account'
    else:
        params['hd'] = config.hosted_domain
    query = urlencode(params)
    response = RedirectResponse(GOOGLE_ISSUER + '/o/oauth2/v2/auth?' + query, status_code=303)
    put_cookie(response, config, 'google-flow', browser, 600)
    return response


def verify_google_claims(claims, client, nonce):
    if (claims.get('iss') not in {GOOGLE_ISSUER, 'accounts.google.com'}
            or claims.get('aud') != client
            or claims.get('azp', client) != client
            or claims.get('email_verified') is not True
            or not compare_digest(str(claims.get('nonce', '')), nonce)
            or not isinstance(claims.get('sub'), str) or not claims['sub']
            or not isinstance(claims.get('email'), str) or not claims['email']):
        raise ValueError('Invalid Google identity')
    return claims


def verify_workspace_claims(claims, config, nonce):
    verify_google_claims(claims, config.google_client, nonce)
    if not isinstance(claims.get('hd'), str) or claims['hd'].lower() != config.hosted_domain:
        raise ValueError('Google identity did not match the configured Workspace')
    return claims


def verify_admin_claims(claims, config, nonce):
    verify_google_claims(claims, config.admin_client, nonce)
    if claims.get('hd') or claims['email'].lower() != config.admin_email:
        raise ValueError('Google identity did not match the designated administrator')
    return claims


def exchange(code, flow, config):
    admin_login = flow['admin_login']
    client, secret = ((config.admin_client, config.admin_secret) if admin_login
                      else (config.google_client, config.google_secret))
    response = httpx.post('https://oauth2.googleapis.com/token', data={
        'code': code, 'client_id': client, 'client_secret': secret,
        'redirect_uri': config.redirect_uri, 'grant_type': 'authorization_code', 'code_verifier': flow['verifier'],
    }, timeout=10)
    response.raise_for_status()
    claims = id_token.verify_oauth2_token(response.json()['id_token'], GoogleRequest(), client)
    verify = verify_admin_claims if admin_login else verify_workspace_claims
    return verify(claims, config, flow['nonce'])


def register_google(cur, claims, config, admin_login):
    subject = claims['sub']
    email = claims['email'].lower()
    name = str(claims.get('name') or email.split('@')[0])[:150]
    cur.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))', (GOOGLE_ISSUER + ':' + subject,))
    if admin_login:
        cur.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))', ('google-admin:' + email,))
    cur.execute('SELECT email,subject FROM auth_google_admin WHERE email=%s OR subject=%s', (email, subject))
    pins = cur.fetchall()
    if pins and (not admin_login or pins != [{'email': email, 'subject': subject}]):
        return None
    cur.execute('SELECT user_id,email FROM auth_identities WHERE issuer=%s AND subject=%s', (GOOGLE_ISSUER, subject))
    existing = cur.fetchone()
    if existing:
        if admin_login and existing['email'] != email:
            return None
        cur.execute('UPDATE auth_identities SET email=%s WHERE issuer=%s AND subject=%s', (email, GOOGLE_ISSUER, subject))
        user_id = existing['user_id']
    else:
        user_id = str(uuid4())
        cur.execute('INSERT INTO users VALUES (%s,%s)', (user_id, name))
        cur.execute('INSERT INTO auth_identities VALUES (%s,%s,%s,%s)', (GOOGLE_ISSUER, subject, user_id, email))
        if not admin_login and config.student_pattern and re.fullmatch(config.student_pattern, email):
            cur.execute("INSERT INTO roles VALUES (%s,'student')", (user_id,))
    if admin_login and not pins:
        cur.execute('INSERT INTO auth_google_admin (email,subject) VALUES (%s,%s)', (email, subject))
        cur.execute("INSERT INTO roles VALUES (%s,'admin') ON CONFLICT DO NOTHING", (user_id,))
    return user_id


@router.get('/google/callback')
def google_callback(request: Request, state: str = '', code: str = ''):
    config = settings()
    failed = RedirectResponse('/sign-in?error=workspace', status_code=303)
    clear_cookie(failed, config, 'google-flow')
    browser = request.cookies.get(config.cookie('google-flow'))
    if not (config.google or config.google_admin) or not state or not browser:
        return failed
    with connect() as conn, conn.cursor() as cur:
        cur.execute('DELETE FROM auth_google_flows WHERE browser_hash=%s AND state_hash=%s AND expires_at>now() RETURNING *',
                    (digest(browser), digest(state)))
        flow = cur.fetchone()
    if not flow:
        return failed
    admin_login = flow['admin_login']
    if admin_login:
        failed.headers['location'] = '/sign-in?error=admin'
    if not code or not (config.google_admin if admin_login else config.google):
        return failed
    try:
        claims = exchange(code, flow, config)
    except (httpx.HTTPError, GoogleAuthError, ValueError, KeyError, TypeError):
        return failed
    response = RedirectResponse(flow['destination'], status_code=303)
    with connect() as conn, conn.cursor() as cur:
        user_id = register_google(cur, claims, config, admin_login)
        if user_id is None:
            return failed
        establish_session(cur, request, response, config, user_id)
    clear_cookie(response, config, 'google-flow')
    return response


class TestLogin(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)
    next: str = Field(default='', max_length=300)


def charge_attempt(cur, key, maximum):
    cur.execute(
        'INSERT INTO auth_rate_limits VALUES (%s,1,now()+interval \'15 minutes\') '
        'ON CONFLICT(bucket_key) DO UPDATE SET '
        'attempts=CASE WHEN auth_rate_limits.expires_at<=now() THEN 1 ELSE auth_rate_limits.attempts+1 END, '
        'expires_at=CASE WHEN auth_rate_limits.expires_at<=now() THEN EXCLUDED.expires_at ELSE auth_rate_limits.expires_at END '
        'WHERE auth_rate_limits.expires_at<=now() OR auth_rate_limits.attempts<%s RETURNING attempts',
        (digest(key), maximum),
    )
    return bool(cur.fetchone())


@router.post('/test-login')
def test_login(body: TestLogin, request: Request, response: Response):
    config = settings()
    if not config.test_login or request.url.hostname not in LOOPBACK:
        raise HTTPException(404, 'Test sign-in is unavailable')
    verify_origin(request, config)
    email = body.email.strip().lower()
    ip = request.client.host if request.client else 'unknown'
    with connect() as conn, conn.cursor() as cur:
        cur.execute('DELETE FROM auth_rate_limits WHERE expires_at<=now()')
        ip_allowed = charge_attempt(cur, 'ip:' + ip, 30)
        if ip_allowed:
            account_allowed = charge_attempt(cur, 'account:' + email, 8)
        else:
            account_allowed = False
        cur.execute('SELECT user_id,password_hash FROM auth_test_accounts WHERE email=%s AND enabled=true', (email,))
        account = cur.fetchone()
    if not ip_allowed or not account_allowed:
        raise HTTPException(429, 'Too many sign-in attempts. Try again later.')
    try:
        password_hasher.verify(account['password_hash'] if account else dummy_hash, body.password)
    except VerificationError:
        raise HTTPException(401, 'Email or password is incorrect') from None
    if not account:
        raise HTTPException(401, 'Email or password is incorrect')
    with connect() as conn, conn.cursor() as cur:
        cur.execute('SELECT user_id FROM auth_test_accounts WHERE email=%s AND password_hash=%s AND enabled=true FOR UPDATE',
                    (email, account['password_hash']))
        if not cur.fetchone():
            raise HTTPException(401, 'Email or password is incorrect')
        cur.execute('DELETE FROM auth_rate_limits WHERE bucket_key=%s', (digest('account:' + email),))
        establish_session(cur, request, response, config, account['user_id'])
    return {'destination': destination(body.next)}


@router.post('/logout', status_code=204)
def logout(request: Request):
    config = settings()
    verify_origin(request, config)
    verifier = request.cookies.get(config.cookie('session'))
    if verifier:
        with connect() as conn:
            conn.execute('DELETE FROM auth_sessions WHERE verifier_hash=%s', (digest(verifier),))
    response = Response(status_code=204)
    clear_cookie(response, config, 'session')
    return response

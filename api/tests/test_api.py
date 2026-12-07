import os
from uuid import uuid4
import pytest
from psycopg import sql
from psycopg.conninfo import make_conninfo
from fastapi.testclient import TestClient
from app.db import setup, connect
from app.main import app

@pytest.fixture
def client(monkeypatch):
    url = os.getenv('STUDIO_TEST_DATABASE_URL')
    if not url:
        pytest.skip('STUDIO_TEST_DATABASE_URL must point to a separate test database')

    schema_name = 'studio_test_' + uuid4().hex
    schema = sql.Identifier(schema_name)
    monkeypatch.setenv('STUDIO_DATABASE_URL', url)
    with connect() as conn:
        conn.execute(sql.SQL('CREATE SCHEMA {}').format(schema))

    try:
        monkeypatch.setenv('STUDIO_DATABASE_URL', make_conninfo(url, options='-c search_path=' + schema_name))
        monkeypatch.setenv('STUDIO_ENABLE_FIXTURES', 'true')
        setup(seed_fixtures=True)
        setup(seed_fixtures=True)
        with TestClient(app, base_url='http://127.0.0.1:4177') as test_client:
            yield test_client
    finally:
        monkeypatch.setenv('STUDIO_DATABASE_URL', url)
        with connect() as conn:
            conn.execute(sql.SQL('DROP SCHEMA {} CASCADE').format(schema))


def test_roles_and_fixture_gating(client,monkeypatch):
    student={'X-Studio-Actor':'student'}; admin={'X-Studio-Actor':'admin'}
    assert client.get('/api/me',headers=student).json()['roles']==['student']
    req=client.post('/api/role-requests',headers=student,json={'reason':'Help students review and practise algorithms.'}).json()
    assert client.post('/api/role-requests',headers=student,json={'reason':'Help students review and practise algorithms.'}).status_code==409
    assert client.post(f"/api/role-requests/{req['id']}/approve",headers=student).status_code==403
    assert client.post(f"/api/role-requests/{req['id']}/approve",headers=admin).status_code==200
    assert 'ta' in client.get('/api/me',headers=student).json()['roles']
    monkeypatch.setenv('STUDIO_ENABLE_FIXTURES','false')
    assert client.get('/api/me',headers=admin).status_code==401

def test_publication_retry_and_privacy(client):
    staff={'X-Studio-Actor':'professor'}; student={'X-Studio-Actor':'student'}
    draft={'title':'Sort','description':'Practice','template':'merge-sort','cases':[{'input':[2,1], 'expected':[1,2], 'public':True},{'input':[3,1], 'expected':[1,3], 'public':False}]}
    d=client.post('/api/staff/challenges',headers=staff,json=draft).json(); cid=d['id']
    assert client.get('/api/challenges', headers={'X-Studio-Actor': 'student'}).json()['items']==[]
    pub=client.post(f'/api/staff/challenges/{cid}/publish',headers=staff,json={'revision':1}).json()
    assert len(client.get(f'/api/challenges/{cid}', headers=student).json()['cases'])==1
    body={'submission_id':'one','publication_id':pub['publication_id'],'answer':[1,2]}
    first=client.post(f'/api/challenges/{cid}/attempts',headers=student,json=body)
    assert first.json()['score']==100
    assert client.post(f'/api/challenges/{cid}/attempts',headers=student,json=body).json()==first.json()
    assert client.get('/api/attempts/one',headers={'X-Studio-Actor':'student-2'}).status_code==404
    assert client.post(f'/api/staff/challenges/{cid}/publish',headers=staff,json={'revision':1}).status_code==409


def test_sample_and_feedback(client):
    from app.seed_sample import seed
    assert seed() == seed()
    assert len(client.get('/api/challenges', headers={'X-Studio-Actor': 'student'}).json()['items']) == 1
    challenge=client.get('/api/challenges', headers={'X-Studio-Actor': 'student'}).json()['items'][0]
    student={'X-Studio-Actor':'student'}; staff={'X-Studio-Actor':'professor'}
    path=f"/api/challenges/{challenge['id']}/attempts"
    body={'submission_id':'sample','publication_id':challenge['publication_id'],'answers':[[2,2,4,7]]}
    result=client.post(path,headers=student,json=body)
    assert result.status_code==200 and result.json()['rubric']=='all-public-cases'
    assert result.json()['scored_cases']==1
    assert len(client.get('/api/staff/attempts',headers=staff).json()['items'])==1
    feedback='/api/staff/attempts/student/sample/feedback'
    assert client.post(feedback,headers={'X-Studio-Actor':'ta'},json={'text':'Good work'}).status_code==403
    assert client.post(feedback,headers=staff,json={'text':'Good work'}).status_code==201
    assert client.get('/api/attempts/sample/feedback',headers=student).json()['items'][0]['text']=='Good work'
    assert client.get('/api/attempts/sample/feedback',headers={'X-Studio-Actor':'student-2'}).status_code==404


def test_resources_and_rewards(client,monkeypatch,tmp_path):
    from app.seed_sample import seed
    seed(); challenge=client.get('/api/challenges', headers={'X-Studio-Actor': 'student'}).json()['items'][0]
    student={'X-Studio-Actor':'student'}; staff={'X-Studio-Actor':'professor'}
    path=f"/api/challenges/{challenge['id']}/attempts"
    client.post(path,headers=student,json={'submission_id':'pdf','publication_id':challenge['publication_id'],'answer':[2,2,4,7]})
    monkeypatch.setenv('STUDIO_RESOURCE_DIR',str(tmp_path))
    pdf=b'%PDF-1.4\nexample\n%%EOF\n'; headers={**student,'Content-Type':'application/pdf'}
    upload=client.post('/api/attempts/pdf/resources',headers=headers,content=pdf)
    assert upload.status_code==201
    resource_id=upload.json()['id']
    assert client.get('/api/attempts/pdf/resources',headers=student).json()['items'][0]['id']==resource_id
    assert client.get(f'/api/resources/{resource_id}',headers=student).content==pdf
    assert client.get(f'/api/resources/{resource_id}',headers={'X-Studio-Actor':'student-2'}).status_code==403
    assert client.get(f'/api/resources/{resource_id}',headers=staff).content==pdf
    publication_resources = f"/api/publications/{challenge['publication_id']}/resources"
    attachment = client.post(publication_resources, headers={**staff, 'Content-Type': 'application/pdf'}, content=pdf)
    assert attachment.status_code == 201
    attachment_url = '/api/resources/' + attachment.json()['id']
    assert client.get(publication_resources).status_code == 401
    assert client.get(attachment_url).status_code == 401
    assert client.get(publication_resources, headers=student).status_code == 200
    assert client.get(attachment_url, headers=student).content == pdf
    assert client.post('/api/attempts/pdf/resources',headers=headers,content=b'bad').status_code==422
    monkeypatch.setenv('STUDIO_PDF_MAX_BYTES','3')
    assert client.post('/api/attempts/pdf/resources',headers=headers,content=pdf).status_code==413
    assert client.get(f"/api/challenges/{challenge['id']}/rankings",headers=student).status_code==404
    monkeypatch.setenv('STUDIO_ENABLE_REWARDS','true')
    ranking=f"/api/challenges/{challenge['id']}/rankings"
    assert client.get(ranking,headers=student).json()['items']==[]
    client.put('/api/me/rewards',headers=student,json={'visible':True,'display_name':'Learner'})
    assert client.get(ranking,headers=student).json()['items'][0]['display_name']=='Learner'
    assert len(client.get('/api/achievements',headers=student).json()['items'])==1


def test_strategy_scores_hidden_cases_without_disclosing_them(client):
    staff={'X-Studio-Actor':'professor'}; student={'X-Studio-Actor':'student'}
    draft={'title':'Stable sorting','description':'Practice','template':'merge-sort','cases':[{'input':[2,1], 'expected':[1,2], 'public':True},{'input':[4,4], 'expected':[4,4], 'public':False}]}
    cid=client.post('/api/staff/challenges',headers=staff,json=draft).json()['id']
    publication=client.post(f'/api/staff/challenges/{cid}/publish',headers=staff,json={'revision':1}).json()['publication_id']
    path=f'/api/challenges/{cid}/attempts'
    def submit(identifier,order,tie):
        return client.post(path,headers=student,json={'submission_id':identifier,'publication_id':publication,'strategy':{'order':order,'tie':tie}})
    stable=submit('stable','ascending','left')
    assert stable.status_code==200
    assert stable.json()['score']==100 and stable.json()['scored_cases']==2
    unstable=submit('unstable','ascending','right')
    assert unstable.json()['score']==50 and unstable.json()['rubric']=='strategy-all-cases'
    assert submit('descending','descending','left').json()['score']==50
    assert submit('unstable','ascending','right').json()==unstable.json()
    assert submit('unstable','ascending','left').status_code==409
    assert '4, 4' not in client.get(f'/api/challenges/{cid}', headers=student).text
    assert '4, 4' not in unstable.text
    assert client.post(path,headers=student,json={'submission_id':'invalid','publication_id':publication,'strategy':{'order':'code','tie':'left'}}).status_code==422


def test_password_session_access_csrf_logout_and_fixture_boundary(client, monkeypatch):
    from app import auth

    monkeypatch.setenv('STUDIO_ENABLE_FIXTURES', 'false')
    monkeypatch.setenv('STUDIO_ENABLE_TEST_LOGIN', 'true')
    monkeypatch.setenv('STUDIO_PUBLIC_ORIGIN', 'http://127.0.0.1:4177')
    headers = {'Origin': 'http://127.0.0.1:4177', 'X-Studio-Request': '1'}
    password = 'local-fixture-only-password'
    user_id = str(uuid4())
    with connect() as conn:
        conn.execute('INSERT INTO users VALUES (%s,%s)', (user_id, 'Local learner'))
        conn.execute("INSERT INTO roles VALUES (%s,'student')", (user_id,))
        conn.execute('INSERT INTO auth_test_accounts(email,user_id,password_hash) VALUES (%s,%s,%s)',
                     ('fixture@example.test', user_id, auth.password_hasher.hash(password)))

    assert client.get('/api/challenges').status_code == 401
    assert client.get('/api/me', headers={'X-Studio-Actor': 'admin'}).status_code == 401
    assert client.post('/api/role-requests').status_code == 401
    data = {'email': 'fixture@example.test', 'password': password, 'next': '//example.test'}
    assert client.post('/api/auth/test-login', json=data).status_code == 403
    response = client.post('/api/auth/test-login', json=data, headers=headers)
    assert response.json() == {'destination': '/challenges'}
    assert 'HttpOnly' in response.headers['set-cookie'] and 'SameSite=lax' in response.headers['set-cookie']
    assert response.headers['cache-control'] == 'no-store'
    session = client.cookies.get('studio-session')
    with connect() as conn:
        saved = conn.execute('SELECT verifier_hash FROM auth_sessions').fetchone()
        assert saved['verifier_hash'] == auth.digest(session) and saved['verifier_hash'] != session

    user = client.get('/api/me', headers={'X-Studio-Actor': 'admin'}).json()
    assert user['id'] == user_id and user['roles'] == ['student'] and user['fixture'] is False
    assert client.get('/api/challenges').status_code == 200
    assert client.post('/api/role-requests', headers={**headers, 'Origin': 'https://outside.example'}).status_code == 403
    assert client.post('/api/role-requests', headers=headers, json={'reason':'Help students review and practise algorithms.'}).status_code == 201
    assert client.get('/api/admin/accounts').status_code == 403

    assert client.post('/api/auth/logout', headers=headers).status_code == 204
    assert client.get('/api/attempts').status_code == 401
    client.cookies.set('studio-session', session, domain='127.0.0.1', path='/')
    assert client.get('/api/me').status_code == 401
    with connect() as conn:
        conn.execute('INSERT INTO auth_sessions VALUES (%s,%s,now() - interval \'1 minute\')', (auth.digest(session),user_id))
    assert client.get('/api/me').status_code == 401


def test_google_callback_requires_state_nonce_and_workspace_and_never_grants_staff(client, monkeypatch):
    from urllib.parse import parse_qs, urlsplit
    from app import auth

    monkeypatch.setenv('STUDIO_GOOGLE_CLIENT_ID', 'local-test-client')
    monkeypatch.setenv('STUDIO_GOOGLE_CLIENT_SECRET', 'local-test-secret')
    monkeypatch.setenv('STUDIO_GOOGLE_HOSTED_DOMAIN', 'school.example')
    monkeypatch.setenv('STUDIO_STUDENT_EMAIL_PATTERN', r'[a-z]+_ug_[0-9]+@school\.example')
    assert client.get('/api/auth/methods').json()['fixtures'] is False
    assert client.get('/api/me', headers={'X-Studio-Actor': 'admin'}).status_code == 401

    def exchange(code, flow, config):
        claim = {'iss': auth.GOOGLE_ISSUER, 'aud': config.google_client, 'hd': config.hosted_domain,
                 'nonce': flow['nonce'], 'email_verified': True, 'sub': code, 'email': 'learner_ug_2027@school.example'}
        if code.startswith('staff'):
            claim['email'] = 'professor@school.example'
        if code.startswith('admin'):
            claim['email'] = 'operator@school.example'
        if code.startswith('unverified'):
            claim['email_verified'] = False
        if code.startswith('outside'):
            claim['hd'] = 'outside.example'
        if code.startswith('wrong-nonce'):
            claim['nonce'] = 'different'
        return auth.verify_workspace_claims(claim, config, flow['nonce'])

    monkeypatch.setattr(auth, 'exchange', exchange)

    def begin():
        redirect = client.get('/api/auth/google?next=/lessons', follow_redirects=False)
        assert redirect.status_code == 303
        query = parse_qs(urlsplit(redirect.headers['location']).query)
        assert query['code_challenge_method'] == ['S256']
        assert query['hd'] == ['school.example']
        return query['state'][0], client.cookies.get('studio-google-flow')

    state, _ = begin()
    response = client.get('/api/auth/google/callback', params={'state': state + 'x', 'code': 'learner'}, follow_redirects=False)
    assert response.headers['location'] == '/sign-in?error=workspace'

    for denied in ('outside-1', 'wrong-nonce-1', 'unverified-1'):
        state, _ = begin()
        response = client.get('/api/auth/google/callback', params={'state': state, 'code': denied}, follow_redirects=False)
        assert response.headers['location'] == '/sign-in?error=workspace'
        assert client.get('/api/me').status_code == 401

    state, browser = begin()
    response = client.get('/api/auth/google/callback', params={'state': state, 'code': 'learner'}, follow_redirects=False)
    assert response.headers['location'] == '/lessons'
    assert client.get('/api/me').json()['roles'] == ['student']
    client.cookies.set('studio-google-flow', browser, domain='127.0.0.1', path='/')
    repeated = client.get('/api/auth/google/callback', params={'state': state, 'code': 'learner'}, follow_redirects=False)
    assert repeated.headers['location'] == '/sign-in?error=workspace'

    state, _ = begin()
    response = client.get('/api/auth/google/callback', params={'state': state, 'code': 'staff'}, follow_redirects=False)
    assert response.headers['location'] == '/lessons'
    assert client.get('/api/me').json()['roles'] == []
    assert client.get('/api/staff/challenges').status_code == 403
    staff_id = client.get('/api/me').json()['id']

    state, _ = begin()
    client.get('/api/auth/google/callback', params={'state': state, 'code': 'admin'}, follow_redirects=False)
    assert client.get('/api/admin/accounts').status_code == 403
    from app.manage_auth import bootstrap_admin
    bootstrap_admin('operator@school.example')
    assert client.get('/api/admin/accounts?q=professor').json()['items'][0]['id'] == staff_id
    origin = {'Origin': 'http://127.0.0.1:4177', 'X-Studio-Request': '1'}
    assert client.post('/api/users/' + staff_id + '/roles/professor', headers=origin).status_code == 200

    state, _ = begin()
    client.get('/api/auth/google/callback', params={'state': state, 'code': 'staff'}, follow_redirects=False)
    assert client.get('/api/me').json()['id'] == staff_id
    assert client.get('/api/staff/challenges').status_code == 200


def test_https_disables_loopback_methods_and_sets_host_cookie(client, monkeypatch):
    from fastapi import Response
    from app import auth

    monkeypatch.setenv('STUDIO_PUBLIC_ORIGIN', 'https://learn.example')
    monkeypatch.setenv('STUDIO_ENABLE_TEST_LOGIN', 'true')
    config = auth.settings()
    assert not config.fixtures and not config.test_login
    assert client.get('/api/auth/methods').json() == {'google': False, 'test_login': False, 'fixtures': False}
    response = Response()
    auth.put_cookie(response, config, 'session', 'test-value', 60)
    cookie = response.headers['set-cookie']
    assert cookie.startswith('__Host-studio-session=')
    assert 'HttpOnly' in cookie and 'Secure' in cookie and 'Path=/' in cookie
    assert 'Domain=' not in cookie


def test_learning_profile_visibility_counts_and_reasons(client):
    student = {'X-Studio-Actor': 'student'}
    admin = {'X-Studio-Actor': 'admin'}
    assert client.get('/api/profiles/student').status_code == 404
    assert client.post('/api/learning/merge-sort', headers=student).status_code == 204
    assert client.post('/api/learning/merge-sort/answer', headers=student, json={'question': 1, 'choice': 0}).json() == {'correct': False}
    for _ in range(2):
        assert client.post('/api/learning/merge-sort/answer', headers=student, json={'question': 1, 'choice': 1}).json() == {'correct': True}
    profile = client.get('/api/profile', headers=student).json()
    assert profile['lessons'] == ['merge-sort']
    assert (profile['quizzes_solved'], profile['streak']) == (1, 1)
    assert client.put('/api/profile', headers=student, json={'visible': True, 'display_name': 'Learner'}).status_code == 200
    assert client.get('/api/profiles/student').json() == {
        'display_name': 'Learner', 'lessons': ['merge-sort'], 'quizzes_solved': 1, 'streak': 1, 'challenges': 0,
    }
    assert client.put('/api/profile', headers=student, json={'visible': False}).status_code == 200
    assert client.get('/api/profiles/student').status_code == 404
    assert client.post('/api/role-requests', headers=student, json={'reason':'   short   '}).status_code == 422
    reason = 'I want to help run practice sessions for classmates.'
    item = client.post('/api/role-requests', headers=student, json={'reason': reason}).json()
    assert item['reason'] == reason
    assert client.get('/api/role-requests', headers={'X-Studio-Actor': 'student-2'}).json() == {'items': []}
    assert client.get('/api/role-requests', headers=admin).json()['items'][0]['reason'] == reason


def test_learning_streak_uses_consecutive_campus_dates():
    from datetime import date
    from app.profiles import streak

    days = {date(2026, 12, 5), date(2026, 12, 4), date(2026, 12, 1)}
    assert streak(days, date(2026, 12, 6)) == 2
    assert streak(days, date(2026, 12, 7)) == 0
    assert streak(days | {date(2026, 12, 6)}, date(2026, 12, 6)) == 3


def test_python_queue_is_private_versioned_and_idempotent(client, monkeypatch):
    from app.judge_worker import claim, finish

    student = {'X-Studio-Actor': 'student'}
    staff = {'X-Studio-Actor': 'professor'}
    assert client.get('/api/python/status').json() == {'available': False}
    monkeypatch.setenv('STUDIO_ENABLE_PYTHON_JUDGE', 'true')
    draft = {'title': 'Double', 'statement': 'Read an integer and print double its value.',
             'cases': [{'stdin':'3\n','expected':'6','public':True},
                       {'stdin':'421\n','expected':'842','public':False}]}
    assert client.post('/api/staff/python', headers=student, json=draft).status_code == 403
    row = client.post('/api/staff/python', headers=staff, json=draft).json()
    url = '/api/python/challenges/' + row['id']
    assert client.get('/api/python/challenges').status_code == 401
    assert client.get(url).status_code == 401
    assert client.get(url, headers=student).status_code == 404
    publish = '/api/staff/python/' + row['id'] + '/publish'
    assert client.post(publish, headers=staff, json={'revision': 0}).status_code == 409
    assert client.post(publish, headers=staff, json={'revision': 1}).status_code == 200
    published = client.get(url, headers=student).json()
    assert '421' not in str(published)
    body = {'id': str(uuid4()), 'source': 'print(int(input()) * 2)', 'revision': 1}
    route = url + '/submissions'
    assert client.post(route, headers=student, json={**body, 'revision': 0}).status_code == 409
    accepted = client.post(route, headers=student, json=body)
    assert accepted.status_code == 202
    assert accepted.json()['status'] == 'queued'
    assert client.post(route, headers=student, json=body).json() == accepted.json()
    assert client.post(route, headers=student, json={**body, 'source': 'print(0)'}).status_code == 409
    job = claim()
    assert job['cases'][1]['stdin'] == '421\n'
    assert claim() is None
    assert finish(job, 'accepted', 100)
    assert not finish(job, 'time_limit', 0)
    receipt_path = '/api/python/submissions/' + body['id']
    assert client.get(receipt_path, headers=student).json()['score'] == 100
    assert client.get(receipt_path, headers={'X-Studio-Actor':'student-2'}).status_code == 404
    assert client.get('/api/profile', headers=student).json()['challenges'] == 1


def test_google_admin_is_separate_and_pinned(client, monkeypatch):
    from urllib.parse import parse_qs, urlsplit
    import httpx
    from app import auth

    monkeypatch.setenv('STUDIO_GOOGLE_CLIENT_ID', 'workspace-client')
    monkeypatch.setenv('STUDIO_GOOGLE_CLIENT_SECRET', 'workspace-test-secret')
    monkeypatch.setenv('STUDIO_GOOGLE_HOSTED_DOMAIN', 'school.example')
    monkeypatch.setenv('STUDIO_STUDENT_EMAIL_PATTERN', r'[a-z]+_ug_[0-9]+@school\.example')
    monkeypatch.setenv('STUDIO_GOOGLE_ADMIN_EMAIL', 'operator@gmail.com')
    monkeypatch.setenv('STUDIO_GOOGLE_ADMIN_CLIENT_ID', 'admin-client')
    assert client.get('/api/auth/google?account=admin').status_code == 404
    monkeypatch.setenv('STUDIO_GOOGLE_ADMIN_CLIENT_SECRET', 'admin-test-secret')
    assert client.get('/api/auth/methods').json()['google_admin'] is True

    claims = {}
    exchanges = []

    def token_exchange(url, *, data, timeout):
        exchanges.append(data)
        return httpx.Response(200, request=httpx.Request('POST', url), json={'id_token': 'test-token'})

    def verify_token(token, request, audience):
        assert token == 'test-token'
        assert exchanges[-1]['client_id'] == audience
        return dict(claims)

    monkeypatch.setattr(auth.httpx, 'post', token_exchange)
    monkeypatch.setattr(auth.id_token, 'verify_oauth2_token', verify_token)

    def login(account, email, subject, *, hosted_domain=None, verified=True):
        redirect = client.get('/api/auth/google', params={'account': account, 'next': '/profile'},
                              follow_redirects=False)
        assert redirect.status_code == 303
        query = parse_qs(urlsplit(redirect.headers['location']).query)
        expected_client = 'admin-client' if account == 'admin' else 'workspace-client'
        assert query['client_id'] == [expected_client]
        assert query.get('hd') == (None if account == 'admin' else ['school.example'])
        claims.clear()
        claims.update(iss=auth.GOOGLE_ISSUER, aud=expected_client, nonce=query['nonce'][0],
                      email_verified=verified, sub=subject, email=email)
        if hosted_domain:
            claims['hd'] = hosted_domain
        response = client.get('/api/auth/google/callback', params={'state': query['state'][0], 'code': 'test-code'},
                              follow_redirects=False)
        assert exchanges[-1]['client_secret'] == expected_client.removesuffix('-client') + '-test-secret'
        return response.headers['location']

    learner = 'learner_ug_2027@school.example'
    assert login('admin', learner, 'learner-sub', hosted_domain='school.example') == '/sign-in?error=admin'
    assert login('admin', 'someone@gmail.com', 'other-sub') == '/sign-in?error=admin'
    assert login('admin', 'operator@gmail.com', 'other-sub', verified=False) == '/sign-in?error=admin'
    assert login('workspace', 'operator@gmail.com', 'operator-sub') == '/sign-in?error=workspace'
    assert client.get('/api/me').status_code == 401

    assert login('admin', 'operator@gmail.com', 'operator-sub') == '/profile'
    admin = client.get('/api/me').json()
    assert admin['roles'] == ['admin']
    assert client.get('/api/admin/accounts').status_code == 200
    assert login('admin', 'operator@gmail.com', 'different-sub') == '/sign-in?error=admin'

    assert login('workspace', learner, 'learner-sub', hosted_domain='school.example') == '/profile'
    assert client.get('/api/me').json()['roles'] == ['student']
    assert client.get('/api/admin/accounts').status_code == 403

    with connect() as conn:
        conn.execute("DELETE FROM roles WHERE user_id=%s AND role='admin'", (admin['id'],))
    assert login('admin', 'operator@gmail.com', 'operator-sub') == '/profile'
    assert client.get('/api/me').json()['roles'] == []


def test_published_sample_accepts_signed_in_users_without_changing_course_permissions(client):
    from app.publish_sample import SAMPLE_OWNER_ID, publish_sample
    from app.seed_sample import seed

    sample_id = publish_sample()
    assert publish_sample() == sample_id
    with connect() as conn:
        assert conn.execute('SELECT 1 FROM roles WHERE user_id=%s', (SAMPLE_OWNER_ID,)).fetchone() is None
        assert conn.execute('SELECT 1 FROM auth_identities WHERE user_id=%s', (SAMPLE_OWNER_ID,)).fetchone() is None

    assert client.get('/api/challenges').status_code == 401
    assert client.get(f'/api/challenges/{sample_id}').status_code == 401
    detail = client.get(f'/api/challenges/{sample_id}', headers={'X-Studio-Actor': 'student'}).json()
    assert detail['sample'] is True
    assert len(detail['cases']) == 1 and detail['cases'][0]['public']
    path = f'/api/challenges/{sample_id}/attempts'
    body = {'submission_id': 'sample-attempt', 'publication_id': detail['publication_id'],
            'strategy': {'order': 'ascending', 'tie': 'left'}}
    assert client.post(path, json=body).status_code == 401

    staff = {'X-Studio-Actor': 'professor'}
    student = {'X-Studio-Actor': 'student'}
    saved = client.post(path, json=body, headers=staff)
    assert saved.status_code == 200
    assert saved.json()['score'] == 100 and saved.json()['scored_cases'] == 3
    assert client.post(path, json=body, headers=staff).json() == saved.json()
    assert client.get('/api/attempts/sample-attempt', headers=student).status_code == 404
    incorrect = {**body, 'strategy': {'order': 'ascending', 'tie': 'right'}}
    assert client.post(path, json=incorrect, headers=student).json()['score'] == 0

    course_id = seed()
    course = client.get(f'/api/challenges/{course_id}', headers=staff).json()
    assert 'sample' not in course
    course_body = {**body, 'submission_id': 'course-attempt', 'publication_id': course['publication_id']}
    assert client.post(f'/api/challenges/{course_id}/attempts', json=course_body, headers=staff).status_code == 403


def test_example_runs_share_the_queue_limit_without_recording_challenge_progress(client, monkeypatch):
    from app.publish_python_sample import publish_python_sample

    monkeypatch.setenv('STUDIO_ENABLE_PYTHON_JUDGE', 'true')
    student = {'X-Studio-Actor': 'student'}
    other_student = {'X-Studio-Actor': 'student-2'}
    challenge = publish_python_sample()
    path = f'/api/python/challenges/{challenge}/submissions'
    payload = {'revision': 1, 'source': 'print(*[])', 'mode': 'examples'}

    jobs = [client.post(path, headers=student, json={**payload, 'id': str(uuid4())}) for _ in range(3)]
    assert all(job.status_code == 202 for job in jobs)
    assert client.post(path, headers=student, json={**payload, 'id': str(uuid4())}).status_code == 429
    assert client.post(path, headers=other_student, json={**payload, 'id': str(uuid4())}).status_code == 202
    assert client.get(path, headers=student).json() == {'items': []}
    assert client.get('/api/profile', headers=student).json()['challenges'] == 0
    assert client.get('/api/python/submissions/' + jobs[0].json()['id'], headers=other_student).status_code == 404

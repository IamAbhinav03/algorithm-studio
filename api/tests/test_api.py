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
        setup()
        setup()
        with TestClient(app) as test_client:
            yield test_client
    finally:
        monkeypatch.setenv('STUDIO_DATABASE_URL', url)
        with connect() as conn:
            conn.execute(sql.SQL('DROP SCHEMA {} CASCADE').format(schema))


def test_roles_and_fixture_gating(client,monkeypatch):
    student={'X-Studio-Actor':'student'}; admin={'X-Studio-Actor':'admin'}
    assert client.get('/api/me',headers=student).json()['roles']==['student']
    req=client.post('/api/role-requests',headers=student).json()
    assert client.post('/api/role-requests',headers=student).status_code==409
    assert client.post(f"/api/role-requests/{req['id']}/approve",headers=student).status_code==403
    assert client.post(f"/api/role-requests/{req['id']}/approve",headers=admin).status_code==200
    assert 'ta' in client.get('/api/me',headers=student).json()['roles']
    monkeypatch.setenv('STUDIO_ENABLE_FIXTURES','false')
    assert client.get('/api/me',headers=admin).status_code==401

def test_publication_retry_and_privacy(client):
    staff={'X-Studio-Actor':'professor'}; student={'X-Studio-Actor':'student'}
    draft={'title':'Sort','description':'Practice','template':'merge-sort','cases':[{'input':[2,1], 'expected':[1,2], 'public':True},{'input':[3,1], 'expected':[1,3], 'public':False}]}
    d=client.post('/api/staff/challenges',headers=staff,json=draft).json(); cid=d['id']
    assert client.get('/api/challenges').json()['items']==[]
    pub=client.post(f'/api/staff/challenges/{cid}/publish',headers=staff,json={'revision':1}).json()
    assert len(client.get(f'/api/challenges/{cid}').json()['cases'])==1
    body={'submission_id':'one','publication_id':pub['publication_id'],'answer':[1,2]}
    first=client.post(f'/api/challenges/{cid}/attempts',headers=student,json=body)
    assert first.json()['score']==100
    assert client.post(f'/api/challenges/{cid}/attempts',headers=student,json=body).json()==first.json()
    assert client.get('/api/attempts/one',headers={'X-Studio-Actor':'student-2'}).status_code==404
    assert client.post(f'/api/staff/challenges/{cid}/publish',headers=staff,json={'revision':1}).status_code==409


def test_sample_and_feedback(client):
    from app.seed_sample import seed
    assert seed() == seed()
    assert len(client.get('/api/challenges').json()['items']) == 1
    challenge=client.get('/api/challenges').json()['items'][0]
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
    seed(); challenge=client.get('/api/challenges').json()['items'][0]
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
    assert '4, 4' not in client.get(f'/api/challenges/{cid}').text
    assert '4, 4' not in unstable.text
    assert client.post(path,headers=student,json={'submission_id':'invalid','publication_id':publication,'strategy':{'order':'code','tie':'left'}}).status_code==422

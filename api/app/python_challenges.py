import os
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from .auth import Identity, actor, request_identity
from .db import connect
from .profiles import record_learning_day
from .publish_python_sample import SAMPLE_ID


def require_judge():
    if os.getenv('STUDIO_ENABLE_PYTHON_JUDGE') != 'true':
        raise HTTPException(404, 'Python challenges are currently unavailable')


router = APIRouter(prefix='/api')
teaching_roles = {'ta', 'professor', 'admin'}
summary_fields = 'id,challenge_id,revision,status,score,mode,example_results'


class TestCase(BaseModel):
    stdin: Annotated[str, Field(max_length=4096)]
    expected: Annotated[str, Field(max_length=4096)]
    public: bool = True


class Draft(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    statement: str = Field(min_length=1, max_length=8000)
    draft_code: str = Field(default='', max_length=2000)
    cases: list[TestCase] = Field(min_length=1, max_length=12)
    revision: int | None = None


class Version(BaseModel):
    revision: int


class SubmissionBody(Version):
    id: UUID
    source: str = Field(min_length=1, max_length=8192)
    mode: Literal['submit', 'examples'] = 'submit'


def staff(cur, identity):
    user = actor(cur, identity)
    if not teaching_roles.intersection(user['roles']):
        raise HTTPException(403, 'Teaching access is required')
    return user


def owned(cur, user, challenge_id, *, lock=False):
    cur.execute('SELECT * FROM python_challenges WHERE id=%s' + (' FOR UPDATE' if lock else ''), (challenge_id,))
    row = cur.fetchone()
    if not row or (row['owner_id'] != user['id'] and 'admin' not in user['roles']):
        raise HTTPException(404, 'Challenge not found')
    return row


def draft_view(row):
    return {'id':row['id'], **row['draft'], 'revision':row['revision'],
            'published_revision':row['published_revision']}


@router.get('/python/status')
def judge_status():
    return {'available': os.getenv('STUDIO_ENABLE_PYTHON_JUDGE') == 'true'}


@router.get('/staff/python')
def staff_list(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = staff(cur, identity)
        cur.execute("SELECT id,revision,published_revision,draft->>'title' AS title "
                    "FROM python_challenges WHERE owner_id=%s OR %s ORDER BY title,id",
                    (user['id'], 'admin' in user['roles']))
        return {'items': cur.fetchall()}


@router.post('/staff/python', status_code=201)
def create(body: Draft, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = staff(cur, identity)
        cur.execute('INSERT INTO python_challenges(id,owner_id,draft) VALUES (%s,%s,%s) RETURNING *',
                    (uuid4(), user['id'], Jsonb(body.model_dump(exclude={'revision'}))))
        return draft_view(cur.fetchone())


@router.get('/staff/python/{challenge_id}')
def read_draft(challenge_id: UUID, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        return draft_view(owned(cur, staff(cur, identity), challenge_id))


@router.put('/staff/python/{challenge_id}')
def update_draft(challenge_id: UUID, body: Draft, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        row = owned(cur, staff(cur, identity), challenge_id, lock=True)
        if row['revision'] != body.revision:
            raise HTTPException(409, 'This draft changed. Reload before making more edits')
        cur.execute('UPDATE python_challenges SET draft=%s,revision=revision+1 WHERE id=%s RETURNING *',
                    (Jsonb(body.model_dump(exclude={'revision'})), challenge_id))
        return draft_view(cur.fetchone())


@router.post('/staff/python/{challenge_id}/publish')
def publish(challenge_id: UUID, body: Version, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        row = owned(cur, staff(cur, identity), challenge_id, lock=True)
        if row['revision'] != body.revision:
            raise HTTPException(409, 'This draft changed. Reload before publishing')
        draft = row['draft']
        if not draft['title'].strip() or not draft['statement'].strip() or {case['public'] for case in draft['cases']} != {True, False}:
            raise HTTPException(422, 'Add a title, statement, public example and hidden test')
        cur.execute('UPDATE python_challenges SET published=draft,published_revision=revision,revision=revision+1 '
                    'WHERE id=%s RETURNING *', (challenge_id,))
        return draft_view(cur.fetchone())


@router.get('/python/challenges')
def catalogue(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        actor(cur, identity)
        cur.execute("SELECT id,published->>'title' AS title FROM python_challenges "
                    "WHERE published IS NOT NULL ORDER BY title,id")
        return {'items': cur.fetchall()}


@router.get('/python/challenges/{challenge_id}')
def detail(challenge_id: UUID, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        actor(cur, identity)
        cur.execute('SELECT published,published_revision FROM python_challenges WHERE id=%s AND published IS NOT NULL',
                    (challenge_id,))
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, 'Challenge not found')
    published = row['published']
    return {'id': challenge_id, 'revision': row['published_revision'], 'title': published['title'],
            'sample': challenge_id == SAMPLE_ID, 'statement': published['statement'], 'draft_code': published['draft_code'],
            'examples': [case for case in published['cases'] if case['public']]}


@router.post('/python/challenges/{challenge_id}/submissions', status_code=202, dependencies=[Depends(require_judge)])
def submit(challenge_id: UUID, body: SubmissionBody, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        if 'student' not in user['roles'] and challenge_id != SAMPLE_ID:
            raise HTTPException(403, 'Student access is required')
        cur.execute("SELECT pg_advisory_xact_lock(hashtext('algorithm-studio-python-queue'))")
        cur.execute('SELECT * FROM python_submissions WHERE user_id=%s AND id=%s', (user['id'], body.id))
        existing = cur.fetchone()
        if existing:
            if (existing['source'], existing['challenge_id'], existing['revision'], existing['mode']) != (body.source, challenge_id, body.revision, body.mode):
                raise HTTPException(409, 'Submission ID is already in use')
            return {key: existing[key] for key in summary_fields.split(',')}
        cur.execute("SELECT count(*) AS total,count(*) FILTER (WHERE user_id=%s) AS mine "
                    "FROM python_submissions WHERE status IN ('queued','running')", (user['id'],))
        counts = cur.fetchone()
        if counts['total'] >= 100 or counts['mine'] >= 3:
            raise HTTPException(429, 'The queue is busy. Wait for a pending submission to finish')
        cur.execute('SELECT published,published_revision FROM python_challenges WHERE id=%s FOR UPDATE', (challenge_id,))
        row = cur.fetchone()
        if not row or not row['published']:
            raise HTTPException(404, 'Challenge not found')
        if row['published_revision'] != body.revision:
            raise HTTPException(409, 'The challenge was updated. Reload and submit against the new examples')
        cases = row['published']['cases']
        if body.mode == 'examples':
            cases = [case for case in cases if case['public']]
        cur.execute('INSERT INTO python_submissions(id,user_id,challenge_id,revision,source,cases,mode) '
                    f'VALUES (%s,%s,%s,%s,%s,%s,%s) RETURNING {summary_fields}',
                    (body.id, user['id'], challenge_id, body.revision, body.source, Jsonb(cases), body.mode))
        item = cur.fetchone()
        if body.mode == 'submit':
            record_learning_day(cur, user['id'])
        return item


@router.get('/python/submissions/{submission_id}')
def submission(submission_id: UUID, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        cur.execute(f'SELECT {summary_fields} FROM python_submissions WHERE id=%s AND user_id=%s',
                    (submission_id, user['id']))
        row = cur.fetchone()
        if not row:
            raise HTTPException(404, 'Submission not found')
        return row


@router.get('/python/challenges/{challenge_id}/submissions')
def previous_submissions(challenge_id: UUID, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        cur.execute(f"SELECT {summary_fields} FROM python_submissions WHERE challenge_id=%s AND user_id=%s AND mode='submit' "
                    'ORDER BY created_at DESC LIMIT 20', (challenge_id, user['id']))
        return {'items': cur.fetchall()}

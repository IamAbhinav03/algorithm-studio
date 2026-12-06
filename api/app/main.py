import os
from typing import Literal
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from psycopg.types.json import Jsonb
from .db import connect

app = FastAPI(title='Algorithm Studio local API')

class Case(BaseModel):
    input: list[int] = Field(max_length=100)
    expected: list[int] = Field(max_length=100)
    public: bool
class Draft(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(max_length=4000)
    template: Literal['merge-sort']
    cases: list[Case] = Field(min_length=1, max_length=100)
    revision: int | None = None
class Publish(BaseModel):
    revision: int
class Submission(BaseModel):
    submission_id: str = Field(min_length=1, max_length=128)
    publication_id: int
    answer: list[int] | None = Field(default=None, max_length=100)
    answers: list[list[int]] | None = Field(default=None, max_length=100)

def actor(cur, header):
    if os.getenv('STUDIO_ENABLE_FIXTURES', '').lower() != 'true' or not header:
        raise HTTPException(401, 'Fixture identity unavailable')
    cur.execute('SELECT id,name FROM users WHERE id=%s', (header,))
    user = cur.fetchone()
    if not user: raise HTTPException(401, 'Unknown fixture identity')
    cur.execute('SELECT role FROM roles WHERE user_id=%s ORDER BY role', (header,))
    user['roles'] = [x['role'] for x in cur.fetchall()]
    user['fixture'] = True
    return user

def require(user, *roles):
    if not set(user['roles']).intersection(roles): raise HTTPException(403, 'Access denied')

def owned(cur, challenge_id, user, lock=False):
    cur.execute('SELECT * FROM challenges WHERE id=%s' + (' FOR UPDATE' if lock else ''), (challenge_id,))
    row = cur.fetchone()
    if not row: raise HTTPException(404, 'Challenge not found')
    if row['owner_id'] != user['id'] and 'admin' not in user['roles']: raise HTTPException(403, 'Access denied')
    return row

def draft_out(cur, row):
    cur.execute('SELECT version FROM publications WHERE id=%s', (row['current_publication_id'],))
    p = cur.fetchone()
    return {'id':row['id'], **row['draft'], 'revision':row['revision'], 'published_version':p['version'] if p else None}

def public_out(row, detail=False):
    content = row['content']
    result = {'id':row['challenge_id'], 'publication_id':row['id'], 'version':row['version'], 'title':content['title'], 'description':content['description'], 'template':content['template']}
    if detail: result['cases'] = [c for c in content['cases'] if c['public']]
    return result

def receipt(row):
    return {k:row[k] for k in ('submission_id','challenge_id','publication_id','status','score','rubric','scored_cases','total_cases')}

@app.get('/health')
def health(): return {'status':'ok'}

@app.get('/api/me')
def me(x_studio_actor: str | None = Header(default=None)):
    with connect() as conn: return actor(conn.cursor(), x_studio_actor)

@app.post('/api/role-requests', status_code=201)
def request_role(x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur,x_studio_actor); require(user,'student')
        cur.execute("INSERT INTO role_requests(user_id) VALUES (%s) ON CONFLICT (user_id) WHERE status='pending' DO NOTHING RETURNING *", (user['id'],))
        row = cur.fetchone()
        if not row: raise HTTPException(409, 'A request is already pending')
        return row

@app.get('/api/role-requests')
def list_requests(x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur,x_studio_actor)
        if 'admin' in user['roles']: cur.execute('SELECT * FROM role_requests ORDER BY id')
        else: cur.execute('SELECT * FROM role_requests WHERE user_id=%s ORDER BY id', (user['id'],))
        return {'items':cur.fetchall()}

@app.post('/api/role-requests/{request_id}/{decision}')
def decide(request_id: int, decision: Literal['approve','decline'], x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        require(actor(cur,x_studio_actor),'admin')
        cur.execute("UPDATE role_requests SET status=%s WHERE id=%s AND status='pending' RETURNING *", ('approved' if decision == 'approve' else 'declined',request_id))
        row = cur.fetchone()
        if not row: raise HTTPException(409,'Request not pending')
        if decision == 'approve': cur.execute("INSERT INTO roles VALUES (%s,'ta') ON CONFLICT DO NOTHING", (row['user_id'],))
        return row

@app.post('/api/users/{user_id}/roles/{role}')
def grant(user_id: str, role: Literal['ta','professor','admin'], x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        require(actor(cur,x_studio_actor),'admin')
        cur.execute('SELECT id FROM users WHERE id=%s',(user_id,))
        if not cur.fetchone(): raise HTTPException(404,'User not found')
        cur.execute('INSERT INTO roles VALUES (%s,%s) ON CONFLICT DO NOTHING',(user_id,role))
        return {'user_id':user_id,'role':role,'granted':True}

@app.delete('/api/users/{user_id}/roles/{role}')
def revoke(user_id: str, role: Literal['ta','professor','admin'], x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        require(actor(cur,x_studio_actor),'admin')
        cur.execute('DELETE FROM roles WHERE user_id=%s AND role=%s',(user_id,role))
        return {'user_id':user_id,'role':role,'granted':False}

@app.get('/api/staff/challenges')
def staff_list(x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); require(user,'ta','professor','admin')
        if 'admin' in user['roles']: cur.execute('SELECT * FROM challenges ORDER BY id')
        else: cur.execute('SELECT * FROM challenges WHERE owner_id=%s ORDER BY id',(user['id'],))
        rows=cur.fetchall(); return {'items':[draft_out(cur,r) for r in rows]}

@app.post('/api/staff/challenges', status_code=201)
def create_draft(body: Draft, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); require(user,'ta','professor','admin')
        cur.execute('INSERT INTO challenges(owner_id,draft) VALUES (%s,%s) RETURNING *',(user['id'],Jsonb(body.model_dump(exclude={'revision'}))))
        return draft_out(cur,cur.fetchone())

@app.get('/api/staff/challenges/{challenge_id}')
def read_draft(challenge_id: int, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); require(user,'ta','professor','admin')
        return draft_out(cur,owned(cur,challenge_id,user))

@app.put('/api/staff/challenges/{challenge_id}')
def update_draft(challenge_id: int, body: Draft, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); require(user,'ta','professor','admin')
        row=owned(cur,challenge_id,user,True)
        if body.revision != row['revision']: raise HTTPException(409,'Stale draft revision')
        cur.execute('UPDATE challenges SET draft=%s,revision=revision+1 WHERE id=%s RETURNING *',(Jsonb(body.model_dump(exclude={'revision'})),challenge_id))
        return draft_out(cur,cur.fetchone())

@app.post('/api/staff/challenges/{challenge_id}/publish')
def publish(challenge_id: int, body: Publish, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); require(user,'ta','professor','admin')
        row=owned(cur,challenge_id,user,True)
        if row['revision'] != body.revision: raise HTTPException(409,'Stale draft revision')
        cases=row['draft']['cases']
        if not any(c['public'] for c in cases) or not any(not c['public'] for c in cases) or any(c['expected'] != sorted(c['input']) for c in cases):
            raise HTTPException(422,'Include public and hidden cases with correctly sorted expected arrays')
        cur.execute('SELECT COALESCE(MAX(version),0)+1 AS version FROM publications WHERE challenge_id=%s',(challenge_id,)); version=cur.fetchone()['version']
        cur.execute('INSERT INTO publications(challenge_id,version,content) VALUES (%s,%s,%s) RETURNING id',(challenge_id,version,Jsonb(row['draft'])))
        publication_id=cur.fetchone()['id']
        cur.execute('UPDATE challenges SET current_publication_id=%s,revision=revision+1 WHERE id=%s',(publication_id,challenge_id))
        return {'publication_id':publication_id,'version':version}

@app.get('/api/challenges')
def catalogue():
    with connect() as conn, conn.cursor() as cur:
        cur.execute('SELECT p.* FROM publications p JOIN challenges c ON c.current_publication_id=p.id ORDER BY c.id')
        return {'items':[public_out(r) for r in cur.fetchall()]}

@app.get('/api/challenges/{challenge_id}')
def challenge(challenge_id: int):
    with connect() as conn, conn.cursor() as cur:
        cur.execute('SELECT p.* FROM publications p JOIN challenges c ON c.current_publication_id=p.id WHERE c.id=%s',(challenge_id,))
        row=cur.fetchone()
        if not row: raise HTTPException(404,'Challenge not found')
        return public_out(row,True)

@app.post('/api/challenges/{challenge_id}/attempts')
def submit(challenge_id: int, body: Submission, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); require(user,'student')
        if (body.answer is None) == (body.answers is None): raise HTTPException(422,'Supply exactly one of answer or answers')
        submitted = {'answer': body.answer} if body.answer is not None else {'answers': body.answers}
        # Serialize retries, including when two requests arrive before either inserts.
        cur.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))',(user['id']+':'+body.submission_id,))
        cur.execute('SELECT * FROM attempts WHERE student_id=%s AND submission_id=%s',(user['id'],body.submission_id)); existing=cur.fetchone()
        if existing:
            if existing['challenge_id'] != challenge_id or existing['publication_id'] != body.publication_id or existing['answer'] != submitted and not (body.answer is not None and existing['answer'] == body.answer): raise HTTPException(409,'Submission ID already used with different content')
            return receipt(existing)
        cur.execute('SELECT current_publication_id FROM challenges WHERE id=%s FOR UPDATE',(challenge_id,)); row=cur.fetchone()
        if not row: raise HTTPException(404,'Challenge not found')
        if row['current_publication_id'] != body.publication_id: raise HTTPException(409,'Publication is stale')
        cur.execute('SELECT content FROM publications WHERE id=%s',(body.publication_id,)); content=cur.fetchone()['content']
        public_cases=[c for c in content['cases'] if c['public']]
        answers=[body.answer] if body.answer is not None else body.answers
        if len(answers) != (1 if body.answer is not None else len(public_cases)):
            raise HTTPException(422,'Provide one answer for each public case')
        if any(len(a) > 100 for a in answers): raise HTTPException(422,'Answer too long')
        score=round(100 * sum(a == c['expected'] for a,c in zip(answers,public_cases)) / len(answers))
        rubric='first-public-case' if body.answer is not None else 'all-public-cases'
        cur.execute("INSERT INTO attempts(student_id,submission_id,challenge_id,publication_id,answer,status,score,rubric,scored_cases,total_cases) VALUES (%s,%s,%s,%s,%s,'scored',%s,%s,%s,%s) RETURNING *",(user['id'],body.submission_id,challenge_id,body.publication_id,Jsonb(submitted),score,rubric,len(answers),len(public_cases)))
        return receipt(cur.fetchone())

@app.get('/api/attempts')
def attempts(x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); cur.execute('SELECT * FROM attempts WHERE student_id=%s ORDER BY submission_id',(user['id'],))
        return {'items':[receipt(r) for r in cur.fetchall()]}

@app.get('/api/attempts/{submission_id}')
def attempt(submission_id: str, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); cur.execute('SELECT * FROM attempts WHERE student_id=%s AND submission_id=%s',(user['id'],submission_id)); row=cur.fetchone()
        if not row: raise HTTPException(404,'Attempt not found')
        return receipt(row)

class FeedbackInput(BaseModel):
    text: str = Field(min_length=1, max_length=4000)

def staff_attempt(cur, user, student_id, submission_id):
    require(user,'ta','professor','admin')
    cur.execute('SELECT a.*, c.owner_id FROM attempts a JOIN challenges c ON c.id=a.challenge_id WHERE a.student_id=%s AND a.submission_id=%s',(student_id,submission_id))
    row=cur.fetchone()
    if not row: raise HTTPException(404,'Attempt not found')
    if row['owner_id'] != user['id'] and 'admin' not in user['roles']: raise HTTPException(403,'Access denied')
    return row

@app.get('/api/staff/attempts')
def staff_attempts(x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); require(user,'ta','professor','admin')
        cur.execute('SELECT a.* FROM attempts a JOIN challenges c ON c.id=a.challenge_id WHERE c.owner_id=%s OR %s ORDER BY a.student_id,a.submission_id',(user['id'],'admin' in user['roles']))
        return {'items':[{'student_id':r['student_id'],**receipt(r)} for r in cur.fetchall()]}

@app.post('/api/staff/attempts/{student_id}/{submission_id}/feedback', status_code=201)
def add_feedback(student_id: str, submission_id: str, body: FeedbackInput, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); staff_attempt(cur,user,student_id,submission_id)
        cur.execute('INSERT INTO feedback(student_id,submission_id,author_id,text) VALUES (%s,%s,%s,%s) RETURNING id,text,author_id',(student_id,submission_id,user['id'],body.text))
        return cur.fetchone()

@app.get('/api/staff/attempts/{student_id}/{submission_id}/feedback')
def staff_feedback(student_id: str, submission_id: str, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor); staff_attempt(cur,user,student_id,submission_id)
        cur.execute('SELECT id,text,author_id FROM feedback WHERE student_id=%s AND submission_id=%s ORDER BY id',(student_id,submission_id))
        return {'items':cur.fetchall()}

@app.get('/api/attempts/{submission_id}/feedback')
def student_feedback(submission_id: str, x_studio_actor: str | None = Header(default=None)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur,x_studio_actor)
        cur.execute('SELECT 1 FROM attempts WHERE student_id=%s AND submission_id=%s',(user['id'],submission_id))
        if not cur.fetchone(): raise HTTPException(404,'Attempt not found')
        cur.execute('SELECT id,text,author_id FROM feedback WHERE student_id=%s AND submission_id=%s ORDER BY id',(user['id'],submission_id))
        return {'items':cur.fetchall()}

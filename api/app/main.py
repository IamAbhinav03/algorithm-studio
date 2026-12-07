import os
from pathlib import Path
from uuid import uuid4
from typing import Literal
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from psycopg.types.json import Jsonb
from .db import DatabaseUnavailable, connect
from .auth import Identity, actor, request_identity, router as auth_router

from .profiles import record_learning_day, router as profile_router
from .publish_sample import SAMPLE_OWNER_ID
from .publish_python_sample import SAMPLE_ID
from .python_challenges import router as python_router
from .resource_files import delete_pdf, download_pdf, save_pdf

site_dir = Path(__file__).resolve().parents[1] / 'site'
has_site = (site_dir / 'index.html').is_file()
app = FastAPI(
    title='Algorithm Studio API',
    docs_url=None if has_site else '/docs',
    redoc_url=None if has_site else '/redoc',
    openapi_url=None if has_site else '/openapi.json',
)
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(python_router)


@app.exception_handler(DatabaseUnavailable)
async def database_unavailable(request: Request, error: DatabaseUnavailable):
    return JSONResponse({'detail': 'Practice data is temporarily unavailable.'}, status_code=503)

@app.middleware('http')
async def api_response_headers(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith('/api/'):
        response.headers['Cache-Control'] = 'no-store'
        response.headers['Referrer-Policy'] = 'no-referrer'
    return response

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
class Strategy(BaseModel):
    order: Literal['ascending','descending']
    tie: Literal['left','right']

class Submission(BaseModel):
    submission_id: str = Field(min_length=1, max_length=128)
    publication_id: int
    answer: list[int] | None = Field(default=None, max_length=100)
    answers: list[list[int]] | None = Field(default=None, max_length=100)
    strategy: Strategy | None = None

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
    if row['owner_id'] == SAMPLE_OWNER_ID:
        result['sample'] = True
        result['replacement'] = f'/challenges/python/{SAMPLE_ID}'
    if detail: result['cases'] = [c for c in content['cases'] if c['public']]
    return result

def receipt(row):
    return {k:row[k] for k in ('submission_id','challenge_id','publication_id','status','score','rubric','scored_cases','total_cases')}

@app.get('/health')
def health(): return {'status':'ok'}

@app.get('/api/me')
def me(identity: Identity = Depends(request_identity)):
    with connect() as conn: return actor(conn.cursor(), identity)

class TeachingRoleRequest(BaseModel):
    reason: str = Field(max_length=1000)


@app.post('/api/role-requests', status_code=201)
def request_role(body: TeachingRoleRequest | None = None, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        require(user, 'student')
        reason = body.reason.strip() if body else ''
        if len(reason) < 20 or not any(character.isalnum() for character in reason):
            raise HTTPException(422, 'Use at least 20 characters to explain why you want TA/TF access')
        if set(user['roles']).intersection({'ta', 'professor', 'admin'}):
            raise HTTPException(409, 'This account already has teaching access')
        cur.execute("INSERT INTO role_requests(user_id,reason) VALUES (%s,%s) "
                    "ON CONFLICT (user_id) WHERE status='pending' DO NOTHING RETURNING *",
                    (user['id'], reason))
        row = cur.fetchone()
        if not row: raise HTTPException(409, 'A request is already pending')
        return row

@app.get('/api/role-requests')
def list_requests(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        if 'admin' in user['roles']:
            cur.execute('SELECT r.*,u.name AS user_name FROM role_requests r JOIN users u ON u.id=r.user_id ORDER BY r.id')
        else: cur.execute('SELECT * FROM role_requests WHERE user_id=%s ORDER BY id', (user['id'],))
        return {'items':cur.fetchall()}

@app.post('/api/role-requests/{request_id}/{decision}')
def decide(request_id: int, decision: Literal['approve','decline'], identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        require(actor(cur, identity),'admin')
        cur.execute("UPDATE role_requests SET status=%s WHERE id=%s AND status='pending' RETURNING *", ('approved' if decision == 'approve' else 'declined',request_id))
        row = cur.fetchone()
        if not row: raise HTTPException(409,'Request not pending')
        if decision == 'approve': cur.execute("INSERT INTO roles VALUES (%s,'ta') ON CONFLICT DO NOTHING", (row['user_id'],))
        return row

@app.get('/api/admin/accounts')
def list_accounts(q: str = '', identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        require(user, 'admin')
        cur.execute(
            'SELECT u.id,u.name,i.email FROM auth_identities i JOIN users u ON u.id=i.user_id '
            'WHERE strpos(lower(i.email),%s)>0 OR strpos(lower(u.name),%s)>0 ORDER BY i.email LIMIT 50',
            (q.lower()[:150], q.lower()[:150]),
        )
        return {'items': cur.fetchall()}

@app.post('/api/users/{user_id}/roles/{role}')
def grant(user_id: str, role: Literal['ta','professor'], identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        require(actor(cur, identity),'admin')
        cur.execute('SELECT id FROM users WHERE id=%s',(user_id,))
        if not cur.fetchone(): raise HTTPException(404,'User not found')
        cur.execute('INSERT INTO roles VALUES (%s,%s) ON CONFLICT DO NOTHING',(user_id,role))
        return {'user_id':user_id,'role':role,'granted':True}

@app.delete('/api/users/{user_id}/roles/{role}')
def revoke(user_id: str, role: Literal['ta','professor'], identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        require(actor(cur, identity),'admin')
        cur.execute('DELETE FROM roles WHERE user_id=%s AND role=%s',(user_id,role))
        return {'user_id':user_id,'role':role,'granted':False}

@app.get('/api/staff/challenges')
def staff_list(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'ta','professor','admin')
        if 'admin' in user['roles']: cur.execute('SELECT * FROM challenges ORDER BY id')
        else: cur.execute('SELECT * FROM challenges WHERE owner_id=%s ORDER BY id',(user['id'],))
        rows=cur.fetchall(); return {'items':[draft_out(cur,r) for r in rows]}

@app.post('/api/staff/challenges', status_code=201)
def create_draft(body: Draft, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'ta','professor','admin')
        cur.execute('INSERT INTO challenges(owner_id,draft) VALUES (%s,%s) RETURNING *',(user['id'],Jsonb(body.model_dump(exclude={'revision'}))))
        return draft_out(cur,cur.fetchone())

@app.get('/api/staff/challenges/{challenge_id}')
def read_draft(challenge_id: int, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'ta','professor','admin')
        return draft_out(cur,owned(cur,challenge_id,user))

@app.put('/api/staff/challenges/{challenge_id}')
def update_draft(challenge_id: int, body: Draft, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'ta','professor','admin')
        row=owned(cur,challenge_id,user,True)
        if body.revision != row['revision']: raise HTTPException(409,'Stale draft revision')
        cur.execute('UPDATE challenges SET draft=%s,revision=revision+1 WHERE id=%s RETURNING *',(Jsonb(body.model_dump(exclude={'revision'})),challenge_id))
        return draft_out(cur,cur.fetchone())

@app.post('/api/staff/challenges/{challenge_id}/publish')
def publish(challenge_id: int, body: Publish, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'ta','professor','admin')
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
def catalogue(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        actor(cur, identity)
        cur.execute('SELECT p.*,c.owner_id FROM publications p JOIN challenges c ON c.current_publication_id=p.id ORDER BY c.id')
        return {'items':[public_out(r) for r in cur.fetchall()]}

@app.get('/api/challenges/{challenge_id}')
def challenge(challenge_id: int, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        actor(cur, identity)
        cur.execute('SELECT p.*,c.owner_id FROM publications p JOIN challenges c ON c.current_publication_id=p.id WHERE c.id=%s',(challenge_id,))
        row=cur.fetchone()
        if not row: raise HTTPException(404,'Challenge not found')
        return public_out(row,True)

def strategy_passes(values, strategy):
    """Run only server-owned merge logic on (value, original-index) tokens."""
    def merge_sort(tokens):
        if len(tokens) < 2:
            return tokens
        middle=len(tokens)//2
        left=merge_sort(tokens[:middle])
        right=merge_sort(tokens[middle:])
        output=[]
        i=j=0
        while i < len(left) and j < len(right):
            a,b=left[i][0],right[j][0]
            if a == b:
                take_left=strategy.tie == 'left'
            elif strategy.order == 'ascending':
                take_left=a < b
            else:
                take_left=a > b
            if take_left:
                output.append(left[i]); i+=1
            else:
                output.append(right[j]); j+=1
        return output + left[i:] + right[j:]
    tokens=[(value,index) for index,value in enumerate(values)]
    return merge_sort(tokens) == sorted(tokens, key=lambda token:(token[0],token[1]))

@app.post('/api/challenges/{challenge_id}/attempts')
def submit(challenge_id: int, body: Submission, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        if 'student' not in user['roles']:
            cur.execute('SELECT 1 FROM challenges WHERE id=%s AND owner_id=%s', (challenge_id, SAMPLE_OWNER_ID))
            if not cur.fetchone():
                require(user, 'student')
        if sum(value is not None for value in (body.answer, body.answers, body.strategy)) != 1:
            raise HTTPException(422,'Supply exactly one of answer, answers or strategy')
        if body.strategy is not None:
            submitted = {'strategy': body.strategy.model_dump()}
        elif body.answer is not None:
            submitted = {'answer': body.answer}
        else:
            submitted = {'answers': body.answers}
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
        if body.strategy is not None:
            cases=content['cases']
            passed=sum(strategy_passes(case['input'], body.strategy) for case in cases)
            scored_cases=total_cases=len(cases)
            rubric='strategy-all-cases'
        else:
            answers=[body.answer] if body.answer is not None else body.answers
            if len(answers) != (1 if body.answer is not None else len(public_cases)):
                raise HTTPException(422,'Provide one answer for each public case')
            if any(len(a) > 100 for a in answers): raise HTTPException(422,'Answer too long')
            passed=sum(a == c['expected'] for a,c in zip(answers,public_cases))
            scored_cases=len(answers)
            total_cases=len(public_cases)
            rubric='first-public-case' if body.answer is not None else 'all-public-cases'
        score=round(100 * passed / scored_cases)
        cur.execute("INSERT INTO attempts(student_id,submission_id,challenge_id,publication_id,answer,status,score,rubric,scored_cases,total_cases) VALUES (%s,%s,%s,%s,%s,'scored',%s,%s,%s,%s) RETURNING *",(user['id'],body.submission_id,challenge_id,body.publication_id,Jsonb(submitted),score,rubric,scored_cases,total_cases))
        saved = cur.fetchone()
        record_learning_day(cur, user['id'])
        return receipt(saved)

@app.get('/api/attempts')
def attempts(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); cur.execute('SELECT * FROM attempts WHERE student_id=%s ORDER BY submission_id',(user['id'],))
        return {'items':[receipt(r) for r in cur.fetchall()]}

@app.get('/api/attempts/{submission_id}')
def attempt(submission_id: str, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); cur.execute('SELECT * FROM attempts WHERE student_id=%s AND submission_id=%s',(user['id'],submission_id)); row=cur.fetchone()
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
def staff_attempts(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'ta','professor','admin')
        cur.execute('SELECT a.* FROM attempts a JOIN challenges c ON c.id=a.challenge_id WHERE c.owner_id=%s OR %s ORDER BY a.student_id,a.submission_id',(user['id'],'admin' in user['roles']))
        return {'items':[{'student_id':r['student_id'],**receipt(r)} for r in cur.fetchall()]}

@app.post('/api/staff/attempts/{student_id}/{submission_id}/feedback', status_code=201)
def add_feedback(student_id: str, submission_id: str, body: FeedbackInput, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); staff_attempt(cur,user,student_id,submission_id)
        cur.execute('INSERT INTO feedback(student_id,submission_id,author_id,text) VALUES (%s,%s,%s,%s) RETURNING id,text,author_id',(student_id,submission_id,user['id'],body.text))
        return cur.fetchone()

@app.get('/api/staff/attempts/{student_id}/{submission_id}/feedback')
def staff_feedback(student_id: str, submission_id: str, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); staff_attempt(cur,user,student_id,submission_id)
        cur.execute('SELECT id,text,author_id FROM feedback WHERE student_id=%s AND submission_id=%s ORDER BY id',(student_id,submission_id))
        return {'items':cur.fetchall()}

@app.get('/api/attempts/{submission_id}/feedback')
def student_feedback(submission_id: str, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity)
        cur.execute('SELECT 1 FROM attempts WHERE student_id=%s AND submission_id=%s',(user['id'],submission_id))
        if not cur.fetchone(): raise HTTPException(404,'Attempt not found')
        cur.execute('SELECT id,text,author_id FROM feedback WHERE student_id=%s AND submission_id=%s ORDER BY id',(user['id'],submission_id))
        return {'items':cur.fetchall()}

def resource_meta(row):
    return {'id':row['id'], 'publication_id':row['publication_id'], 'submission_id':row['submission_id'], 'size':row['size'], 'filename':'Practice notes.pdf'}

def publication_access(cur, publication_id, user=None, write=False):
    cur.execute('SELECT p.id,c.owner_id FROM publications p JOIN challenges c ON c.id=p.challenge_id WHERE p.id=%s',(publication_id,))
    row=cur.fetchone()
    if not row: raise HTTPException(404,'Publication not found')
    if write and (user is None or (row['owner_id'] != user['id'] and 'admin' not in user['roles'])): raise HTTPException(403,'Access denied')
    return row

def attempt_access(cur, user, student_id, submission_id):
    cur.execute('SELECT a.student_id,c.owner_id FROM attempts a JOIN challenges c ON c.id=a.challenge_id WHERE a.student_id=%s AND a.submission_id=%s',(student_id,submission_id))
    row=cur.fetchone()
    if not row: raise HTTPException(404,'Attempt not found')
    if user['id'] != student_id and not (user['id'] == row['owner_id'] and set(user['roles']).intersection({'ta','professor'})) and 'admin' not in user['roles']: raise HTTPException(403,'Access denied')
    return row

async def save_resource(request, publication_id, student_id, submission_id):
    if request.headers.get('content-type','').split(';')[0].strip().lower() != 'application/pdf': raise HTTPException(415,'Expected application/pdf')
    try: limit=int(os.getenv('STUDIO_PDF_MAX_BYTES','1048576'))
    except ValueError: raise HTTPException(503,'Invalid PDF size limit')
    if limit < 1: raise HTTPException(503,'Invalid PDF size limit')
    data=bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data)>limit: raise HTTPException(413,'PDF exceeds configured size limit')
    if not data.startswith(b'%PDF-') or b'%%EOF' not in data[-1024:]: raise HTTPException(422,'Invalid PDF')
    key = uuid4().hex
    await run_in_threadpool(save_pdf, key, bytes(data))
    try:
        with connect() as conn, conn.cursor() as cur:
            cur.execute('INSERT INTO resources(id,publication_id,student_id,submission_id,file_key,size) VALUES (%s,%s,%s,%s,%s,%s) RETURNING *',(key,publication_id,student_id,submission_id,key,len(data)))
            row=cur.fetchone()
        return resource_meta(row)
    except Exception:
        await run_in_threadpool(delete_pdf, key)
        raise

@app.post('/api/publications/{publication_id}/resources', status_code=201)
async def upload_publication_resource(publication_id: int, request: Request, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'ta','professor','admin'); publication_access(cur,publication_id,user,True)
    return await save_resource(request,publication_id,None,None)

@app.get('/api/publications/{publication_id}/resources')
def list_publication_resources(publication_id: int, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        actor(cur, identity)
        publication_access(cur,publication_id)
        cur.execute('SELECT * FROM resources WHERE publication_id=%s ORDER BY id',(publication_id,))
        return {'items':[resource_meta(row) for row in cur.fetchall()]}

@app.post('/api/attempts/{submission_id}/resources', status_code=201)
async def upload_attempt_resource(submission_id: str, request: Request, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'student'); attempt_access(cur,user,user['id'],submission_id)
    return await save_resource(request,None,user['id'],submission_id)

@app.get('/api/attempts/{submission_id}/resources')
def list_attempt_resources(submission_id: str, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); attempt_access(cur,user,user['id'],submission_id)
        cur.execute('SELECT * FROM resources WHERE student_id=%s AND submission_id=%s ORDER BY id',(user['id'],submission_id))
        return {'items':[resource_meta(row) for row in cur.fetchall()]}

@app.get('/api/resources/{resource_id}')
def download_resource(resource_id: str, identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        cur.execute('SELECT * FROM resources WHERE id=%s',(resource_id,)); row=cur.fetchone()
        if not row: raise HTTPException(404,'Resource not found')
        if row['publication_id'] is not None: publication_access(cur,row['publication_id'])
        else: attempt_access(cur,user,row['student_id'],row['submission_id'])
    return download_pdf(row['file_key'])

class RewardPreference(BaseModel):
    visible: bool
    display_name: str = Field(min_length=1,max_length=80)

def rewards_enabled():
    if os.getenv('STUDIO_ENABLE_REWARDS','').lower() != 'true': raise HTTPException(404,'Not found')

@app.put('/api/me/rewards')
def set_rewards(body: RewardPreference, identity: Identity = Depends(request_identity)):
    rewards_enabled()
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'student')
        cur.execute('INSERT INTO reward_preferences VALUES (%s,%s,%s) ON CONFLICT (student_id) DO UPDATE SET visible=EXCLUDED.visible,display_name=EXCLUDED.display_name',(user['id'],body.visible,body.display_name))
        return body.model_dump()

@app.get('/api/challenges/{challenge_id}/rankings')
def rankings(challenge_id: int, identity: Identity = Depends(request_identity)):
    rewards_enabled()
    with connect() as conn, conn.cursor() as cur:
        actor(cur, identity)
        cur.execute('SELECT current_publication_id FROM challenges WHERE id=%s',(challenge_id,)); row=cur.fetchone()
        if not row or row['current_publication_id'] is None: raise HTTPException(404,'Challenge not found')
        publication_id=row['current_publication_id']
        cur.execute("SELECT p.display_name,MAX(a.score) AS score FROM attempts a JOIN reward_preferences p ON p.student_id=a.student_id WHERE a.publication_id=%s AND a.status='scored' AND p.visible GROUP BY a.student_id,p.display_name ORDER BY score DESC,a.student_id",(publication_id,))
        items=[{'rank':i,'display_name':r['display_name'],'score':r['score']} for i,r in enumerate(cur.fetchall(),1)]
        return {'publication_id':publication_id,'rule':'Best local practice score; ties ordered by fixture ID. Only opted-in students appear.', 'items':items}

@app.get('/api/achievements')
def achievements(identity: Identity = Depends(request_identity)):
    rewards_enabled()
    with connect() as conn, conn.cursor() as cur:
        user=actor(cur, identity); require(user,'student')
        cur.execute("SELECT DISTINCT challenge_id,publication_id FROM attempts WHERE student_id=%s AND status='scored' AND score=100 ORDER BY challenge_id,publication_id",(user['id'],))
        return {'rule':'Earned for a 100% local practice score on a publication.', 'items':[{'challenge_id':r['challenge_id'],'publication_id':r['publication_id'],'achievement':'Perfect practice'} for r in cur.fetchall()]}



if has_site:
    app.mount('/assets', StaticFiles(directory=site_dir / 'assets'), name='site-assets')

    @app.get('/_release', include_in_schema=False)
    def deployed_revision():
        return PlainTextResponse((site_dir.parent / 'RELEASE_SHA').read_text().strip(),
                                 headers={'Cache-Control': 'no-store'})

    @app.api_route('/{path:path}', methods=['GET', 'HEAD'], include_in_schema=False)
    def serve_site(path: str):
        if path.split('/')[0] == 'api':
            raise HTTPException(404, 'Not found')
        target = (site_dir / path).resolve()
        if not target.is_relative_to(site_dir):
            raise HTTPException(404, 'Not found')
        if target.is_file():
            return FileResponse(target)
        if Path(path).suffix:
            raise HTTPException(404, 'Not found')
        return FileResponse(site_dir / 'index.html', headers={'Cache-Control': 'no-cache'})

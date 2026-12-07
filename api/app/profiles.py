import json
from datetime import timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .auth import Identity, actor, request_identity
from .db import connect

router = APIRouter(prefix='/api')
lessons = json.loads(Path(__file__).with_name('lesson_learning.json').read_text())
campus_day = "(now() AT TIME ZONE 'Asia/Kolkata')::date"


class ProfileVisibility(BaseModel):
    visible: bool
    display_name: str = Field(default='', max_length=48)


class QuizAnswer(BaseModel):
    question: int = Field(ge=1)
    choice: int = Field(ge=0)


def record_learning_day(cur, user_id):
    cur.execute(f'INSERT INTO learning_days VALUES (%s, {campus_day}) ON CONFLICT DO NOTHING',
                (user_id,))


def record_lesson(cur, user_id, lesson):
    cur.execute('INSERT INTO lesson_interactions VALUES (%s,%s) ON CONFLICT DO NOTHING',
                (user_id, lesson))


def streak(days, today):
    expected = today if today in days else today - timedelta(days=1)
    length = 0
    while expected in days:
        length += 1
        expected -= timedelta(days=1)
    return length


def summary(cur, user_id):
    cur.execute('SELECT lesson FROM lesson_interactions WHERE user_id=%s ORDER BY lesson', (user_id,))
    visited = [row['lesson'] for row in cur.fetchall()]
    cur.execute('SELECT count(*) AS total FROM quiz_solves WHERE user_id=%s', (user_id,))
    solved = cur.fetchone()['total']
    cur.execute('SELECT count(DISTINCT challenge_id) AS total FROM attempts WHERE student_id=%s',
                (user_id,))
    challenges = cur.fetchone()['total']
    cur.execute('SELECT count(DISTINCT challenge_id) AS total FROM python_submissions WHERE user_id=%s AND mode=\'submit\'', (user_id,))
    challenges += cur.fetchone()['total']
    cur.execute('SELECT day FROM learning_days WHERE user_id=%s', (user_id,))
    days = {row['day'] for row in cur.fetchall()}
    cur.execute(f'SELECT {campus_day} AS today')
    return {'lessons': visited, 'quizzes_solved': solved, 'challenges': challenges,
            'streak': streak(days, cur.fetchone()['today'])}


@router.get('/profile')
def own_profile(identity: Identity = Depends(request_identity)):
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        cur.execute('SELECT visible,display_name FROM learning_profiles WHERE user_id=%s', (user['id'],))
        preferences = cur.fetchone() or {'visible': False, 'display_name': None}
        return {**summary(cur, user['id']), **preferences, 'id': user['id']}


@router.get('/profiles/{user_id}')
def public_profile(user_id: str):
    with connect() as conn, conn.cursor() as cur:
        cur.execute('SELECT display_name FROM learning_profiles WHERE user_id=%s AND visible', (user_id,))
        profile = cur.fetchone()
        if not profile:
            raise HTTPException(404, 'Public profile not found')
        return {**profile, **summary(cur, user_id)}


@router.put('/profile')
def update_profile(body: ProfileVisibility, identity: Identity = Depends(request_identity)):
    display_name = body.display_name.strip()
    if body.visible and (len(display_name) < 2 or '@' in display_name):
        raise HTTPException(422, 'Choose a public display name of at least two characters, without an email address')
    with connect() as conn, conn.cursor() as cur:
        user = actor(cur, identity)
        cur.execute('INSERT INTO learning_profiles VALUES (%s,%s,%s) '
                    'ON CONFLICT (user_id) DO UPDATE SET visible=EXCLUDED.visible,display_name=EXCLUDED.display_name',
                    (user['id'], body.visible, display_name or None))
    return {'visible': body.visible, 'display_name': display_name or None}


@router.post('/learning/{lesson}', status_code=204)
def lesson_activity(lesson: str, identity: Identity = Depends(request_identity)):
    if lesson not in lessons:
        raise HTTPException(404, 'Lesson not found')
    with connect() as conn, conn.cursor() as cur:
        user_id = actor(cur, identity)['id']
        record_lesson(cur, user_id, lesson)
        record_learning_day(cur, user_id)


@router.post('/learning/{lesson}/answer')
def quiz_answer(lesson: str, body: QuizAnswer, identity: Identity = Depends(request_identity)):
    if lesson not in lessons:
        raise HTTPException(404, 'Lesson not found')
    question = next((q for q in lessons[lesson]['questions'] if q['id'] == body.question), None)
    if not question or body.choice >= len(question['choices']):
        raise HTTPException(422, 'Choose a valid answer')
    with connect() as conn, conn.cursor() as cur:
        user_id = actor(cur, identity)['id']
        record_lesson(cur, user_id, lesson)
        correct = body.choice == question['answer']
        if correct:
            cur.execute('INSERT INTO quiz_solves VALUES (%s,%s,%s) ON CONFLICT DO NOTHING',
                        (user_id, lesson, body.question))
            record_learning_day(cur, user_id)
        return {'correct': correct}

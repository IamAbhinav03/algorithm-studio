CREATE TABLE IF NOT EXISTS python_challenges (
    id uuid PRIMARY KEY,
    owner_id text NOT NULL REFERENCES users(id),
    draft jsonb NOT NULL,
    revision integer NOT NULL DEFAULT 1,
    published_revision integer,
    published jsonb
);

CREATE TABLE IF NOT EXISTS python_submissions (
    id uuid NOT NULL,
    user_id text NOT NULL REFERENCES users(id),
    challenge_id uuid NOT NULL REFERENCES python_challenges(id),
    revision integer NOT NULL,
    source text NOT NULL,
    cases jsonb NOT NULL,
    status text NOT NULL DEFAULT 'queued',
    score integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    lease_until timestamptz,
    lease_token uuid,
    deliveries integer NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS python_queue_idx ON python_submissions (created_at)
    WHERE status IN ('queued', 'running');
CREATE INDEX IF NOT EXISTS python_submissions_challenge_idx ON python_submissions (challenge_id, user_id);

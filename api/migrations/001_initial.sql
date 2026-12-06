CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE IF NOT EXISTS roles (user_id text NOT NULL REFERENCES users(id), role text NOT NULL CHECK (role IN ('student','ta','professor','admin')), PRIMARY KEY(user_id,role));
CREATE TABLE IF NOT EXISTS role_requests (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id text NOT NULL REFERENCES users(id), status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined')));
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_request ON role_requests(user_id) WHERE status='pending';
CREATE TABLE IF NOT EXISTS challenges (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, owner_id text NOT NULL REFERENCES users(id), draft jsonb NOT NULL, revision integer NOT NULL DEFAULT 1, current_publication_id bigint);
CREATE TABLE IF NOT EXISTS publications (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, challenge_id bigint NOT NULL REFERENCES challenges(id), version integer NOT NULL, content jsonb NOT NULL, UNIQUE(challenge_id,version));
CREATE TABLE IF NOT EXISTS attempts (student_id text NOT NULL REFERENCES users(id), submission_id text NOT NULL, challenge_id bigint NOT NULL REFERENCES challenges(id), publication_id bigint NOT NULL REFERENCES publications(id), answer jsonb NOT NULL, status text NOT NULL, score integer, PRIMARY KEY(student_id,submission_id));

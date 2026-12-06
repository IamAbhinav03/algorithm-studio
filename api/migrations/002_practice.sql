ALTER TABLE attempts ADD COLUMN IF NOT EXISTS rubric text NOT NULL DEFAULT 'first-public-case';
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS scored_cases integer NOT NULL DEFAULT 1;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS total_cases integer NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS feedback (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, student_id text NOT NULL, submission_id text NOT NULL, author_id text NOT NULL REFERENCES users(id), text text NOT NULL, FOREIGN KEY(student_id,submission_id) REFERENCES attempts(student_id,submission_id));
CREATE TABLE IF NOT EXISTS fixture_seeds (key text PRIMARY KEY, challenge_id bigint NOT NULL REFERENCES challenges(id));

ALTER TABLE role_requests ADD COLUMN IF NOT EXISTS reason text;

CREATE TABLE IF NOT EXISTS learning_profiles (
    user_id text PRIMARY KEY REFERENCES users(id),
    visible boolean NOT NULL DEFAULT false,
    display_name text
);

CREATE TABLE IF NOT EXISTS lesson_interactions (
    user_id text NOT NULL REFERENCES users(id),
    lesson text NOT NULL,
    PRIMARY KEY (user_id, lesson)
);

CREATE TABLE IF NOT EXISTS quiz_solves (
    user_id text NOT NULL REFERENCES users(id),
    lesson text NOT NULL,
    question integer NOT NULL,
    PRIMARY KEY (user_id, lesson, question)
);

CREATE TABLE IF NOT EXISTS learning_days (
    user_id text NOT NULL REFERENCES users(id),
    day date NOT NULL,
    PRIMARY KEY (user_id, day)
);

ALTER TABLE auth_google_flows ADD COLUMN IF NOT EXISTS admin_login boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS auth_google_admin (
    email text PRIMARY KEY,
    subject text NOT NULL UNIQUE
);

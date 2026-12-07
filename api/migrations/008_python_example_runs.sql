ALTER TABLE python_submissions ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'submit'
    CHECK (mode IN ('submit','examples'));
ALTER TABLE python_submissions ADD COLUMN IF NOT EXISTS example_results jsonb;

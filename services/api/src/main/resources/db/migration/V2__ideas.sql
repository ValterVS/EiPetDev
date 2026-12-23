CREATE TABLE ideas (
  id uuid PRIMARY KEY,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  original text NOT NULL CHECK (length(original) BETWEEN 1 AND 1000),
  memory jsonb NOT NULL CHECK (jsonb_typeof(memory) = 'object'),
  stage text NOT NULL CHECK (stage IN ('new','exploring','validating','mature','archived')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  turns integer NOT NULL DEFAULT 1 CHECK (turns > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ideas_recent ON ideas (updated_at DESC, id DESC);

-- Um registro antigo equivale a uma única troca, sem inferir uma conversa anterior.
INSERT INTO ideas(id,title,original,memory,stage,created_at,updated_at)
SELECT id, analysis->>'title', phrase, jsonb_build_object(
    'goal', left(phrase,240), 'audience','', 'problem','',
    'solution',left(analysis->>'summary',240), 'differences','',
    'risks',left(analysis->'risks'->>0,240),
    'hypotheses',left(analysis->'hypotheses'->>0,240), 'decisions','',
    'pending',coalesce(analysis->>'question',''), 'next',analysis->>'nextAction'),
    'new',created_at,created_at
FROM interactions;

ALTER TABLE interactions ADD COLUMN idea_id uuid REFERENCES ideas(id) ON DELETE CASCADE,
                         ADD COLUMN turn integer NOT NULL DEFAULT 1 CHECK (turn > 0);
UPDATE interactions SET idea_id=id;
ALTER TABLE interactions ALTER COLUMN idea_id SET NOT NULL,
                         ADD UNIQUE (idea_id,turn);

ALTER TABLE operations ADD COLUMN error_category text,
                       ADD COLUMN external_status integer,
                       ADD COLUMN external_code text,
                       ADD COLUMN provider_request_id text;

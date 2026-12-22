CREATE TABLE local_profile (
  id smallint PRIMARY KEY CHECK (id = 1),
  history_enabled boolean NOT NULL DEFAULT true,
  revision bigint NOT NULL DEFAULT 0
);
INSERT INTO local_profile (id) VALUES (1);

-- Livro de reservas sem texto ou áudio. Valores em milionésimos de dólar.
CREATE TABLE operations (
  id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  capability text NOT NULL CHECK (capability IN ('evaluation','transcription')),
  provider text NOT NULL CHECK (provider IN ('openai','simulated')),
  model text NOT NULL,
  status text NOT NULL CHECK (status IN ('reserved','success','unknown','cancelled')),
  cost bigint NOT NULL CHECK (cost >= 0),
  input_tokens integer CHECK (input_tokens >= 0),
  output_tokens integer CHECK (output_tokens >= 0),
  latency_ms bigint CHECK (latency_ms >= 0)
);
CREATE TABLE interactions (
  id uuid PRIMARY KEY REFERENCES operations(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  mode text NOT NULL CHECK (mode = 'idea'),
  source text NOT NULL CHECK (source IN ('voice','text')),
  phrase text NOT NULL CHECK (length(phrase) BETWEEN 1 AND 1000),
  analysis jsonb NOT NULL CHECK (jsonb_typeof(analysis) = 'object')
);
CREATE INDEX interactions_recent ON interactions (created_at DESC, id DESC);

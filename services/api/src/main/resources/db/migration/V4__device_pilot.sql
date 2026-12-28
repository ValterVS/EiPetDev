-- Contagem persistente das interações pagas do dispositivo. Sem texto ou áudio.
CREATE TABLE device_pilot (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  max_interactions smallint NOT NULL CHECK (max_interactions BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE device_interaction (
  audio_id uuid PRIMARY KEY,
  pilot_id text NOT NULL REFERENCES device_pilot(id),
  transcribed boolean NOT NULL DEFAULT false,
  evaluated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX device_interaction_pilot ON device_interaction (pilot_id, created_at DESC);

-- Sem reconstrução do vínculo a partir de conversas antigas.
ALTER TABLE local_profile
  ADD COLUMN pet jsonb CHECK (jsonb_typeof(pet)='object' AND octet_length(pet::text)<=1024),
  ADD COLUMN bond integer NOT NULL DEFAULT 0 CHECK (bond BETWEEN 0 AND 1000000);

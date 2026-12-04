-- Museum Watch: errors recorded by the museum (browser collector + Pages middleware).
-- Kept 7 days (older rows deleted on write). Messages / traces are sanitized before storage.
CREATE TABLE IF NOT EXISTS watch_events (
  id             TEXT PRIMARY KEY,
  ts             INTEGER NOT NULL,          -- server receive time (ms), last occurrence
  first_ts       INTEGER NOT NULL,          -- first occurrence (ms)
  severity       TEXT NOT NULL,             -- info | warning | error | critical
  source         TEXT,                      -- browser | api | asset | webgl | react | server
  component      TEXT NOT NULL,
  room           TEXT NOT NULL,
  type           TEXT NOT NULL,
  message        TEXT,
  stack          TEXT,
  file           TEXT,
  route          TEXT,
  line           INTEGER,
  col            INTEGER,
  status         INTEGER,
  request_id     TEXT,
  correlation_id TEXT,
  user_action    TEXT,
  environment    TEXT,
  version        TEXT,
  user_agent     TEXT,
  cause          TEXT,                      -- rule-based likely cause
  fingerprint    TEXT NOT NULL,             -- groups repeats of the same error
  count          INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS watch_events_ts ON watch_events (ts);
CREATE INDEX IF NOT EXISTS watch_events_component ON watch_events (component);
CREATE INDEX IF NOT EXISTS watch_events_severity ON watch_events (severity);
CREATE INDEX IF NOT EXISTS watch_events_request ON watch_events (request_id);
CREATE INDEX IF NOT EXISTS watch_events_fingerprint ON watch_events (fingerprint, ts);

-- Nadir V0.2 beta: playtest analytics and feedback (Cloudflare D1 / SQLite).
-- Apply once:  npx wrangler d1 execute nadir-beta --remote --file=schema.sql   (run inside beta/)
-- Idempotent: every statement is IF NOT EXISTS.
--
-- Privacy: no IP address, user agent, name, e-mail, phone, location or device data is stored.
-- `sid` is a random id generated in the player's browser (only after consent); `gid` is random per game.
-- Rejected answers are never stored automatically; only text a player chose to send (feedback table).

-- One row per gameplay event. id = client-generated random id, so a resent event is ignored
-- (INSERT OR IGNORE). WITHOUT ROWID: the primary key is the table, saving one write per row.
CREATE TABLE IF NOT EXISTS events (
  id          TEXT NOT NULL PRIMARY KEY,
  sid         TEXT NOT NULL,
  gid         TEXT NOT NULL,
  type        TEXT NOT NULL,
  client_ts   INTEGER,            -- device clock (may be wrong); ordering within a game only
  received_at INTEGER NOT NULL,   -- server clock, ms
  app         TEXT,               -- beta build version
  bank        TEXT,               -- bank content hash
  scoring     TEXT,               -- scoring model + dataset version
  selection   TEXT,               -- question selection mode
  mode        TEXT, length INTEGER, replay INTEGER,
  round       INTEGER, qid TEXT, cat TEXT, scope TEXT, kind TEXT,
  attempt     INTEGER, reason TEXT, aid TEXT, via TEXT, tier INTEGER, points INTEGER, src TEXT, ms INTEGER,
  attempts    INTEGER, rounds INTEGER, score INTEGER, correct INTEGER, timeouts INTEGER,
  open        INTEGER, end_reason TEXT, fb_kind TEXT
) WITHOUT ROWID;

-- Semantic duplicates are ignored too: one game_started/completed/abandoned per game, one
-- question_shown / answer_accepted / question_timeout per round, one row per rejected attempt.
-- This also serves every lookup by (gid, type, ...).
CREATE UNIQUE INDEX IF NOT EXISTS ux_events_semantic ON events (
  gid, type, IFNULL(round, 0), CASE WHEN type = 'answer_rejected' THEN attempt ELSE 0 END
);

-- Voluntary player reports. text = exactly what the player saw and confirmed before sending.
CREATE TABLE IF NOT EXISTS feedback (
  id          TEXT NOT NULL PRIMARY KEY,
  sid         TEXT,                 -- null when the player declined analytics
  kind        TEXT NOT NULL CHECK (kind IN ('missing_answer', 'score')),
  qid         TEXT NOT NULL,
  aid         TEXT,                 -- score: canonical answer id
  tier        INTEGER,              -- score: awarded tier
  direction   TEXT CHECK (direction IS NULL OR direction IN ('rarer', 'more_common')),
  reason      TEXT,                 -- missing_answer: why the game rejected it
  text        TEXT,                 -- missing_answer: the reported answer
  text_key    TEXT NOT NULL DEFAULT '',
  app TEXT, bank TEXT, scoring TEXT, selection TEXT,
  received_at INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'rejected', 'duplicate'))
) WITHOUT ROWID;

-- One report per player, question and answer (or reported text). Anonymous reports (sid null)
-- are deduplicated by the client and capped per question per day by the server.
CREATE UNIQUE INDEX IF NOT EXISTS ux_feedback_once ON feedback (IFNULL(sid, id), kind, qid, IFNULL(aid, ''), text_key);

-- Daily counters for rate limits (no IP addresses: keys are session ids, question ids or 'global').
CREATE TABLE IF NOT EXISTS limits (
  key TEXT NOT NULL PRIMARY KEY,
  day TEXT NOT NULL,
  n   INTEGER NOT NULL
) WITHOUT ROWID;

-- ── Calibration views (Task 9 input; read-only, owner use) ─────────────────────────────────
-- Denominator = displayed rounds. One row per question_shown.
--   outcome:  accepted | timeout | skipped (game left while the question was on screen)
--   attempts: counted attempts in the round (repeats of the same text and empty input never count)
--   first_*:  the round's first attempt (accepted on attempt 1, or rejected with a reason)
DROP VIEW IF EXISTS v_answer_stats;
DROP VIEW IF EXISTS v_question_stats;
DROP VIEW IF EXISTS v_rounds;
CREATE VIEW v_rounds AS
SELECT s.sid, s.gid, s.round, s.qid, s.cat, s.scope, s.kind, s.bank, s.scoring, s.app,
       g.mode, g.length,
       CASE WHEN a.id IS NOT NULL THEN 'accepted' WHEN t.id IS NOT NULL THEN 'timeout' ELSE 'skipped' END AS outcome,
       a.aid, a.tier, a.points, a.src, a.via, a.ms AS accepted_ms,
       COALESCE(a.attempt, t.attempts,
         (SELECT COUNT(*) FROM events r WHERE r.gid = s.gid AND r.type = 'answer_rejected' AND r.round = s.round)) AS attempts,
       CASE WHEN a.attempt = 1 THEN 'accepted' WHEN f.id IS NOT NULL THEN 'rejected' END AS first_outcome,
       CASE WHEN a.attempt = 1 THEN a.aid END AS first_aid,
       f.reason AS first_reason,
       CASE WHEN a.attempt = 1 THEN a.ms ELSE f.ms END AS first_ms,
       s.received_at
FROM events s
LEFT JOIN events a ON a.gid = s.gid AND a.type = 'answer_accepted' AND a.round = s.round
LEFT JOIN events t ON t.gid = s.gid AND t.type = 'question_timeout' AND t.round = s.round
LEFT JOIN events f ON f.gid = s.gid AND f.type = 'answer_rejected' AND f.round = s.round AND f.attempt = 1
LEFT JOIN events g ON g.gid = s.gid AND g.type = 'game_started'
WHERE s.type = 'question_shown';

-- Per question: rounds shown, completed (accepted) responses, timeouts, skipped rounds,
-- first-attempt acceptance, attempts and response times, distinct players.
CREATE VIEW v_question_stats AS
SELECT qid, MAX(scope) AS scope, MAX(kind) AS kind, MAX(cat) AS cat,
       COUNT(*)                                   AS rounds_shown,
       SUM(outcome = 'accepted')                  AS accepted,
       SUM(outcome = 'timeout')                   AS timeouts,
       SUM(outcome = 'skipped')                   AS skipped,
       SUM(first_outcome = 'accepted')            AS first_attempt_accepted,
       ROUND(AVG(attempts), 3)                    AS avg_attempts,
       ROUND(AVG(CASE WHEN outcome = 'accepted' THEN accepted_ms END)) AS avg_accept_ms,
       ROUND(AVG(first_ms))                       AS avg_first_attempt_ms,
       COUNT(DISTINCT sid)                        AS players,
       COUNT(DISTINCT gid)                        AS games
FROM v_rounds GROUP BY qid;

-- Per answer: observed frequency with displayed rounds as the denominator.
--   final_count: rounds whose accepted answer was this one (at most one per round)
--   first_count: rounds where it was accepted on the FIRST attempt
--   players:     distinct players who gave it (one player repeating an answer is visible here)
CREATE VIEW v_answer_stats AS
WITH shown AS (SELECT qid, COUNT(*) AS n FROM v_rounds GROUP BY qid),
     fin AS (SELECT qid, aid, COUNT(*) AS c, SUM(first_outcome = 'accepted') AS c1, COUNT(DISTINCT sid) AS p,
                    MIN(tier) AS tier_min, MAX(tier) AS tier_max, ROUND(AVG(accepted_ms)) AS avg_ms
             FROM v_rounds WHERE outcome = 'accepted' GROUP BY qid, aid)
SELECT fin.qid, fin.aid, shown.n AS rounds_shown,
       fin.c AS final_count, fin.c1 AS first_count,
       ROUND(1.0 * fin.c / shown.n, 5)  AS final_freq,
       ROUND(1.0 * fin.c1 / shown.n, 5) AS first_freq,
       fin.p AS players, fin.tier_min, fin.tier_max, fin.avg_ms
FROM fin JOIN shown ON shown.qid = fin.qid;

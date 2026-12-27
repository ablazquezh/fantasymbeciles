-- 001_league_finish.sql
-- Adds "finish league" support and a per-user-per-league results view.
-- Apply manually on the target database (the app does not run migrations).
--
-- Rollback:
--   DROP VIEW IF EXISTS user_league_results;
--   ALTER TABLE leagues DROP FOREIGN KEY leagues_ibfk_winner_team,
--                       DROP COLUMN winner_team_id_fk, DROP COLUMN finished;

ALTER TABLE leagues
  ADD COLUMN finished TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN winner_team_id_fk INT NULL,
  ADD INDEX winner_team_id_fk (winner_team_id_fk),
  ADD CONSTRAINT leagues_ibfk_winner_team
    FOREIGN KEY (winner_team_id_fk) REFERENCES teams (ID);

-- Backfill: every league that exists today is considered finished. The champion
-- is the team with most points. Ties at the top (which were settled by a
-- "finalissima" outside the app) are NOT resolved here: they are left with
-- winner_team_id_fk = NULL and listed by the SELECT below, to be set by hand.
UPDATE leagues l
JOIN (
  SELECT lt.league_id, lt.team_id,
         RANK() OVER (PARTITION BY lt.league_id ORDER BY lt.points DESC) AS rk,
         COUNT(*) OVER (PARTITION BY lt.league_id, lt.points) AS same_points
  FROM league_table lt
) top ON top.league_id = l.ID AND top.rk = 1 AND top.same_points = 1
SET l.finished = 1, l.winner_team_id_fk = top.team_id;

UPDATE leagues SET finished = 1 WHERE finished = 0;

-- Leagues that need a manual winner (tie at the top):
SELECT ID, league_name FROM leagues WHERE finished = 1 AND winner_team_id_fk IS NULL;

-- One row per user per league, from played matches only.
CREATE OR REPLACE VIEW user_league_results AS
WITH goal_stats AS (
  SELECT m.ID AS match_id, m.league_id_fk, m.local_team_id_fk, m.visitor_team_id_fk,
         COALESCE(SUM(CASE WHEN g.team_id_fk = m.local_team_id_fk   THEN g.quantity END), 0) AS local_goals,
         COALESCE(SUM(CASE WHEN g.team_id_fk = m.visitor_team_id_fk THEN g.quantity END), 0) AS visitor_goals
  FROM matches m
  LEFT JOIN goals g ON g.match_id_fk = m.ID
  WHERE m.played = 1
  GROUP BY m.ID, m.league_id_fk, m.local_team_id_fk, m.visitor_team_id_fk
),
user_matches AS (
  SELECT lp.user_ID_fk AS user_id, lp.team_ID_fk AS team_id, lp.league_ID_fk AS league_id,
         CASE WHEN lp.team_ID_fk = gs.local_team_id_fk THEN gs.local_goals   ELSE gs.visitor_goals END AS gf,
         CASE WHEN lp.team_ID_fk = gs.local_team_id_fk THEN gs.visitor_goals ELSE gs.local_goals   END AS ga
  FROM league_participants lp
  JOIN goal_stats gs ON gs.league_id_fk = lp.league_ID_fk
                    AND lp.team_ID_fk IN (gs.local_team_id_fk, gs.visitor_team_id_fk)
),
card_stats AS (
  SELECT lp.user_ID_fk AS user_id, lp.league_ID_fk AS league_id,
         SUM(c.type = 'yellow') AS yellow_cards,
         SUM(c.type = 'red')    AS red_cards
  FROM cards c
  JOIN matches m ON m.ID = c.match_id_fk AND m.played = 1
  JOIN league_participants lp ON lp.team_ID_fk = c.team_id_fk AND lp.league_ID_fk = m.league_id_fk
  GROUP BY lp.user_ID_fk, lp.league_ID_fk
)
SELECT um.user_id,
       u.user_name,
       l.ID          AS league_id,
       l.league_name,
       l.type        AS league_type,
       l.created_at,
       l.finished,
       (l.finished = 1 AND l.winner_team_id_fk = um.team_id) AS is_champion,
       SUM(CASE WHEN um.gf > um.ga THEN 3 WHEN um.gf = um.ga THEN 1 ELSE 0 END) AS points,
       SUM(um.gf > um.ga)  AS victories,
       SUM(um.gf = um.ga)  AS draws,
       SUM(um.gf < um.ga)  AS losses,
       SUM(um.gf)          AS goals_favor,
       SUM(um.ga)          AS goals_against,
       SUM(um.gf - um.ga)  AS goal_diff,
       COUNT(*)            AS matches_played,
       COALESCE(MAX(cs.yellow_cards), 0) AS yellow_cards,
       COALESCE(MAX(cs.red_cards), 0)    AS red_cards
FROM user_matches um
JOIN users   u ON u.ID = um.user_id
JOIN leagues l ON l.ID = um.league_id
LEFT JOIN card_stats cs ON cs.user_id = um.user_id AND cs.league_id = um.league_id
GROUP BY um.user_id, um.team_id, u.user_name, l.ID, l.league_name, l.type, l.created_at, l.finished, l.winner_team_id_fk;

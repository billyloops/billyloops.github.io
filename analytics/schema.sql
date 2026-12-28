CREATE TABLE IF NOT EXISTS daily (
  day TEXT NOT NULL,
  code TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY(day,code)
) WITHOUT ROWID;

-- A second cleanup path when a new day/code arrives after a missed cron run.
CREATE TRIGGER IF NOT EXISTS trim_daily AFTER INSERT ON daily
BEGIN
  DELETE FROM daily WHERE day < date('now','-29 days');
END;

-- Only aggregate counts, no second copy of events. Empty dates read as zero.
CREATE VIEW IF NOT EXISTS owner_daily AS
WITH RECURSIVE calendar(day) AS (
  SELECT date('now')
  UNION ALL
  SELECT date(day,'-1 day') FROM calendar WHERE day > date('now','-29 days')
), actions AS (
  SELECT day, substr(code,instr(code,'/')+1) AS action, n FROM daily
  WHERE day BETWEEN date('now','-29 days') AND date('now')
    AND (code GLOB 'compact/*' OR code GLOB 'wide/*') AND n > 0
)
SELECT calendar.day AS day,
  sum(CASE WHEN action IN ('visit/first','visit/return') THEN n ELSE 0 END) AS visits,
  sum(CASE WHEN action GLOB 'launch/*' THEN n ELSE 0 END) AS launches,
  sum(CASE WHEN action GLOB 'complete/*' THEN n ELSE 0 END) AS completions,
  sum(CASE WHEN action='lesson/hero' THEN n ELSE 0 END) AS lesson_clicks,
  sum(CASE WHEN action IN ('classful/home','classful/game') THEN n ELSE 0 END) AS classful_clicks,
  sum(CASE WHEN action='classful/home' THEN n ELSE 0 END) AS from_lesson,
  sum(CASE WHEN action='classful/game' THEN n ELSE 0 END) AS from_game,
  sum(CASE WHEN action='launch/loophole' THEN n ELSE 0 END) AS bot_launches,
  sum(CASE WHEN action='complete/loophole' THEN n ELSE 0 END) AS bot_completions
FROM calendar LEFT JOIN actions USING(day)
GROUP BY calendar.day ORDER BY calendar.day DESC;

-- Short rows keep the private Studio view readable on a laptop.
CREATE VIEW IF NOT EXISTS owner_dashboard AS
WITH metrics(id,label) AS (VALUES
  (1,'Website visits'), (2,'Game launches'), (3,'Game completions'),
  (4,'Classroom lesson clicks'), (5,'Classful clicks'),
  (6,'From lesson card'), (7,'From game panel'),
  (8,'Loophole Bot launches'), (9,'Loophole Bot completions')
), series AS (
  SELECT id, label, day, CASE id
    WHEN 1 THEN visits WHEN 2 THEN launches WHEN 3 THEN completions
    WHEN 4 THEN lesson_clicks WHEN 5 THEN classful_clicks
    WHEN 6 THEN from_lesson WHEN 7 THEN from_game
    WHEN 8 THEN bot_launches WHEN 9 THEN bot_completions END AS n
  FROM owner_daily CROSS JOIN metrics
)
SELECT label AS "Opted-in activity",
  sum(CASE WHEN day = date('now') THEN n ELSE 0 END) AS "Today UTC",
  sum(CASE WHEN day >= date('now','-6 days') THEN n ELSE 0 END) AS "Last 7 days",
  sum(n) AS "Last 30 days"
FROM series GROUP BY id,label ORDER BY id;

-- Dedicated game report. Preserve the original owner views and their metric definitions.
CREATE VIEW IF NOT EXISTS loophole_daily AS
WITH actions AS (
  SELECT day, substr(code,instr(code,'/')+1) AS action, n FROM daily
  WHERE day BETWEEN date('now','-29 days') AND date('now')
    AND (code GLOB 'compact/*' OR code GLOB 'wide/*') AND n > 0
)
SELECT calendar.day AS day,
  sum(CASE WHEN action='start/loophole' THEN n ELSE 0 END) AS game_starts,
  sum(CASE WHEN action='lesson/loophole/begin' THEN n ELSE 0 END) AS tutorial_starts,
  sum(CASE WHEN action='lesson/loophole/finish' THEN n ELSE 0 END) AS tutorial_finishes,
  sum(CASE WHEN action='lesson/loophole/open' THEN n ELSE 0 END) AS pdf_opens,
  sum(CASE WHEN action='lesson/loophole/download' THEN n ELSE 0 END) AS download_clicks,
  sum(CASE WHEN action IN ('lesson/loophole/home','classful/home') THEN n ELSE 0 END) AS from_home,
  sum(CASE WHEN action IN ('lesson/loophole/game','classful/game') THEN n ELSE 0 END) AS from_game,
  sum(CASE WHEN action='lesson/loophole/lesson' THEN n ELSE 0 END) AS from_lesson,
  sum(CASE WHEN action IN ('classful/home','classful/game','lesson/loophole/home','lesson/loophole/game','lesson/loophole/lesson') THEN n ELSE 0 END) AS classful_clicks
FROM (SELECT day FROM owner_daily) calendar LEFT JOIN actions USING(day)
GROUP BY calendar.day ORDER BY calendar.day DESC;

CREATE VIEW IF NOT EXISTS bundle_daily AS
SELECT calendar.day AS day,
  coalesce(sum(CASE WHEN code IN ('compact/bundle/loophole','wide/bundle/loophole') THEN n ELSE 0 END),0) AS from_loophole,
  coalesce(sum(CASE WHEN code IN ('compact/bundle/racing','wide/bundle/racing') THEN n ELSE 0 END),0) AS from_racing
FROM (SELECT day FROM owner_daily) calendar LEFT JOIN daily USING(day)
GROUP BY calendar.day ORDER BY calendar.day DESC;

-- Loophole Bot study v1. Match only its 24 fixed event codes. Preserve an
-- explicit zero row for each day, layout and variant with no observations.
CREATE VIEW IF NOT EXISTS loophole_trial_daily AS
WITH layouts(layout) AS (VALUES ('compact'), ('wide')),
     variants(variant) AS (VALUES ('guided'), ('choice')),
     actions(action) AS (VALUES ('start'), ('flag'), ('correct'), ('miss'), ('solve'), ('replay')),
     counts AS (
       SELECT calendar.day, layout, variant, action, coalesce(daily.n, 0) AS n
       FROM (SELECT day FROM owner_daily) AS calendar
       CROSS JOIN layouts CROSS JOIN variants CROSS JOIN actions
       LEFT JOIN daily ON daily.day = calendar.day
         AND code = layout || '/bottrial/' || variant || '/' || action
         AND daily.n > 0
     )
SELECT day, layout, variant,
  sum(CASE WHEN action='start' THEN n ELSE 0 END) AS starts,
  sum(CASE WHEN action='flag' THEN n ELSE 0 END) AS flags,
  sum(CASE WHEN action='correct' THEN n ELSE 0 END) AS correct,
  sum(CASE WHEN action='miss' THEN n ELSE 0 END) AS misses,
  sum(CASE WHEN action IN ('correct','miss') THEN n ELSE 0 END) AS answers,
  sum(CASE WHEN action='solve' THEN n ELSE 0 END) AS solves,
  sum(CASE WHEN action='replay' THEN n ELSE 0 END) AS replays
FROM counts GROUP BY day, layout, variant ORDER BY day DESC, layout, variant;

-- Pool counts over the rolling window before computing rates. UTC event
-- dates are not matched cohorts. Null means no base or an impossible ratio.
CREATE VIEW IF NOT EXISTS loophole_trial_summary AS
WITH totals AS (
  SELECT variant, sum(starts) AS starts, sum(flags) AS flags, sum(correct) AS correct,
    sum(misses) AS misses, sum(answers) AS answers, sum(solves) AS solves, sum(replays) AS replays
  FROM loophole_trial_daily GROUP BY variant
)
SELECT variant, starts, correct,
  CASE WHEN starts > 0 AND correct <= starts THEN round(100.0 * correct / starts, 1) END AS learning_pct,
  misses, answers,
  CASE WHEN answers > 0 AND correct <= answers THEN round(100.0 * correct / answers, 1) END AS accuracy_pct,
  flags, CASE WHEN starts > 0 AND flags <= starts THEN round(100.0 * flags / starts, 1) END AS flag_pct,
  solves, CASE WHEN starts > 0 AND solves <= starts THEN round(100.0 * solves / starts, 1) END AS solve_pct,
  replays, CASE WHEN starts > 0 AND replays <= starts THEN round(100.0 * replays / starts, 1) END AS replay_pct
FROM totals ORDER BY variant DESC;

-- Daily challenges v1. A first answer reveals the explanation. A return is
-- credited to the UTC date and width of the browser's first shared finish.
CREATE VIEW IF NOT EXISTS daily_challenge_days AS
WITH layouts(layout) AS (VALUES ('compact'), ('wide')),
counts AS (
  SELECT calendar.day, layout,
    sum(CASE WHEN code = layout || '/daily/photo/view' THEN n ELSE 0 END) AS photo_views,
    sum(CASE WHEN code = layout || '/daily/photo/finish' THEN n ELSE 0 END) AS photo_answers,
    sum(CASE WHEN code = layout || '/daily/photo/check' THEN n ELSE 0 END) AS photo_checks,
    sum(CASE WHEN code = layout || '/daily/claim/view' THEN n ELSE 0 END) AS claim_views,
    sum(CASE WHEN code = layout || '/daily/claim/finish' THEN n ELSE 0 END) AS claim_answers,
    sum(CASE WHEN code = layout || '/daily/claim/check' THEN n ELSE 0 END) AS claim_checks,
    sum(CASE WHEN code = layout || '/daily/day/played' THEN n ELSE 0 END) AS browser_days,
    sum(CASE WHEN code = layout || '/daily/cohort/first' THEN n ELSE 0 END) AS first_finishes,
    sum(CASE WHEN code = layout || '/daily/cohort/returned' THEN n ELSE 0 END) AS returned_in_week
  FROM (SELECT day FROM owner_daily) AS calendar CROSS JOIN layouts
  LEFT JOIN daily ON daily.day = calendar.day AND daily.n > 0
    AND daily.code GLOB layout || '/daily/*'
  GROUP BY calendar.day, layout
)
SELECT day, layout, photo_views + claim_views AS views, photo_answers + claim_answers AS first_answers,
  photo_checks + claim_checks AS evidence_checks, browser_days,
  photo_views, photo_answers, photo_checks, claim_views, claim_answers, claim_checks,
  first_finishes, returned_in_week, day < date('now','-8 days') AS fully_observed
FROM counts ORDER BY day DESC, layout;

-- Daily play follows the browser's calendar. Allow an extra date for UTC
-- boundaries before including a group in either side of the return rate.
CREATE VIEW IF NOT EXISTS daily_challenge_summary AS
WITH filters(audience) AS (VALUES ('all'), ('compact'), ('wide')),
totals AS (
  SELECT audience, sum(views) AS views, sum(first_answers) AS first_answers,
    sum(evidence_checks) AS evidence_checks, sum(browser_days) AS browser_days,
    sum(photo_views) AS photo_views, sum(photo_answers) AS photo_answers, sum(photo_checks) AS photo_checks,
    sum(claim_views) AS claim_views, sum(claim_answers) AS claim_answers, sum(claim_checks) AS claim_checks,
    sum(CASE WHEN fully_observed THEN first_finishes ELSE 0 END) AS eligible_first_finishes,
    sum(CASE WHEN fully_observed THEN returned_in_week ELSE 0 END) AS seven_day_returns,
    sum(CASE WHEN NOT fully_observed THEN first_finishes ELSE 0 END) AS pending_first_finishes
  FROM daily_challenge_days JOIN filters ON audience = 'all' OR audience = layout
  GROUP BY audience
)
SELECT audience, views, first_answers,
  CASE WHEN views > 0 AND first_answers <= views THEN round(100.0 * first_answers / views, 1) END AS completion_pct,
  evidence_checks,
  CASE WHEN first_answers > 0 AND evidence_checks <= first_answers THEN round(100.0 * evidence_checks / first_answers, 1) END AS evidence_check_pct,
  eligible_first_finishes, seven_day_returns,
  CASE WHEN eligible_first_finishes > 0 AND seven_day_returns <= eligible_first_finishes
    THEN round(100.0 * seven_day_returns / eligible_first_finishes, 1) END AS seven_day_return_pct,
  pending_first_finishes, browser_days,
  photo_views, photo_answers, photo_checks, claim_views, claim_answers, claim_checks
FROM totals ORDER BY audience;

-- One row per UTC day, layout and game. Copies apply only to Fix the Prompt.
CREATE VIEW IF NOT EXISTS arcade_daily AS
WITH layouts(layout) AS (VALUES ('compact'),('wide')),
games(game) AS (VALUES ('loophole'),('prompt')),
actions(action) AS (VALUES ('start'),('finish'),('retry'),('replay'),('home'),('copycozy'),('copymovie')),
counts AS (
  SELECT calendar.day, layout, game, action, coalesce(daily.n,0) AS n
  FROM (SELECT day FROM owner_daily) calendar
  CROSS JOIN layouts CROSS JOIN games CROSS JOIN actions
  LEFT JOIN daily ON daily.day=calendar.day
    AND daily.code=layout||'/arcade/'||game||'/'||action AND daily.n>0
  WHERE game='prompt' OR action NOT IN ('copycozy','copymovie')
)
SELECT day, layout, game,
  sum(CASE WHEN action='start' THEN n ELSE 0 END) AS starts,
  sum(CASE WHEN action='finish' THEN n ELSE 0 END) AS finishes,
  sum(CASE WHEN action='retry' THEN n ELSE 0 END) AS retries,
  sum(CASE WHEN action='replay' THEN n ELSE 0 END) AS replays,
  sum(CASE WHEN action='home' THEN n ELSE 0 END) AS home_starts,
  sum(CASE WHEN action='copycozy' THEN n END) AS cozy_copies,
  sum(CASE WHEN action='copymovie' THEN n END) AS movie_copies
FROM counts GROUP BY day, layout, game ORDER BY day DESC, layout, game;

-- Play the News. The two most recent UTC dates still have an open return window.
CREATE VIEW IF NOT EXISTS play_the_news_days AS
WITH RECURSIVE dates(day) AS (
  SELECT date('now','-29 days')
  UNION ALL SELECT date(day,'+1 day') FROM dates WHERE day < date('now')
), counts AS (
  SELECT dates.day,
    sum(CASE WHEN code IN ('compact/news/start','wide/news/start') THEN n ELSE 0 END) players,
    sum(CASE WHEN code IN ('compact/news/finish','wide/news/finish') THEN n ELSE 0 END) finishes,
    sum(CASE WHEN code IN ('compact/news/return','wide/news/return') THEN n ELSE 0 END) returns
  FROM dates LEFT JOIN daily USING(day) GROUP BY dates.day
)
SELECT day, players, finishes,
  CASE WHEN finishes<=players THEN round(100.0*finishes/players,1) END completion_pct,
  CASE WHEN day<date('now','-1 day') THEN returns END next_day_returns,
  CASE WHEN day<date('now','-1 day') AND returns<=players THEN round(100.0*returns/players,1) END next_day_return_pct
FROM counts;

CREATE VIEW IF NOT EXISTS play_the_news_summary AS
WITH totals AS (
  SELECT sum(players) player_days, sum(finishes) finishes,
    sum(CASE WHEN next_day_returns IS NOT NULL THEN players ELSE 0 END) eligible_player_days,
    sum(next_day_returns) next_day_returns
  FROM play_the_news_days
)
SELECT player_days, finishes,
  CASE WHEN finishes<=player_days THEN round(100.0*finishes/player_days,1) END completion_pct,
  eligible_player_days, next_day_returns,
  CASE WHEN next_day_returns<=eligible_player_days THEN round(100.0*next_day_returns/eligible_player_days,1) END next_day_return_pct
FROM totals;

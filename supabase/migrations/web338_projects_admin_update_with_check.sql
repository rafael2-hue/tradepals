-- WEB-338 — make the WITH CHECK on the projects admin-UPDATE policy explicit.
--
-- MANUAL / OPTIONAL — do NOT auto-apply. Prod migrations for this project are
-- hot-edited and untracked in this repo (see WEB-316) and migration numbers
-- collide, so this file is intentionally NOT given a numeric sequence prefix and
-- must be reviewed + applied by hand against prod by a human.
--
-- Why it's optional: this is defense-in-depth, not a live hole. On an UPDATE
-- policy a NULL WITH CHECK already defaults to the USING expression in Postgres,
-- so the admin-update path is currently safe (an admin cannot re-point a project
-- to another account). This just states the check explicitly so a future edit
-- can't silently widen it, matching the "Users manage own projects" policy which
-- already carries an explicit WITH CHECK.
--
-- The other in-scope policies were confirmed sound and need no change:
--   • projects        "Users manage own projects"          ALL    USING + WITH CHECK = (electrician_id = auth.uid())
--   • project_members "Manage members of manageable projects" ALL USING + WITH CHECK = (manageable project)
--   • project_events  "Events on manageable projects"       ALL    USING + WITH CHECK = (manageable project)

BEGIN;

DROP POLICY IF EXISTS "Account admins update org projects" ON public.projects;

CREATE POLICY "Account admins update org projects"
  ON public.projects
  FOR UPDATE
  USING (is_account_admin(auth.uid()) AND account_root(electrician_id) = account_root(auth.uid()))
  WITH CHECK (is_account_admin(auth.uid()) AND account_root(electrician_id) = account_root(auth.uid()));

COMMIT;

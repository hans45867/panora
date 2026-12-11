-- Bullhorn (ATS) connector: additive migration for an existing database.
-- Adds the connector_sets.ats_bullhorn flag (written by project creation and the
-- dashboard connector toggles). Safe to re-run. Fresh installs get it from init.sql.
BEGIN;
ALTER TABLE connector_sets ADD COLUMN IF NOT EXISTS ats_bullhorn boolean NULL;
UPDATE connector_sets SET ats_bullhorn = TRUE WHERE ats_bullhorn IS NULL;
COMMIT;

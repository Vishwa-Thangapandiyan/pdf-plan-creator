-- Runs once, the first time the database volume is created.
-- A separate database for automated tests, so tests never touch your real plans.
CREATE DATABASE plancreator_test OWNER plancreator;

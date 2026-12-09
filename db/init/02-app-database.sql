-- Runs once, the first time the database volume is created.
-- The database of the app in Docker (`docker compose up`), kept apart from the plans you make
-- while developing, because its PDFs live in a different place (a volume, not backend/uploads).
CREATE DATABASE plancreator_app OWNER plancreator;

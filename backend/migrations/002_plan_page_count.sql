-- 002: remember how many pages each plan's PDF has. The API counts them when the PDF is
-- uploaded, refuses icons on pages that don't exist, and the dashboard shows the count.
-- Plans made before this migration keep NULL here ("not counted"); every new plan has a number.
ALTER TABLE plans ADD COLUMN page_count integer CHECK (page_count >= 1);

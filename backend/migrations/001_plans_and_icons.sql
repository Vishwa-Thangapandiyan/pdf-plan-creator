-- 001: the two tables the app stores. Never edit a migration once it has run anywhere;
-- add a new numbered file instead (002_..., 003_...).

-- A plan is one uploaded PDF with a name. The PDF itself stays on disk (backend/uploads/);
-- the database stores only where it is.
CREATE TABLE plans (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- Names don't have to be unique (two "Sai Residency" plans are allowed), but can't be blank.
  name          text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  pdf_file_path text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- One row per placed icon. Only accepted icons are stored; suggested icons live in the browser.
CREATE TABLE plan_icons (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- Deleting a plan deletes its icons with it.
  plan_id     integer NOT NULL REFERENCES plans (id) ON DELETE CASCADE,
  page_number integer NOT NULL CHECK (page_number >= 1),
  icon_type   text NOT NULL CHECK (icon_type IN
                ('kitchen_stove', 'parking', 'sofa', 'tv', 'fire_extinguisher', 'first_aid')),
  -- The icon's centre as a percentage of the page's width and height, from the top-left.
  -- NUMERIC(7,4) stores exactly what was sent, to 4 decimal places (35.1234).
  position_x  numeric(7, 4) NOT NULL CHECK (position_x BETWEEN 0 AND 100),
  position_y  numeric(7, 4) NOT NULL CHECK (position_y BETWEEN 0 AND 100),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Opening a plan looks up its icons by plan_id, so index it.
CREATE INDEX plan_icons_plan_id_idx ON plan_icons (plan_id);

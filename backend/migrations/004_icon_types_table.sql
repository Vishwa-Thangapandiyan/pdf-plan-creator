-- 004: icon types of your own (#29). Until now the list of icon types lived in a CHECK; now it
-- is a table, so the agent (or a person, from the find box) can add one ("Piano"). The 22 drawn
-- types are rows too, marked builtin, so every icon can point at its type with a foreign key.
CREATE TABLE icon_types (
  key        text PRIMARY KEY CHECK (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  label      text NOT NULL CHECK (char_length(btrim(label)) BETWEEN 1 AND 40),
  -- the letters drawn on your own types' squares ("PNO"); the built-in ones have pictures instead
  short      text CHECK (short ~ '^[A-Z0-9]{1,3}$'),
  builtin    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (builtin OR short IS NOT NULL)
);
-- "Piano" and "piano" are the same icon type
CREATE UNIQUE INDEX icon_types_label_key ON icon_types (lower(btrim(label)));

-- The 22, in palette order. The list must match backend/src/icon-types.js.
INSERT INTO icon_types (key, label, builtin) VALUES
  ('fire_extinguisher', 'Fire extinguisher', true),
  ('fire_alarm', 'Fire alarm call point', true),
  ('smoke_detector', 'Smoke detector', true),
  ('first_aid', 'First aid', true),
  ('emergency_exit', 'Emergency exit', true),
  ('assembly_point', 'Assembly point', true),
  ('sofa', 'Sofa', true),
  ('tv', 'TV', true),
  ('bed', 'Bed', true),
  ('dining_table', 'Dining table', true),
  ('wardrobe', 'Wardrobe', true),
  ('plant', 'Plant', true),
  ('kitchen_stove', 'Kitchen stove', true),
  ('fridge', 'Fridge', true),
  ('sink', 'Sink', true),
  ('washing_machine', 'Washing machine', true),
  ('water_heater', 'Water heater', true),
  ('wc', 'WC', true),
  ('shower', 'Shower', true),
  ('ac_unit', 'AC unit', true),
  ('electrical_board', 'Electrical board', true),
  ('parking', 'Parking', true);

-- Each icon's type must be a row above. RESTRICT: a type that icons use can't be removed.
ALTER TABLE plan_icons DROP CONSTRAINT plan_icons_icon_type_check;
ALTER TABLE plan_icons ADD CONSTRAINT plan_icons_icon_type_fkey
  FOREIGN KEY (icon_type) REFERENCES icon_types (key) ON DELETE RESTRICT;

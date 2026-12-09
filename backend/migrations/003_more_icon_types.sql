-- 16 more icon types (Step 7, #23): 22 in all. The list must match backend/src/icon-types.js.
-- A CHECK can't be edited, so the old one (the six, from 001) is dropped and a wider one added,
-- in one transaction: every icon already saved is one of the six, so it passes the new check too.
ALTER TABLE plan_icons DROP CONSTRAINT plan_icons_icon_type_check;
ALTER TABLE plan_icons ADD CONSTRAINT plan_icons_icon_type_check CHECK (icon_type IN (
  'fire_extinguisher',
  'fire_alarm',
  'smoke_detector',
  'first_aid',
  'emergency_exit',
  'assembly_point',
  'sofa',
  'tv',
  'bed',
  'dining_table',
  'wardrobe',
  'plant',
  'kitchen_stove',
  'fridge',
  'sink',
  'washing_machine',
  'water_heater',
  'wc',
  'shower',
  'ac_unit',
  'electrical_board',
  'parking'
));

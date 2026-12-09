// The 22 icon types, in the order the palette lists them: the spec's six plus 16 more (#23).
// The keys are the API's icon_type values (backend/src/icon-types.js). `symbol` is the id in
// public/icons.svg. `kind` sets how the icon is drawn: safety icons are IS 16451 tiles (red for
// fire-fighting equipment and alarms, green for first aid and escape, ADR 0004); everyday icons are
// ink glyphs. `group` is the palette heading it sits under (ICON_GROUPS). `bold`: the first aid
// cross is drawn with a heavier line, as the sign is.
export const ICON_TYPES = {
  fire_extinguisher: { label: 'Fire extinguisher', symbol: 'ext', kind: 'red', group: 'safety' },
  fire_alarm: { label: 'Fire alarm call point', symbol: 'alarm', kind: 'red', group: 'safety' },
  smoke_detector: { label: 'Smoke detector', symbol: 'smoke', kind: 'red', group: 'safety' },
  first_aid: { label: 'First aid', symbol: 'aid', kind: 'green', group: 'safety', bold: true },
  emergency_exit: { label: 'Emergency exit', symbol: 'exit', kind: 'green', group: 'safety' },
  assembly_point: { label: 'Assembly point', symbol: 'assembly', kind: 'green', group: 'safety' },
  sofa: { label: 'Sofa', symbol: 'sofa', kind: 'ink', group: 'furniture' },
  tv: { label: 'TV', symbol: 'tv', kind: 'ink', group: 'furniture' },
  bed: { label: 'Bed', symbol: 'bed', kind: 'ink', group: 'furniture' },
  dining_table: { label: 'Dining table', symbol: 'dining', kind: 'ink', group: 'furniture' },
  wardrobe: { label: 'Wardrobe', symbol: 'wardrobe', kind: 'ink', group: 'furniture' },
  plant: { label: 'Plant', symbol: 'plant', kind: 'ink', group: 'furniture' },
  kitchen_stove: { label: 'Kitchen stove', symbol: 'stove', kind: 'ink', group: 'kitchen' },
  fridge: { label: 'Fridge', symbol: 'fridge', kind: 'ink', group: 'kitchen' },
  sink: { label: 'Sink', symbol: 'sink', kind: 'ink', group: 'kitchen' },
  washing_machine: { label: 'Washing machine', symbol: 'washer', kind: 'ink', group: 'kitchen' },
  water_heater: { label: 'Water heater', symbol: 'heater', kind: 'ink', group: 'kitchen' },
  wc: { label: 'WC', symbol: 'wc', kind: 'ink', group: 'bathroom' },
  shower: { label: 'Shower', symbol: 'shower', kind: 'ink', group: 'bathroom' },
  ac_unit: { label: 'AC unit', symbol: 'ac', kind: 'ink', group: 'services' },
  electrical_board: { label: 'Electrical board', symbol: 'board', kind: 'ink', group: 'services' },
  parking: { label: 'Parking', symbol: 'park', kind: 'ink', group: 'services' },
}

/** The palette's headings, in order. */
export const ICON_GROUPS = [
  { id: 'safety', label: 'Safety' },
  { id: 'furniture', label: 'Furniture' },
  { id: 'kitchen', label: 'Kitchen and utility' },
  { id: 'bathroom', label: 'Bathroom' },
  { id: 'services', label: 'Services and outside' },
]

/** Keys 1–6 choose the spec's six icon types, as they always have (editor/shortcuts.js). */
export const KEYED_TYPES = [
  'fire_extinguisher',
  'first_aid',
  'kitchen_stove',
  'sofa',
  'tv',
  'parking',
]

/** The drag-and-drop data type that carries an icon type from the palette to the plan. */
export const ICON_DRAG_TYPE = 'application/x-plan-icon-type'

/** The icon type keys in one palette group, in order, whose label contains `find` (any case). */
export function iconTypesIn(group, find = '') {
  const words = find.trim().toLowerCase()
  return Object.keys(ICON_TYPES).filter(
    (type) =>
      ICON_TYPES[type].group === group && ICON_TYPES[type].label.toLowerCase().includes(words),
  )
}

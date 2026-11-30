// The six icon types, in the order the palette lists them (safety first).
// The keys are the API's icon_type values (backend/src/icon-types.js). `symbol` is the id in
// public/icons.svg. `kind` sets how the icon is drawn: safety icons are IS 16451 tiles (a red square
// for fire-fighting equipment, a green one for first aid, ADR 0004); everyday icons are ink glyphs.
export const ICON_TYPES = {
  fire_extinguisher: { label: 'Fire extinguisher', symbol: 'ext', kind: 'red', group: 'safety' },
  first_aid: { label: 'First aid', symbol: 'aid', kind: 'green', group: 'safety' },
  kitchen_stove: { label: 'Kitchen stove', symbol: 'stove', kind: 'ink', group: 'home' },
  sofa: { label: 'Sofa', symbol: 'sofa', kind: 'ink', group: 'home' },
  tv: { label: 'TV', symbol: 'tv', kind: 'ink', group: 'home' },
  parking: { label: 'Parking', symbol: 'park', kind: 'ink', group: 'home' },
}

/** The drag-and-drop data type that carries an icon type from the palette to the plan. */
export const ICON_DRAG_TYPE = 'application/x-plan-icon-type'

/** The icon type keys in one palette group, in order: 'safety' or 'home'. */
export function iconTypesIn(group) {
  return Object.keys(ICON_TYPES).filter((type) => ICON_TYPES[type].group === group)
}

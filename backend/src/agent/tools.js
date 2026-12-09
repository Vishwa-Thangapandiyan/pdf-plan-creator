// The agent's tools (issues #4 and #21): what the model is allowed to ask our code to do.
//
// A tool is only a description handed to the model: a name, a sentence on when to use it, and
// its inputs as JSON Schema. The model never runs anything. When it wants a tool, its reply
// says "call place_icon with { … }", and our loop (loop.js) checks that request and acts on it.
//
// The descriptions matter as much as the code: they are the only instructions the model gets
// about each input. The x and y wording below is what stopped a model sending pixels (640, 610)
// instead of percent (docs/adr/0003).

import { ICON_TYPES } from '../icon-types.js' // one list for the database, the editor and the agent

// Suggests one icon. The model calls it once per icon it wants to place.
export const placeIcon = {
  type: 'function',
  function: {
    name: 'place_icon',
    description:
      'Suggest one icon on the plan. Call it once for each icon the instruction asks for. ' +
      'Place it inside the room the instruction names: where the instruction says, else at ' +
      'the usual spot for that icon (a fire extinguisher by the room’s door, a stove along ' +
      'the kitchen counter, a smoke detector in the middle of the room, an emergency exit at ' +
      'the main door), else near the room’s label. Never on the label itself: the ' +
      'person must still read it, so keep the icon about 5 below or above the label’s y.',
    parameters: {
      type: 'object',
      properties: {
        icon_type: {
          type: 'string',
          enum: ICON_TYPES, // the model can only pick one of the 22 names
          description: 'Which icon to place.',
        },
        page: {
          type: 'integer', // whole numbers only: there is no page 1.5
          minimum: 1,
          description:
            'The page number, starting at 1: a page you have seen (the one on screen, or one ' +
            'you looked at with look_at_page).',
        },
        room: {
          type: 'string',
          description: 'The room the icon goes in, written exactly as its label on the page.',
        },
        location: {
          type: 'string',
          maxLength: 60,
          description:
            'Optional: where in the room, in a few words, like "at the entrance" or "by the ' +
            'main door". Give it when the instruction says where, or when you chose a usual spot.',
        },
        x: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description:
            'The icon’s centre, across: percent (0–100) of the page’s width from the left edge. ' +
            'The same unit as the room label positions you were given. Not pixels.',
        },
        y: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description:
            'The icon’s centre, down: percent (0–100) of the page’s height from the top edge. ' +
            'The same unit as the room label positions you were given. Not pixels.',
        },
      },
      required: ['icon_type', 'page', 'room', 'x', 'y'],
    },
  },
}

// Asks the person a question instead of guessing. Using it ends the agent's turn.
export const askUser = {
  type: 'function',
  function: {
    name: 'ask_user',
    description:
      'Ask the person one short question instead of placing an icon, when you cannot place it ' +
      'with confidence: the room is on no page of the plan, or the instruction is unclear. ' +
      'Name the closest rooms you can see, ' +
      'so the answer is easy. Example: "I can’t find a gym on this plan. Did you mean the ' +
      'Living / Dining room or Bedroom 1?"',
    parameters: {
      type: 'object',
      properties: {
        question: { type: 'string', description: 'The question, in one or two plain sentences.' },
        answers: {
          type: 'array',
          items: { type: 'string' },
          maxItems: 3,
          description:
            'Optional: up to 3 short answers the person can click instead of typing, like ' +
            '"Yes, CAR PARKING". Leave it out when the answer can’t be guessed.',
        },
      },
      required: ['question'],
    },
  },
}

// Shows the model another page of the plan (issue #21). It starts with the page on screen and
// a list of the room labels on every other page; to place an icon on another page it must look
// at that page first. A tool's answer can only be text, so the loop sends the picture in a
// message of its own, right after the tool answers.
export const lookAtPage = {
  type: 'function',
  function: {
    name: 'look_at_page',
    description:
      'See another page of the plan: its picture and the text printed on it come in the next ' +
      'message. Call it before placing an icon on a page other than the one on screen, when ' +
      'the room is on that page (the room labels of every page are listed for you).',
    parameters: {
      type: 'object',
      properties: {
        page: { type: 'integer', minimum: 1, description: 'The page to see, starting at 1.' },
      },
      required: ['page'],
    },
  },
}

// Makes a new icon type when none of them is what the instruction asks for (#29): "a piano in the
// living room" → create_icon_type("Piano"), then place_icon with the key it returns. The new type
// is drawn as a square with a few letters, and saved at once, so it joins the palette for every
// plan. The server refuses a name that's taken and hands back the type that has it instead.
export const createIconType = {
  type: 'function',
  function: {
    name: 'create_icon_type',
    description:
      'Make a new icon type, when the instruction asks for something that none of the icon ' +
      'types is (a piano, a bookshelf, a water tank). Not for something an existing type ' +
      'already means: a couch is a sofa, a cooker is a kitchen_stove, a toilet is a wc. It ' +
      'answers with the new type’s name; then place it with place_icon.',
    parameters: {
      type: 'object',
      properties: {
        label: {
          type: 'string',
          maxLength: 40,
          description: 'Its name as a person says it, in a few words: "Piano", "Water tank".',
        },
        short: {
          type: 'string',
          maxLength: 3,
          description: 'Up to 3 capital letters drawn on the icon: "PNO", "WT".',
        },
      },
      required: ['label'],
    },
  },
}

// The tools for one run: place_icon may use any of `iconTypes` (the 22 and your own), and
// create_icon_type is offered when the run can make types (the route can; the eval and the SDK
// comparison don't).
export function toolsFor(iconTypes, { canMake = false } = {}) {
  const place = structuredClone(placeIcon)
  place.function.parameters.properties.icon_type.enum = [...iconTypes]
  return canMake ? [place, lookAtPage, askUser, createIconType] : [place, lookAtPage, askUser]
}

// The tools with the 22 icon types and no create_icon_type: what the SDK comparison sends.
export const tools = toolsFor(ICON_TYPES)

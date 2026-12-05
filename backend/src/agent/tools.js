// The agent's two tools (issue #4): what the model is allowed to ask our code to do.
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
      'the kitchen counter), else near the room’s label.',
    parameters: {
      type: 'object',
      properties: {
        icon_type: {
          type: 'string',
          enum: ICON_TYPES, // the model can only pick one of the six names
          description: 'Which icon to place.',
        },
        page: {
          type: 'integer', // whole numbers only: there is no page 1.5
          minimum: 1,
          description: 'The page number, starting at 1: the page you were shown.',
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
      'with confidence: the room is not on this page, the instruction is unclear, or it asks ' +
      'for an icon that is not one of the six types. Name the closest rooms you can see, so ' +
      'the answer is easy. Example: "I can’t find a gym on this page. Did you mean the ' +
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

// What the loop sends with every model call.
export const tools = [placeIcon, askUser]

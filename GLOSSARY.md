# PDF Plan Creator

A tool for marking up a home floor plan with symbols, saving the result, and reopening it exactly as it was left.

## Language

### Plans

**Plan**:
A named floor plan PDF together with every icon placed on it.
_Avoid_: Project, document, drawing

**Floor plan PDF**:
The file the user uploaded. It is kept exactly as uploaded and never changed.
_Avoid_: Drawing, blueprint, upload

**Page**:
One page of the floor plan PDF, numbered from 1.
_Avoid_: Sheet, slide

### Marking up

**Icon type**:
One kind of symbol a user can place. The 22 built-in ones are the spec's six (kitchen stove, parking, sofa, TV, fire extinguisher, first aid) and 16 more, such as smoke detector, bed and WC; then there are **your own icon types**.
_Avoid_: Icon (when you mean the kind), asset, symbol

**Your own icon type**:
An icon type made by the agent or the user when none of the built-in ones fits ("Piano"), kept for every plan and drawn as up to three letters on a square.
_Avoid_: Custom icon, new icon, user icon

**Icon**:
One icon type placed on one page of a plan at a position. Three fire extinguishers on a plan are three icons of one icon type.
_Avoid_: Marker, pin, symbol, placement

**Position**:
Where an icon's centre sits on its page, given as a percentage (0–100) of the page's width and height, measured from the top-left corner.
_Avoid_: Coordinates (unqualified), pixels, location

**Icon schedule**:
The table that counts icons of each icon type on each page and in total, like the legend printed on a drawing. Suggested icons are not counted.
_Avoid_: Legend (that is the tab it lives in), summary, stats

**Safety icon**:
An icon type that marks safety equipment (fire extinguisher, first aid). It is drawn in safety-sign colours so it stands out from everyday icons.
_Avoid_: Emergency icon

### The agent

**Agent**:
The AI helper in the editor that reads a page of the plan and suggests icons from a typed instruction.
_Avoid_: Bot, assistant, "the AI"

**Instruction**:
What the user types to the agent, e.g. "Put a fire extinguisher by the kitchen door".
_Avoid_: Prompt, query, command

**Suggested icon**:
An icon the agent proposed that the user has not yet accepted. It is not part of the plan and is never saved; accepting it turns it into an ordinary icon.
_Avoid_: AI icon, draft icon, pending icon

**Room label**:
Text printed on the floor plan PDF that names an area, such as "KITCHEN" or "GARAGE".
_Avoid_: Room name, tag

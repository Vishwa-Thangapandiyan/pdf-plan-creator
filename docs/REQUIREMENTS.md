# PDF Plan Creator – MVP Requirements

> Text copy of `docs/Home_Plan_Creator_MVP_Requirements.pdf`, made so it's easy to search and quote.
> The PDF is the source of truth; if the two ever differ, the PDF wins. Section numbers match the PDF.

## 1. Project Overview

Develop a simple web-based PDF Plan Creator application where users can upload a Home plan (PDF), select predefined icons, position them anywhere on the PDF using drag-and-drop, and save their work.

**Primary Objective:** Build a working end-to-end MVP that demonstrates PDF rendering, interactive icon placement, coordinate storage, and saved plan retrieval.

**Sample PDF:** Use any 2D Home plan from online.

## 2. Core Functional Requirements

### Module 1: PDF Upload
- Provide an option to upload a PDF file.
- Accept PDF files only.
- Maximum file size: 5MB.
- Display the uploaded PDF in a viewer.
- Support multi-page PDFs with page navigation.
- Preserve the original PDF without modifying its contents.

### Module 2: Icon Library
Display a sidebar containing predefined icons that users can place on the PDF.

Initial icons:
- Kitchen stove
- Parking
- Sofa
- TV
- Fire Extinguisher
- First Aid

Each icon should have a predefined image or SVG design.

### Module 3: Drag-and-Drop Icon Placement
Users should be able to:
- Select an icon from the sidebar.
- Drag and drop the icon anywhere on the PDF.
- Add multiple instances of the same icon.
- Move an already placed icon to a different position.
- Select and delete an icon.
- View icon positions immediately after placement.
- Allow users to reposition, add, or delete icons before saving the changes.

**Important:** Icon positions must remain accurate even when the PDF viewer changes size or zoom level.

### Module 4: Save Plan
- Provide a **Save Plan** button.
- Allow the user to enter a plan name.
- Store the uploaded PDF reference and icon details in the backend.
- Save each icon's type, page number, X coordinate, and Y coordinate.
- Display a success message after saving.
- Allow an existing plan to be updated without creating a duplicate.

### Module 5: View Plans
- Display a list of previously saved plans.
- Show the plan name and creation date.
- Allow users to open a saved plan.
- Load the original PDF with all saved icons in their exact positions.

## 3. User Workflow
1. User opens the application.
2. User clicks **Create New Plan**.
3. User uploads a PDF floor plan.
4. The PDF is displayed in the editor.
5. User selects an icon from the sidebar.
6. User places the icon at the required location.
7. User repeats the process for other icons.
8. User enters the plan name and clicks Save.
9. User returns to the saved plan list.
10. User can open the plan and sees all previously placed icons.

## 4. Suggested Application Screens

**Screen 1 – Dashboard**
- Create New Plan button
- Saved Plans list
- View icon/button

**Screen 2 – Saved Plan Viewer**
- Display saved PDF
- Show all saved icons
- Edit Plan button
- Back to Dashboard button

## 5. Suggested Technology Stack
- **Frontend:** Vue 3 + Vite
- **PDF Rendering:** PDF.js
- **Icon Placement:** Konva.js / Vue-Konva
- **Backend:** Node / Laravel REST API
- **Database:** PostgreSQL / MongoDB
- **File Storage:** Local storage for the MVP

## 6. Suggested Database Structure

**Table: plans** — id, name, pdf_file_path, created_at, updated_at

**Table: plan_icons** — id, plan_id, page_number, icon_type, position_x, position_y, created_at, updated_at

Store icon coordinates relative to the PDF page dimensions so that resizing the viewer does not change the saved positions.

## 7. Required API Endpoints
- `POST /api/plans` – Upload PDF and create plan.
- `GET /api/plans` – Retrieve saved plans.
- `GET /api/plans/{id}` – Retrieve plan and icon details.
- `PUT /api/plans/{id}` – Update plan name and icon positions.
- `DELETE /api/plans/{id}` – Delete plan.

## 8. Out of Scope – MVP Version 1
The following are not required:
- User login and registration
- AI-based automatic icon detection
- PDF export/download with icons
- Advanced icon rotation, resizing, or drawing tools

These can be developed in future versions.

## 9. Acceptance Criteria
The MVP will be considered completed when:
- A user can upload a valid PDF successfully.
- The PDF renders correctly in the browser.
- At least six predefined icons are available.
- Users can place, move, and delete icons.
- Multiple icons can be placed on the same page.
- Icon positions can be saved to the database.
- A saved plan can be viewed successfully.
- Saved icons appear in the same positions, including after browser refresh.
- The application works without critical frontend or backend errors.

## 10. Final Deliverables
- Working web application
- Frontend and backend source code
- Database migration files
- API documentation
- Setup instructions in a README file
- Short demonstration of the complete workflow

## 11. AI Chat Interface & AI Agent Integration

**Objective:** Integrate an AI-powered chat interface into the existing Plan Creator web application, allowing users to place icons on an uploaded floor plan using natural-language instructions instead of manually dragging and dropping them.

### 11.1 AI Chat Interface
- Add an AI chat panel to the existing Plan Editor screen.
- Provide a text input where users can enter instructions.
- Include a Send button to submit instructions to the AI agent.
- Display AI responses and confirmation messages in the chat panel.

**Example User Instruction:** "Place a fire extinguisher icon inside the kitchen entrance and add a Parking icon near the main entrance."

### 11.2 AI Agent Functionality
The AI agent should:
1. Understand the user's natural-language instruction.
2. Analyse the currently uploaded floor plan using an AI model with vision capabilities.
3. Identify the requested icons from the existing icon library.
4. Identify the relevant locations on the floor plan, such as Kitchen, Main Entrance, Parking, Hall, etc.
5. Determine suitable X and Y coordinates for each icon.
6. Return the icon types and positions in a structured JSON response.
7. Automatically place the icons on the PDF using the existing icon placement functionality.
8. Display a confirmation message in the chat interface.

### 11.3 Example AI Response
```json
{
  "action": "place_icons",
  "icons": [
    { "icon_type": "fire_extinguisher", "location": "kitchen_entrance", "x": 35, "y": 45 },
    { "icon_type": "parking", "location": "main_entrance", "x": 70, "y": 80 }
  ]
}
```
*Coordinates are illustrative percentages relative to the PDF page.*

### 11.4 Integration with Existing Application
- Reuse the existing PDF viewer and icon library.
- AI-generated icon placements should appear immediately on the current plan.
- Users should be able to manually move or delete AI-placed icons.
- Users should review the suggested placements before saving.
- Save AI-placed icons using the existing Save Plan functionality.
- If the AI cannot identify a requested location, it should ask the user for clarification rather than place an icon randomly.

**Expected Workflow:** Upload PDF → Open AI Chat → Enter Instruction → AI Analyses Floor Plan → Icons Automatically Placed → User Reviews → Save Plan

**Note:** This AI agent integration is the final development task (Module 11) and should begin only after the core Plan Creator application, including PDF upload, icon placement, saving, and viewing functionality, is completed and tested.

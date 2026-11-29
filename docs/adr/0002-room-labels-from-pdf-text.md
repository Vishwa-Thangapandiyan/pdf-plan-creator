# Give the agent room labels from the PDF text, not just a picture

When the agent is asked to place icons, it receives the page image **and** a list of room labels ("KITCHEN", "GARAGE") with their exact positions, read from the PDF's text layer with PDF.js. Vision models only estimate where things are in an image; the text layer gives exact positions, so the agent can work from real data instead of guessing. Scanned plans with no text layer fall back to the image alone.

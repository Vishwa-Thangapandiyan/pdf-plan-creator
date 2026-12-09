# 06 · Drawing the PDF (PDF.js)

> ⏱ About 7 minutes · Code: `frontend/src/pdf/`, `frontend/src/components/editor/PdfPage.vue`, `EditorCanvas.vue`, `IconLayer.vue`; the download: `backend/src/export-pdf.js`

## 🧭 In short

- The browser can't put a PDF inside a page by itself, so **PDF.js** reads the file and **paints each page onto a `<canvas>`**.
- **Zoom is a percentage of "fit"**: 100% always means the whole page fits the grey area, on any screen.
- Icons are drawn by **Konva** on a see-through layer over the page, at **percent × page size**, so zoom never moves them off their spot.
- **Download PDF** is the one place icons go *into* a PDF: the server draws them onto a copy with **pdf-lib** (§7). The stored file never changes.

---

## 1 · How does a PDF get onto the screen?

You open the sample plan. Four things happen:

```mermaid
flowchart LR
    A["1 · download<br/>/api/plans/3/pdf"] --> B["2 · PDF.js reads it<br/>(in a worker)"]
    B --> C["3 · get page 1<br/>and its size"]
    C --> D["4 · paint it<br/>on a canvas"]
```

A **canvas** is a blank rectangle of pixels that code can paint on. PDF.js reads the lines and text of the page and paints them there. The code is `openPdf()` and `drawPage()` in `frontend/src/pdf/pdf.js`.

---

## 2 · What is the worker?

Reading a big PDF takes work. If the browser did it in the same place it runs the page, buttons would freeze until it finished.

So PDF.js does the reading in a **Web Worker**, a second thread running in the background. It's like a kitchen: the waiter (the page) keeps serving while the cook (the worker) prepares the dish. One line sets it up: `GlobalWorkerOptions.workerSrc = workerUrl`.

---

## 3 · Why does it stay sharp?

Your screen may pack 2 real pixels into each "CSS pixel" (most phones and many laptops do). If we painted 800 pixels for an 800px-wide page, it would look blurry there.

So **the canvas gets `devicePixelRatio` times more pixels** than its size on screen. For 800px wide on a 2× screen, that's 1600 pixels. Past about 16 million pixels it stops adding more, so a 400% zoom can't use up the browser's memory.

---

## 4 · What does "100%" mean?

**100% = the whole page fits the grey area.** `fitWidth()` in `frontend/src/pdf/view-maths.js` works it out:

- A wide page (landscape) is limited by the **width** of the grey area.
- A tall page (portrait) is limited by its **height**.

Resize the window and 100% stays "fits". Zoom 200% simply means twice that width. Only the picture changes. Icon positions are stored as percentages of the page, so zoom never changes them (the coordinate rule: an icon is its centre, in percent of the page).

---

## 5 · How do zoom and moving around work?

| You do | What happens |
|---|---|
| Click + or − | Next step: 25, 50, 75, 100, 125, 150, 200, 300, 400% |
| Ctrl + scroll | Smooth zoom, centred on **the spot under your pointer** |
| Hold Space + drag | Moves the page like pulling paper with your hand |
| Click ⤢ | Back to 100% (fit) |

**Keeping the spot under the pointer:** after zooming, the page is bigger, so the spot you were looking at has moved. `scrollToKeep()` works out how far, and the view scrolls by exactly that much.

<details><summary>More: zooming on a phone</summary>

A phone shows the whole page with no zoom buttons, too small to read the room names. **Tap the plan** and it opens full screen at 300%, scrolled so the spot you tapped is in the middle (`openFull()` in `EditorCanvas.vue`). One finger moves around; two fingers pinch. The browser's own pinch would zoom the whole screen, buttons and all, so the CSS turns it off (`touch-action: pan-x pan-y`) and `pinchZoom()` in `view-maths.js` zooms the page instead: fingers twice as far apart, twice the zoom. **Close** or Esc goes back to the whole page. Icons stay on their spots because they're stored in percent.
</details>

---

## 6 · How do icons land on the right spot?

Icons aren't painted into the PDF. **Konva** draws them on a second, see-through canvas laid exactly over the page, the same size as the page on screen (`IconLayer.vue`).

Each icon is stored as a percentage of the page, so drawing it is one multiplication:

```
pixelX = position_x / 100 × page width on screen      (toPixels() in view-maths.js)
```

Zoom to 200% and the page width doubles, so the pixel doubles too: **the icon stays on the same spot of the plan, and the stored number never changes.** A page saved rotated is measured the way it's shown, so "across" always means across your screen.

<details><summary>More: placing and moving go the other way</summary>

You click the plan at pixel 280 of an 800px-wide page. `toPercent()` divides: 280 ÷ 800 × 100 = **35%**, and that is what's stored. Dragging an icon does the same when you let go. The rulers along the page show these 0–100 numbers, so you can read a position straight off the plan. Zoomed in and scrolled, the page's edges leave the screen, so the rulers slide back to the edges of the plan area on a grey band (`rulerPin()` in `view-maths.js` works out how far).
</details>

<details><summary>More: why zooming doesn't flash white</summary>

Clearing a canvas turns it white. So `PdfPage.vue` paints the new size on a hidden canvas first, then copies it across in one go. It also waits 120ms after the last zoom step, so a fast Ctrl+scroll paints once, not twenty times.
</details>

---

## 7 · How does Download PDF put the icons in? (#24)

In the editor the icons only float above the page (§6). A download has to put them *in* the file, so the server makes a **new copy** each time:

```
stored PDF ──read──▶ pdf-lib adds the icons ──▶ "Sai Residency with icons.pdf"
   (never changed)        (export-pdf.js)            (sent, not stored)
```

**Two libraries, two jobs.** PDF.js *reads and paints* PDFs, but can't change one. **pdf-lib** *edits* PDFs: it adds drawing to a page. We use `@cantoo/pdf-lib`, a fork that is still maintained; the original stopped in 2021, and the fork works the same way.

**The coordinate rule, backwards.** An icon at 50%, 10% means "half way across, a tenth down, *as the page is shown*". A PDF draws in its own units (points, 1/72 inch), from the **bottom**-left, before any rotation. So for an A4 page lying flat (842 × 595 points):

```
across = 50 / 100 × 842 = 421        down = 10 / 100 × 595 = 59.5
PDF x  = 421                         PDF y = 595 − 59.5 = 535.5   (y counts up from the bottom)
```

A page saved turned (`/Rotate 90`) swaps which way is "across"; `toPageSpace()` has one line for each of the four turns, and the icon is turned back by the same amount so it stands upright. The tests check all four by reading the PDF back with PDF.js.

**The same pictures as the editor.** Each icon is the editor's symbol from `icons.svg`, drawn as vector shapes (sharp at any zoom), about 3% of the page's longer side, which is roughly what a laptop screen shows.

<details><summary>More: why only saved icons, and the question before downloading</summary>

The server only knows what was saved. With unsaved changes, the editor asks: **Save and download**, or **Download the saved plan**. Suggestions waiting for Accept are never in it, as they're never saved.
</details>

<details><summary>More: the same idea in Python</summary>

In Python, PyMuPDF does the job of pdf-lib: open the PDF, then draw on a page. For a page that isn't turned:

```python
import fitz  # PyMuPDF

doc = fitz.open(stream=pdf_bytes, filetype="pdf")
page = doc[0]
w, h = page.rect.width, page.rect.height              # the page's size, in points
x, y = 50 / 100 * w, 10 / 100 * h                     # PyMuPDF measures from the top-left
side = max(w, h) * 0.03
page.draw_rect(fitz.Rect(x - side / 2, y - side / 2, x + side / 2, y + side / 2),
               color=None, fill=(0.70, 0.15, 0.12))  # the red safety square
copy = doc.tobytes()                                  # a new file; pdf_bytes is untouched
```

PyMuPDF measures from the top-left, so the y flip happens inside the library; pdf-lib leaves it to us. A turned page needs PyMuPDF's own rotation helpers (its docs, "Page.rotation").
</details>

---

## 📖 Words

| Word | Means |
|---|---|
| PDF.js | Mozilla's library that reads and paints PDFs (the one Firefox uses) |
| Canvas | A rectangle of pixels code can paint on |
| Web Worker | A background thread, so heavy work doesn't freeze the page |
| devicePixelRatio | Real screen pixels per CSS pixel (1 on most monitors, 2 or 3 on phones) |
| Fit | The size at which the whole page fits the grey area: zoom 100% |
| Konva | A library for drawing shapes and pictures on a canvas; it draws the icons |
| pdf-lib | A library that edits PDFs; it draws the icons into the downloaded copy |
| Point | A PDF's unit of length, 1/72 inch; A4 is 595 × 842 points |

## ✅ Check yourself

1. You make the window narrower. Does the zoom number change? Does the page get smaller?
2. Why does PDF.js read the file in a worker?
3. An icon is stored at `position_x: 50`. You zoom to 200%. What number is stored now?
4. An icon is at 0%, 0% on an unturned A4 page lying flat (842 × 595). Where does pdf-lib draw it, in PDF points?

<details><summary>Answers</summary>

1. The number stays the same (it's a percentage of "fit"). The page gets smaller, because "fit" is now smaller.
2. So the editor doesn't freeze while a big PDF is read.
3. Still 50. Only the pixel it's drawn at changes (twice as far from the left edge).
4. At x 0, y 595: the top-left as shown is the top of the page, and PDF y counts up from the bottom.
</details>

## 🧪 Try it (optional, 2 minutes)

Open http://localhost:5173/plans/3/edit. Zoom to 300%, hold Space and drag around. Then open the browser's developer tools (F12) → Elements, find the `<canvas>` and compare its `width` attribute with its width on screen.

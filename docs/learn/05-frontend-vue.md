# 05 · The frontend (Vue)

> ⏱ About 5 minutes · Code: `frontend/src/components/`, `frontend/src/views/EditorView.vue`

## 🧭 In short

- A Vue screen is built from **components**: small reusable pieces, each in its own `.vue` file.
- A component gets information through **props** and lets the screen fill its gaps with **slots**.
- Every screen sits inside one frame, **`AppShell`**, so every screen looks and behaves the same.

---

## 1 · What is a component?

Look at the Plans screen. The top bar (the logo, "/ Plans") is not written in `PlansView.vue`. It comes from **`AppShell.vue`**, and the editor will use the same one.

A component is like a **form with blanks**: the frame is printed once, and each screen fills in the blanks.

```mermaid
flowchart LR
    A["PlansView.vue<br/>(the screen)"] --> B["AppShell.vue<br/>(the frame)"]
    B --> C["top bar"]
    B --> D["body: your panels"]
```

---

## 2 · What are props?

**Props are the values a screen hands to a component**, like arguments to a function:

```vue
<AppShell title="Plans" />
```

Inside `AppShell.vue`, `defineProps()` lists what it accepts: `title`, `crumbs` (the links before the title) and `layout` (`single` for the dashboard, `three` for the editor).

---

## 3 · What are slots?

Props carry values. **Slots carry whole chunks of page.** `AppShell` leaves gaps, and the screen fills them:

| Slot | What goes there | Example |
|---|---|---|
| default | The panels | The "Saved plans" panel |
| `#status` | After the title | "Unsaved changes" |
| `#actions` | Right end of the top bar | The Save plan button |

```vue
<AppShell title="Sai Residency" layout="three">
  <template #actions><button class="btn btn-primary">Save plan</button></template>
  …the three panels…
</AppShell>
```

---

## 4 · Which small components exist?

| Component | Job |
|---|---|
| `AppShell.vue` | The frame: top bar + body |
| `AppIcon.vue` | One icon from the shared icon file: `<AppIcon name="undo" />` |
| `SaveStatus.vue` | "Unsaved changes", "Saving…", "✓ Saved at 14:32", "Not saved" |
| `AppDialog.vue` | A pop-up box with a title, a sentence and buttons |

They use the styles copied unchanged from the design prototype (`frontend/src/styles/`), so the app looks exactly like the design.

---

## 5 · How does a dialog open and close?

The screen keeps one true/false value, and **`v-model:open` links it to the dialog**:

```vue
<AppDialog v-model:open="deleting" title="Delete plan?">…</AppDialog>
```

- The screen sets `deleting = true` → the dialog opens.
- You press Esc or ✕ → the dialog sets it back to `false`.

That two-way link is what **`v-model`** means. Inside the dialog, `defineModel('open')` is the other end of it.

---

## 6 · How do the editor's panels agree on the page?

Click **Page 2** in the left list, and the page bar under the plan also says "Page 2 of 2". The two are different components, so how do they agree?

**The number lives one level up, in `EditorView.vue`**, and both get a link to it:

```mermaid
flowchart TB
    V["EditorView<br/>page = 2"] -- v-model:page --> L["EditorPalette<br/>(page list)"]
    V -- v-model:page --> C["EditorCanvas<br/>(page bar)"]
```

Either one can change it, and both see the change. Keeping shared data in the parent like this is called **lifting state up**. The editor lives at `/plans/3/edit` (3 is the plan's id), and `router/index.js` hands that 3 to `EditorView` as a prop. On page 2 the address reads `/plans/3/edit?page=2`, so a refresh opens page 2 again. Turning the page calls `router.replace()`, not `push()`: it changes the address without adding a step to the Back button.

<details><summary>More: how Undo works</summary>

The icons live in `EditorView` too, in `editor/icon-history.js`. Every change (place, move, delete) makes a **new list** instead of editing the old one, and the old list goes on a pile. Undo takes the last list off the pile; Redo puts it back. Nothing is saved to the server until Save (Step 4).
</details>

---

## 📖 Words

| Word | Means |
|---|---|
| Component | A reusable piece of screen, in its own `.vue` file |
| Prop | A value handed to a component (`title="Plans"`) |
| Slot | A gap in a component that the screen fills with its own content |
| `v-model` | A two-way link: either side can change the value |
| View | A component that is a whole screen (`views/PlansView.vue`) |
| Lifting state up | Keeping shared data in the parent, so its children agree |

## ✅ Check yourself

1. The editor needs a Save button in the top bar. Does it go in a prop or a slot? Which one?
2. Why is the top bar written once in `AppShell.vue` instead of in every screen?
3. You click Page 2 in the page list. Why does the page bar change too?

<details><summary>Answers</summary>

1. A slot, `#actions`. A button is a chunk of page, not a single value.
2. So every screen gets the same top bar, and a fix in one place fixes every screen.
3. Both are linked to one `page` value kept in `EditorView`, so a change from either side shows in both.
</details>

## 🧪 Try it (optional, 2 minutes)

With `npm run dev --prefix frontend` running, open `frontend/src/views/PlansView.vue` and change `title="Plans"` to `title="My plans"`. The browser updates as you save. Change it back afterwards.

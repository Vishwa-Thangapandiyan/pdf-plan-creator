# 05 · The frontend (Vue)

> ⏱ About 5 minutes · Code: `frontend/src/components/`, `frontend/src/views/PlansView.vue`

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

## 📖 Words

| Word | Means |
|---|---|
| Component | A reusable piece of screen, in its own `.vue` file |
| Prop | A value handed to a component (`title="Plans"`) |
| Slot | A gap in a component that the screen fills with its own content |
| `v-model` | A two-way link: either side can change the value |
| View | A component that is a whole screen (`views/PlansView.vue`) |

## ✅ Check yourself

1. The editor needs a Save button in the top bar. Does it go in a prop or a slot? Which one?
2. Why is the top bar written once in `AppShell.vue` instead of in every screen?
3. You press Esc in a dialog. What happens to the screen's `open` value?

<details><summary>Answers</summary>

1. A slot, `#actions`. A button is a chunk of page, not a single value.
2. So every screen gets the same top bar, and a fix in one place fixes every screen.
3. It becomes `false`, because `v-model:open` links it to the dialog.
</details>

## 🧪 Try it (optional, 2 minutes)

With `npm run dev --prefix frontend` running, open `frontend/src/views/PlansView.vue` and change `title="Plans"` to `title="My plans"`. The browser updates as you save. Change it back afterwards.

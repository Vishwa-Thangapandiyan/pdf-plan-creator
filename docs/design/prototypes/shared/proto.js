// Prototype helper shared by every screen. Not app code.
// URL switches let one file show each state: ?state=empty|loading|error|saved|dragging, ?dialog=<id>, ?mode=view
const q = new URLSearchParams(location.search);
export const state = q.get('state');
export const mode = q.get('mode');
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

document.documentElement.dataset.state = state || 'ready';
if (mode) document.documentElement.dataset.mode = mode;

// show the block for the current state: <section data-when="empty"> … only one is visible
$$('[data-when]').forEach(el => { el.hidden = !el.dataset.when.split(' ').includes(state || 'ready'); });

// dialogs: ?dialog=create opens <dialog id="dlg-create">; [data-open] / [data-close] buttons work too
const openDialog = id => { const d = document.getElementById('dlg-' + id); if (d && !d.open) d.showModal(); };
if (q.get('dialog')) openDialog(q.get('dialog'));
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); openDialog(o.dataset.open); }
  const c = e.target.closest('[data-close]'); if (c) c.closest('dialog')?.close();
});

// tabs: role=tablist with aria-controls
$$('[role="tablist"]').forEach(list => {
  const tabs = $$('[role="tab"]', list);
  tabs.forEach(t => t.addEventListener('click', () => tabs.forEach(o => {
    const on = o === t; o.setAttribute('aria-selected', on); document.getElementById(o.getAttribute('aria-controls')).hidden = !on;
  })));
});

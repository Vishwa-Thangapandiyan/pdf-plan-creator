# 03 · The database (Postgres)

> ⏱ About 5 minutes · Code: `backend/migrations/`, `backend/src/plan-store.js`

## 🧭 In short

- The database is like **two spreadsheets**: one row per plan, one row per icon.
- The spreadsheets are built by **numbered setup files** called migrations. Each one runs once, in order.
- Saving is **all or nothing** (a transaction). A save that fails halfway changes nothing.

---

## 1 · What does a saved plan look like?

You upload "Sai Residency" and put a sofa on page 1. Postgres keeps two rows:

**`plans`**

| id | name | pdf_file_path | page_count |
|---|---|---|---|
| 7 | Sai Residency | `3f2a…1f37.pdf` | 2 |

**`plan_icons`**

| id | plan_id | page_number | icon_type | position_x | position_y |
|---|---|---|---|---|---|
| 31 | **7** | 1 | sofa | 35.1234 | 45 |

`plan_id = 7` is how the sofa knows which plan it belongs to. The PDF itself sits in a folder. The table only remembers its file name (`docs/learn/04-file-uploads.md`).

---

## 2 · How are the two tables linked?

```mermaid
erDiagram
    plans ||--o{ plan_icons : "has 0 or more"
```

- **`id`**: each row's own number. Postgres picks it (1, 2, 3…), so no two plans share one.
- **`plan_id`**: must be the `id` of a plan that exists. Postgres refuses an icon for plan 999 if there's no plan 999.
- **Delete plan 7, and its icons go too.** The line `ON DELETE CASCADE` does that, so no icon is left pointing at nothing.

<details><summary>More: the third table, <code>icon_types</code> (#29)</summary>

| key | label | short | builtin |
|---|---|---|---|
| sofa | Sofa | | true |
| piano | Piano | PNO | false |

The 22 icon types are rows marked `builtin`. Your own ("Piano") are added when the agent or the find box makes one. Each icon's `icon_type` must be a `key` in this table: a **foreign key**, the same kind of link as `plan_id`, but the other way round on deleting. `ON DELETE RESTRICT` means Postgres refuses to remove an icon type while any icon uses it, so no icon is ever left with a type that's gone.

It came in `004_icon_types_table.sql`, which also took out the old list of 22 (a `CHECK`). A `CHECK` can only hold a fixed list written in the migration; a table can grow while the app runs.

</details>

---

## 3 · Who stops bad data?

There are two guards, like a check-in desk and then airport security:

1. **The API checks first** and explains: "Icon 2 is off the page…" (`backend/src/plan-input.js`).
2. **The database checks again**, in case the API has a bug. It refuses the row outright (the `CHECK` rules in `backend/migrations/001_plans_and_icons.sql`).

<details><summary>More: the four rules the database checks on a plan</summary>

- `position_x` and `position_y` are 0–100, so nothing is stored off the page.
- `icon_type` is a key in `icon_types` (a list of six at first; `003` widened it to 22; `004` made it a table, so your own icon types count too).
- `page_number` is 1 or more.
- The name isn't blank and is at most 120 characters.

`backend/test/migrations.test.js` tries each bad value and expects the refusal.
</details>

---

## 4 · What is a migration?

A migration is one entry in a **logbook of changes** to the tables:

- `001_plans_and_icons.sql` builds the two tables.
- `002_plan_page_count.sql` adds the `page_count` column.

`npm run migrate --prefix backend` runs every file that isn't in the logbook yet, in number order. The logbook itself is a table called `schema_migrations`. Run the command twice and the second run says "The database is already up to date."

**The one rule:** never edit a file that has already run. Your database ran 001 days ago, so editing 001 now changes nothing there. Every change goes in a new file (003, 004…).

---

## 5 · What is a transaction?

Think of sending ₹500 to a friend. The money leaves your account and arrives in theirs. If the second half fails, the first half must be undone, or the money vanishes.

Saving a plan has the same shape:

```mermaid
flowchart LR
    A[BEGIN] --> B[Delete the plan's old icons]
    B --> C[Insert the new icons]
    C --> D{Did it work?}
    D -- yes --> E[COMMIT: keep it all]
    D -- no --> F[ROLLBACK: the old icons come back]
```

This is also why **saving twice never makes duplicates**: every save clears the old icons before adding the ones you sent. The code is `save()` in `backend/src/plan-store.js`.

---

## 6 · Why write SQL by hand?

There are only two tables, so there's little SQL, and you can see exactly what runs. Tools that write SQL for you are called ORMs (Prisma, Sequelize). We don't need one here.

Values travel separately from the SQL, as `$1`, `$2`. A plan named `'); DROP TABLE plans; --` is stored as an odd name and never run as code. (That attack is called **SQL injection**.)

<details><summary>More: two small details</summary>

- **Positions are `NUMERIC(7,4)`**: exact numbers with 4 decimals, so 35.1234 comes back as 35.1234 and not 35.1233999. `backend/src/db.js` turns them into JavaScript numbers.
- **Tests use a separate database**, `plancreator_test`, wiped before each test file. The wipe refuses any database whose name doesn't end in `_test`, so your real plans are safe.
</details>

---

## 📖 Words

| Word | Means |
|---|---|
| Table / row / column | A spreadsheet tab / one record / one heading |
| Primary key | The column that names each row (`id`) |
| Foreign key | A column that must match another table's id (`plan_id`) |
| Migration | One numbered, never-edited file that changes the tables |
| Transaction | Steps that all happen, or none do |

## ✅ Check yourself

1. You delete plan 7, which has 11 icons. What happens to the icons?
2. You want plans to also store a thumbnail. Do you edit `001_plans_and_icons.sql`?
3. You click Save twice with the same 3 icons. How many icon rows does plan 7 have?

<details><summary>Answers</summary>

1. They're deleted too, because of `ON DELETE CASCADE`.
2. No. 001 has already run, so editing it does nothing there. Write `003_plan_thumbnail.sql` with `ALTER TABLE plans ADD COLUMN thumbnail_path text`.
3. Three. Each save deletes the old icons and inserts the new ones, inside one transaction.
</details>

## 🧪 Try it (optional, 2 minutes)

```bash
podman exec -it plancreator-db psql -U plancreator
```

Type `\dt` to list the tables and `\d plan_icons` to see one. To watch a guard refuse a blank name, run `INSERT INTO plans (name, pdf_file_path) VALUES ('   ', 'x.pdf');`. Type `\q` to leave.

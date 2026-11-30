# 03 · The database: Postgres, tables and migrations

## Start with one saved plan
You upload "Sai Residency" and put a sofa on page 1, a little left of centre. Postgres ends up holding two rows:

```
plans
 id | name          | pdf_file_path                             | page_count | created_at       | updated_at
----+---------------+-------------------------------------------+------------+------------------+-----------------
  7 | Sai Residency | 3f2a8c1e-5b7d-4e0f-9a61-0c2d4e8b1f37.pdf  |          2 | 2026-11-30 09:10 | 2026-11-30 09:12

plan_icons
 id | plan_id | page_number | icon_type | position_x | position_y | created_at | updated_at
----+---------+-------------+-----------+------------+------------+------------+-----------
 31 |       7 |           1 | sofa      |    35.1234 |    45.0000 | ...        | ...
```

The PDF itself is a file in `backend/uploads/`, saved under a random name (`docs/learn/04-file-uploads.md`). The table stores only that name. A database is good at small facts you look things up by; files are better for large blobs.

## Tables, rows, keys
- A **table** is a list of rows that all have the same columns, like a spreadsheet tab with fixed headings and a type for each column.
- **Primary key** (`id`): the number that names one row. `GENERATED ALWAYS AS IDENTITY` means Postgres picks it (1, 2, 3...), so two uploads can never get the same id.
- **Foreign key** (`plan_id integer REFERENCES plans (id)`): this column must hold the id of a plan that exists. Postgres refuses an icon for plan 999 if there is no plan 999.
- **`ON DELETE CASCADE`**: deleting plan 7 deletes its icons too, so no orphan icons are left pointing at nothing.
- **Index** (`plan_icons_plan_id_idx`): a sorted lookup on `plan_id`, so "all icons of plan 7" doesn't read every icon of every plan.

```mermaid
erDiagram
    plans ||--o{ plan_icons : "has 0 or more"
    plans {
        integer id PK
        text name "1 to 120 characters, not unique"
        text pdf_file_path
        integer page_count "1 or more (002)"
        timestamptz created_at
        timestamptz updated_at
    }
    plan_icons {
        integer id PK
        integer plan_id FK "deleted with its plan"
        integer page_number "1 or more"
        text icon_type "one of the six"
        numeric position_x "0 to 100, 4 decimals"
        numeric position_y "0 to 100, 4 decimals"
        timestamptz created_at
        timestamptz updated_at
    }
```

## The table guards its own data
Each `CHECK` in `backend/migrations/001_plans_and_icons.sql` is a rule Postgres enforces on every insert and update, whatever code sent it:
- `position_x BETWEEN 0 AND 100`: an icon can't be stored off the page.
- `icon_type IN ('kitchen_stove', ...)`: only the six icon types.
- `page_number >= 1`: pages count from 1.
- `char_length(btrim(name)) BETWEEN 1 AND 120`: no blank names ("   " counts as blank).

The API checks the same things first (`backend/src/plan-input.js`), to give a friendly message such as "Icon 2 is off the page…". The database checks are the last line of defence: if a bug in the API slips past, the bad row is refused, not saved. `backend/test/migrations.test.js` tries each bad value and expects the refusal.

## Why NUMERIC(7,4) for positions
A position is a percentage of the page (the coordinate rule in `AGENTS.md`), like 35.1234. `NUMERIC(7,4)` means up to 7 digits, 4 of them after the point, stored exactly. A `real` (floating point) column could read back 35.1233999. One gotcha: node-postgres hands NUMERIC back as the string `"35.1234"`, because some NUMERIC values are too precise for a JavaScript number. Ours never are, so `backend/src/db.js` tells it to turn them into numbers (`pg.types.setTypeParser`).

## Migrations: the history of the tables
A **migration** is a numbered SQL file that changes the tables one step. `001_plans_and_icons.sql` creates them. `002_plan_page_count.sql` adds one column, `ALTER TABLE plans ADD COLUMN page_count integer`, so the API can refuse an icon on page 5 of a 2-page plan. That's how a table changes after it already holds data: a new file, never an edit to 001. Plans created before 002 ran have `page_count` NULL ("not counted"), and the API accepts any page for them. `npm run migrate --prefix backend` runs `backend/scripts/migrate.js`, which calls `migrate()` in `backend/src/migrate.js`:

1. Make sure the table `schema_migrations` exists. It lists the files that have already run.
2. Read `backend/migrations/`, sorted by name.
3. For each file not in the list: run it inside a **transaction**, add its name to the list, commit.

Run it twice and the second run says "The database is already up to date." Every computer (yours, the test database, a reviewer's fresh clone) gets the same tables by running the same files in the same order. That's why a file that has run is never edited: the change goes in a new file.

```mermaid
sequenceDiagram
    participant M as migrate()
    participant P as Postgres
    M->>P: CREATE TABLE IF NOT EXISTS schema_migrations
    M->>P: SELECT name FROM schema_migrations
    P-->>M: [] (nothing has run yet)
    M->>P: BEGIN
    M->>P: (the whole of 001_plans_and_icons.sql)
    M->>P: INSERT INTO schema_migrations ('001_plans_and_icons.sql')
    M->>P: COMMIT
```

## Transactions: all or nothing
`BEGIN` ... `COMMIT` groups statements so they all take effect together, or, after `ROLLBACK`, none of them do. If the second `CREATE TABLE` in a migration had a typo, the first table is undone too, and the file isn't marked as run. You fix the file and run it again from a clean state, instead of finding half a migration in the database. A transaction needs every statement on the same connection, so `migrate()` borrows one connection with `pool.connect()` and gives it back with `client.release()`. Saving a plan uses the same idea: `plans.save()` in `backend/src/plan-store.js` runs `BEGIN`, `UPDATE plans` (name and `updated_at`), `DELETE FROM plan_icons` for that plan, one `INSERT` for all the new icons, then `COMMIT`. If the insert fails, `ROLLBACK` brings the old icons back, so a failed save never leaves a plan with no icons. The test "is all or nothing" in `backend/test/plans-routes.test.js` proves it.

## SQL, not an ORM
An **ORM** (Prisma, Sequelize) lets you write `Plan.create({...})` in JavaScript and generates the SQL for you. We write the SQL ourselves (`db.query('INSERT INTO plans ... VALUES ($1, $2)', [name, path])`). There are only two tables, so it's a small amount of SQL, and you see exactly what runs. `$1, $2` are **parameters**: the values travel separately from the SQL text, so a plan named `'); DROP TABLE plans; --` is stored as a strange name instead of being run as code (this attack is called SQL injection).

## The test database
The tests use `plancreator_test`, never `plancreator`. `freshTestDatabase()` in `backend/test/helpers/test-db.js` wipes it and runs the migrations before each test file, so every run starts from empty tables. It refuses any database whose name doesn't end in `_test`, so a wrong setting can't wipe your real plans.

## Plain-words glossary
- **Row / column:** one record / one named field of every record.
- **Primary key:** the column that names a row uniquely (`id`).
- **Foreign key:** a column that must match a primary key in another table (`plan_id`).
- **Constraint:** a rule the database enforces (`CHECK`, `NOT NULL`, foreign keys).
- **Migration:** one numbered, never-edited SQL file that changes the tables.
- **Transaction:** statements that succeed together or are undone together.
- **Parameter:** a value sent next to the SQL (`$1`), never pasted into it.

## Check yourself
1. Plan 7 has 11 icons and you delete the plan. What happens to the icons, and which line of SQL makes it happen?
2. You need a new column `thumbnail_path` on `plans`. Do you edit `001_plans_and_icons.sql`? Why or why not?
3. The API has a bug and sends `position_x = 140`. What happens?

<details><summary>Answers</summary>

1. They're deleted with it, because of `REFERENCES plans (id) ON DELETE CASCADE` on `plan_icons.plan_id`.
2. No. 001 has already run on your database (and anyone else's), so editing it changes nothing there and the copies drift apart. Write `003_plan_thumbnail.sql` with `ALTER TABLE plans ADD COLUMN thumbnail_path text`, and `npm run migrate` applies only that, the same way 002 added `page_count`.
3. Postgres refuses the row with an error naming `plan_icons_position_x_check`, so nothing off the page is stored.
</details>

## Try it
Look inside your database:
```bash
podman exec -it plancreator-db psql -U plancreator
```
Then type `\dt` (list tables), `\d plan_icons` (its columns and checks), and try `INSERT INTO plans (name, pdf_file_path) VALUES ('   ', 'x.pdf');` to watch the name check refuse it. `\q` quits.

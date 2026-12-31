# Du Jing Ban 讀經班

A web app for the volunteers and parents of a Sunday sutra recitation class (grades 1–6).

```bash
npm install
npm run dev        # local development
npm test           # selectors, parent privacy scope, database access rules
npm run build      # type-check and build to dist/
```

## Roles

In the demo, switch roles from the sidebar on desktop or the header on a phone. With sign-in, the personal code decides:
teachers can swap between the MC and Fu MC views because the roster changes every week.

| Role | Sees |
| --- | --- |
| Ketua (Head) | Everything, including Evaluasi, Prospek, Kas, Akses (codes), the badge catalogue and the ticket recap |
| MC | This Sunday's MC tasks, family contact list, attendance and recap, agenda, students |
| Fu MC | Attendance and recap first, Fu MC tasks, agenda, students |
| Orang Tua (Parent) | Only their own children's progress. Sample codes: `MELATI`, `KENANGA`, `TERATAI` |

## Structure

- `src/types.ts`: data model
- `src/services/data.ts`: the only place that writes data; every write names a permission
- `src/services/scope.ts`: read selectors, including `getParentChildView(db, parentId)`
- `src/services/permissions.ts`: what each role may do
- `src/services/seed.ts`: made-up sample data and the 2026 agenda
- `src/index.css`: design tokens and overlay motion
- `.claude/skills`: Emil Kowalski's design engineering skills

## Shared data with Supabase

Without settings the app is a **demo**: sample data in one browser, a role switcher, no protection. With these two
settings at build time it becomes the real app, with sign-in and one shared database:

```bash
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   # public by design; never use a secret key here
```

Setting up a new project:

1. Run the files in `supabase/migrations` in order.
2. In Authentication, turn on **anonymous sign-ins**. Personal codes sign people in, so no email or SMS is needed.
3. In the SQL editor, run `select private.create_first_head('Name');` once. It returns the first Ketua's code.
4. The Ketua signs in, opens **Akses**, adds teachers and sends each person their own code.

How it works:

- `supabase/migrations`: tables, row-level security and the functions the app calls. The server decides who sees what.
- `src/services/sync.ts`: turns a change in the app into row changes, and a server snapshot into the app's data
- `src/services/remote.ts`: the only file that talks to Supabase
- Parents cannot read any table. `load_snapshot()` returns their own children only, without contact details.
- A change is sent about half a second after it is made. Other teachers' devices pick it up within about ten seconds,
  parents' within about a minute or when they reopen the page.
- Without a connection, changes wait in the open page and are sent once it is back. Closing the page first loses them.
- Open apps send a heartbeat every 40 seconds. Teachers see when each teacher was last here, the Ketua also each family.
- Everyone reads Pengumuman; only the Ketua writes there. Parents may edit and delete their own messages.
- Run a new migration before deploying the app version that needs it.
- A new code for someone signs them out on every device.
- `supabase/access.test.ts` runs the real migrations in an in-process Postgres and checks every role.

Free Supabase projects pause after about a week with little use, and can be resumed from the dashboard.

Never commit real student, parent or phone data to this repository.

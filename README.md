# Du Jing Ban 讀經班

A web app for the volunteers and parents of a Sunday sutra recitation class (grades 1–6).

```bash
npm install
npm run dev        # local development
npm test           # selectors, parent privacy scope, dates
npm run build      # type-check and build to dist/
```

## Roles

Switch roles from the sidebar on desktop or the header on a phone.

| Role | Sees |
| --- | --- |
| Ketua (Head) | Everything, including Evaluasi, Prospek, Kas and the badge catalogue |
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

## Before real use

Data lives in `localStorage`, so each device has its own copy and **nothing is actually protected**: anyone with the
page can switch roles. Do not enter real children's or parents' details until there is a server with sign-in and
row-level security. The permission names and scoped selectors are written to become those policies.

Never commit real student, parent or phone data to this repository.

# Release checklist

Copy this list into the release PR. Tick each item.

- [ ] `npm run lint`, `npm test`, `npm run test:ui`, `npm run build` all pass locally or in CI.
- [ ] `npm audit --omit=dev --audit-level=high` shows no high or critical items.
- [ ] `.env` and any real data are not in the commit (`git status` checked).
- [ ] Menu and hours checked in the dashboard on a phone.
- [ ] `/api/health` returns `{"ok":true}` on the live API.
- [ ] A dish page opens from the menu, and the 404 page works for an unknown address.
- [ ] Contact form sends an email to the owner (check the inbox, not just the log).
- [ ] A backup was taken (`npm run backup`) before any schema change.
- [ ] Rollback plan known: redeploy the previous commit, and restore the backup if data changed (see `docs/RUNBOOK.md`).
- [ ] If the domain changed: `SITE_URL=https://... npm run sitemap`, and update `FRONTEND_URL` and `VITE_API_URL`.

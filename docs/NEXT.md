# Next steps

Status as of 2026-11-23. Everything below is either blocked on the owner or a new feature. Nothing here is started.

## Blocked (cannot finish without you)
| Item | Needs |
|---|---|
| Lighthouse score | A deployed URL, or you running Chrome DevTools against `npm run preview` |
| Sitemap and canonical URLs | A domain. Then `SITE_URL=https://... npm run sitemap` and add the Sitemap line to `public/robots.txt` |
| Real dish and hero photos | Owner uploads, from a licence-free source that matches each dish |
| Deployment | Render and Netlify accounts, `ADMIN_PASSWORD_HASH`, SMTP settings, the owner's real email |
| Git commit | Your go-ahead |

## Suggested new features (ranked by value for a dine-in restaurant)
1. **Veg / non-veg and spice badges** on each dish. Indian menus are scanned for these first. Two new fields, a filter on the menu page, and an icon on each card.
2. **Today's special** banner on the home page. One dashboard toggle or one dish flag; no new page.
3. **Print or save the menu** as a PDF. The print styles already exist. Add a button that calls `window.print()` on the menu page.
4. **WhatsApp enquiry button** on the contact page, using an owner number from env. Opens a pre-filled chat; no backend. Needs the number.
5. **"Leave a review" link** pointing at the restaurant's Google review page. No API key needed; just a URL in settings.
6. **Opening-status badge** ("Open now" / "Opens at 10 AM") computed from the hours. Needs the hours in a structured form, so it is a small schema change.
7. **Automatic sold-out reset** at opening time each day, so staff don't have to clear it by hand.
8. **Scheduled database backup** on Render (cron job calling `npm run backup`, copy to off-site storage).

## Recommended order
1. Veg/spice badges (1) and today's special (2): visible to every visitor, small change.
2. Print menu (3) and review link (5): cheap and useful.
3. Opening-status badge (6): needs a decision on the hours format first.
4. WhatsApp (4): once the owner gives a number.
5. Backup cron (8) and auto reset (7): when the site is live.

## Decisions needed from you
- Do you want veg and spice fields on every dish? If yes, I'll add them to the form, the data, and the menu filter.
- Which features from the list above should I build, and in what order?
- Should I commit the work to git now?

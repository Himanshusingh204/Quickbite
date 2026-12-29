# Handoff (2026-12-26)

See `ARCHITECTURE.md` and the other documents in this folder.

## 2026-12-29
Ordering flow, cart, dark theme, phone `https`, download and how-to-order pages: see `CHANGELOG.md`. The "Verified" notes below are older.

## Built
- **Design**: indigo, mustard, brick and leaf palette; Rozha One + Plus Jakarta Sans; `react-icons`; full-width home page (photo hero, ticker, cuisine explorer, "day in our kitchen" panels, dish rail, photo bands).
- **Motion**: CSS entrance animations and hover effects. Public pages added: cuisine pages (`/cuisine/<id>`), `/how-to-order`, refunds, food-safety, disclaimer, complaints, site-map (`src/pages/More.jsx`).
- **Find us** (`src/components/FindUs.jsx`): map, directions and Google review search on home, about, contact and dish pages. Set the review link in Site settings to show "Write a review". Real Google stars and review text are not pulled in: that needs a Google Places API key and your business listing.
- **Pages**: home, menu (filters), dish, table ordering, gallery, about, contact, print menu, FAQ, allergens, group dining, privacy, cookies, terms, cancellations, accessibility, credits, 404.
- **Table ordering**: QR per table, live order status, bill and kitchen ticket, pay at counter.
- **Reviews**: only from paid table orders, one each; owner can hide them. The home section appears after the first written review.
- **Other**: add-to-calendar after a table request, WhatsApp question button on dish pages (needs a number in settings), sitemap served live from the menu.
- **Dashboard**: overview, orders (with counter orders and new-order sound), tables and QR, table requests, messages, dishes, back office, settings (including restaurant name), team, activity, account, how to use. Roles: owner, manager, staff.
- **Logo**: `public/icon.svg` (PNG sizes beside it). User guide: `docs/USER_GUIDE.md`, made from `src/admin/guide.js`.

## Verified
The test suites last passed earlier on 2026-12-26: `npm test` 23, `npm run test:ui` 8, `npm run test:flows`. The pages, contact layout, dashboard and limits changed after that, and they have not been run locally since. Check the CI result on GitHub.

## Latest changes
- Contact page: one panel for booking or message, tappable contact rows, map and quick answers.
- Dashboard: shortcuts, kitchen counts and a "needs attention" list; icons and counts in the menu; phone menu button.
- Frosted-glass navbar; pages load on demand; small photo copies.
- Menu reads have their own rate limit.

## Owner to do
- Real phone (`VITE_PHONE_TEL`), SMTP, domain (`SITE_URL`), hosting.
- **Check every dish's ingredients and allergens.** They are typical-recipe wording, not your kitchen's recipes.
- Check veg and spice values. Replace web photos with your own when you can.

## Not done
- Refunds from the dashboard (do them in Razorpay). Razorpay not tried with real or test keys.
- `flutter_app/` (new customer app): analyze and 10 tests pass; not yet run on a phone; sending a booking from it is untested.
- `flutter/` in this folder is not part of the project (ignored by git and lint). Move it out.

## Brand
Name: **Jhatpat Bites** (burger with speed lines). Logo files are in `public/brand/` (mark, sub-mark, wordmark light and dark, 1024px app icon). On 2026-12-26 the .com and .in registries showed jhatpatbites as unregistered; no trademark search was done.

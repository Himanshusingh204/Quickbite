# Before you publish

## Must do
- [ ] Set `NODE_ENV=production` and serve over HTTPS.
- [ ] Set `SITE_URL` to your real web address. Until then QR codes point to `localhost` and will not open on a phone.
- [ ] Set `FRONTEND_URL` to the same address.
- [ ] Set a new owner password (`npm run reset-password`) and turn on two-step login in My account.
- [ ] Put `DATABASE_PATH` on a disk that survives redeploys, and check that a backup can be restored.
- [ ] In Site settings, enter your own name, address, hours, logo, photos, GSTIN, FSSAI and UPI ID.
- [ ] Never commit `.env` or anything in `data/`. Both are git-ignored; keep it that way.

## Change in the code for another shop
The name, area and city in page titles, headings and footer follow Site settings. These still describe the sample shop:
- [ ] `index.html`: state (Rajasthan), map position and cuisine in the search-engine data.
- [ ] `public/photos`, `public/brand`: sample photographs and logo (credits in `src/data/credits.json`).
- [ ] `db.json`: the sample menu, loaded only into an empty database.
- [ ] `src/pages/About.jsx`, `Home.jsx`: the story text about your food.
- [ ] `src/pages/Download.jsx`, `flutter_app/`, `src-tauri/`: app names and download links.
- [ ] `README.md`: repository links.

## Check before pushing to GitHub
- [ ] `npm run lint`, `npm test`, `npm run test:ui`, `npm run build`
- [ ] `git status`: no database, log, `.env` or customer data listed.

## Optional
- [ ] SMTP settings, to receive requests by email.
- [ ] Razorpay keys, for online payment.

## Download page
- [ ] `public/screens/desktop.jpg` and `phone.jpg` show the sample shop. Replace them with yours.
- [ ] Install app works only over trusted HTTPS (or `localhost`); a certificate from `npm run cert` is not trusted.
- [ ] To offer installers, copy them into `downloads/`. No GitHub release exists yet.
- [ ] The Android APK in `flutter_app/build` was built for an emulator. Rebuild it with your web address before offering it.

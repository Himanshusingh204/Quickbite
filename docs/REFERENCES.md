# References

> Early research notes. The site has since added ordering, roles and database sessions.

Collected 2026-11-23 from web search snippets. Snippets only, not full pages. Check each project's latest commits and licence before reusing anything.

## Restaurant menu and admin projects
- [TastyIgniter](https://github.com/tastyigniter/TastyIgniter): Laravel, MIT. Full ordering and back office. We do **not** need ordering, so we borrow only the admin layout idea (menu, categories, staff lists).
- [Open Restaurant (Drupal)](https://www.drupal.org/project/restaurant): menu, reservations, theme. Too heavy. Reference only.
- [workouse/qr-menu](https://github.com/workouse/qr-menu): QR menu with a React management dashboard. Useful for dish-editor layout. Uses Google Analytics, which we avoid.
- [shahsuvarli/admin-foody](https://github.com/shahsuvarli/admin-foody): small React admin for menus and products. Good size for comparison.
- [0xOmarAdel/dream](https://github.com/0xOmarAdel/dream): MIT reservation system with an admin dashboard. Reference for a reservation inbox, which we did not build.

What we took: a plain table with search and category filter, inline toggles for sold out and popular, and a single settings form. We skipped ordering, payments, and analytics.

## Express security
- [Express: production security best practices](https://expressjs.com/en/advanced/best-practice-security.html): official guidance. Basis for helmet, rate limits, trust proxy, and not leaking stack traces.
- [Express security guide (Mintlify mirror)](https://www.mintlify.com/expressjs/express/guides/security): same content, easier to browse.
- [DEV: Node security basics (rate limiting, helmet)](https://dev.to/prateekshaweb/nodejs-security-basics-rate-limiting-input-sanitization-and-helmet-setup-2hf2): example of stricter limits on the login route.
- [DEV: secure session management in Node](https://dev.to/karandpr/best-practices-for-secure-session-management-in-node-3f01): regenerate on login, destroy on logout.

What we took: helmet, `trust proxy` set to 1, a 5-tries-per-15-minutes login limit, a random session token stored only as a hash on the server, HttpOnly cookies, and logout that deletes the session. We did not use `express-session`, since sessions are in memory and the app has one admin.

# Testing

| Command | Covers |
|---|---|
| `npm run lint` | Code rules |
| `npm test` | API and database |
| `npm run test:ui` | Components |
| `npm run test:flows` | Table order to payment and rating, forms, settings, screen widths |
| `npm run test:e2e` | Pages and dashboard in a browser |

CI runs lint, `npm test`, the build and a dependency audit on every push. The browser checks need a local Chrome and are run by hand.

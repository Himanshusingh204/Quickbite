# Contributing

Thanks for helping. This is a small restaurant site, so small, focused changes are easiest to review.

## Setup
1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values you need (see the README).
3. Run `npm run start:backend` and `npm run dev` in two terminals.

## Before you open a pull request
- `npm run lint`
- `npm test` (backend and database tests)
- `npm run test:ui` (component tests)
- `npm run build`

## Rules
- Never commit secrets, real phone numbers, real owner email addresses, or real passwords. `.env` is git-ignored.
- Keep public images as local placeholders (`public/placeholders/`) unless the image licence is clear.
- Keep the public site free of external tracking scripts unless the owner agrees.
- Read `docs/AI_CONTEXT.md` first if you use an AI assistant. It lists the file map and conventions.

## Reporting security issues
Do not open a public issue for a vulnerability. See `docs/SECURITY.md` for the contact route.

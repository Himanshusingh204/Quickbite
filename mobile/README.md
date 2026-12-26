# Neel Chulha — Mobile App (Expo / React Native)

Native iOS & Android companion app for **Neel Chulha**, powered by the same Express + SQLite backend (`../server.js`).

## Features

- **Home**: Live Open/Closed badge (India time), Today's Special, and Popular Dishes
- **Menu**: Instant search, category chips, Vegetarian-only filter, spice level, and Sold-out badges
- **Dish Details**: Bottom-sheet modal with full description and quick reservation jump
- **Reserve & Contact**: Table reservation and contact enquiry forms wired to `/api/reservations` and `/api/contact`, plus tap-to-call, WhatsApp, and Review links

## Quick Start

```bash
cd mobile
npm install
cp .env.example .env
npx expo start
```

- **Android Emulator**: set `EXPO_PUBLIC_API_URL=http://10.0.2.2:3001/api` in `mobile/.env`
- **Physical Device**: set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:3001/api` in `mobile/.env` and scan the QR code with Expo Go

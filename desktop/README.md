# Jhatpat Bites HQ — macOS & Windows Owner Desktop App

A lightweight **Tauri 2** desktop shell (`~8–15 MB` installer) that wraps the already-built `src/admin/` React POS/ERP dashboard and adds native **restaurant-LAN thermal printing (ESC/POS TCP :9100)** and **cash-drawer kick** — locked strictly to private RFC-1918 LAN IPs so printers can never be targeted over the internet.

**Status:** not built or tried. As written it opens the website home page rather than the dashboard, and sign-in from the app window is expected to fail until the server allows its origin.

## Prerequisites
1. **Node.js 22.13+** (already installed)
2. **Rust toolchain** (`cargo` / `rustc`): https://rustup.rs
3. Platform build tools:
   - **macOS:** Xcode Command Line Tools (`xcode-select --install`)
   - **Windows:** Visual Studio Build Tools ("Desktop development with C++") + WebView2 (built into Windows 11)
4. Install Tauri CLI:
   ```bash
   npm install --save-dev @tauri-apps/cli
   ```

## Local Development (Side-by-Side)
Start the backend API from the repo root:
```bash
npm run start:backend
```
Start the frontend dev server:
```bash
npm run dev
```
Then launch the desktop window:
```bash
npx tauri dev --config desktop/src-tauri/tauri.conf.json
```

## Production Installers
Build the web assets first from repo root:
```bash
npm run build
```
Then bundle the installer:
- **macOS (Universal `.dmg` + `.app`):**
  ```bash
  npx tauri build --target universal-apple-darwin --config desktop/src-tauri/tauri.conf.json
  ```
- **Windows (`.msi` / `.exe`):**
  ```bash
  npx tauri build --config desktop/src-tauri/tauri.conf.json
  ```

## macOS Code Signing & Notarization (Distribution to Shop Owners)
1. Enroll in the **Apple Developer Program**.
2. Set `APPLE_SIGNING_IDENTITY="Developer ID Application: Your Name (TEAMID)"`.
3. Notarize with `xcrun notarytool submit` and staple with `xcrun stapler staple`.

## Native Commands Exposed to the Dashboard
- `print_escpos_tcp(host, port, payload)` — Sends raw ESC/POS bytes to a local network printer (`192.168.x.x:9100`, `10.x.x.x`, or `127.0.0.1`). Rejects public IPs.
- `kick_cash_drawer(host, port)` — Sends standard RJ11 cash-drawer open pulse (`ESC p 0 25 250`).

> **Note:** On this machine, Rust (`cargo`/`rustc`) is not currently installed, so this scaffold is ready to compile once Rust is installed via rustup.

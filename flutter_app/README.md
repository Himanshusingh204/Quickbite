# Jhatpat Bites app (Flutter)

The customer app for the restaurant, for Android, iOS and web. It reads the menu
and opening details from the same server as the website, so a change made in the
dashboard appears in the app within a minute.

**Screens:** Home, Menu (search and categories), Book a table, Visit (hours,
directions, message form).

The dashboard stays on the website. The app is behind the website (no coupons, custom logo or newer dish details), and its name is fixed in the code. A phone build needs `API_URL` with a trusted `https` address.

## What you need

- The [Flutter SDK](https://docs.flutter.dev/get-started), installed **outside**
  this project, with its `bin` folder on your PATH
- For Android: [Android Studio](https://developer.android.com/studio)
  (run `flutter doctor` to check the setup)
- For iOS: a Mac with Xcode

## Run it

Start the server from the project root (`npm run start:backend`), then:

```bash
cd flutter_app
flutter pub get
flutter run                              # Android emulator or iOS simulator
flutter run -d chrome --web-port=5173    # browser preview
```

The browser preview uses port 5173 because the server only accepts web addresses
listed in `FRONTEND_URL`. Stop the website's dev server first.

On a real phone, point the app at your computer or your live site:

```bash
flutter run --dart-define=API_URL=http://YOUR-COMPUTER-IP:3001/api
```

## Settings

Passed with `--dart-define=NAME=value`.

| Name | Purpose | If left out |
|---|---|---|
| `API_URL` | Server address, ending in `/api` | Your own computer (development only) |
| `PHONE_TEL` | Number for the Call button | No Call button |
| `PRIVACY_URL` | Link to the privacy policy | No link |

## Code

| File | Contents |
|---|---|
| `lib/main.dart` | App start, navigation, minute-by-minute refresh |
| `lib/data.dart` | Server calls and data types |
| `lib/pages.dart` | Home, menu, dish details |
| `lib/forms.dart` | Booking and Visit screens |
| `lib/theme.dart` | Colours and fonts, matching the website |
| `test/` | Opening hours, offline behaviour, layouts at four screen sizes |

```bash
flutter analyze
flutter test
```

## Before publishing

1. Put the website online with HTTPS and build with that `API_URL`.
2. Publish a privacy policy page and pass it as `PRIVACY_URL`. The app collects
   names and phone numbers, so the stores require one.
3. Choose your final app ID. It is now `com.foodmenu.food_menu` and cannot be
   changed after the first release.
4. Set up [Android release signing](https://docs.flutter.dev/deployment/android#sign-the-app).
   The project still signs with debug keys, which Google Play rejects.
5. Build:

```bash
flutter build appbundle --dart-define=API_URL=https://your-site/api --dart-define=PRIVACY_URL=https://your-site/privacy
```

Fonts in `assets/fonts/` are under the SIL Open Font License (files beside them).

Put installer files here (.exe .msi .dmg .AppImage .deb .apk). The Download page shows a button for each one.
An Android APK must be built with your web address:
`flutter build apk --release --dart-define=API_URL=https://your-site/api`

A build made without your web address looks for `localhost` and will not work on a phone.

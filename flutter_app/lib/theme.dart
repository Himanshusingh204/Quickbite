/// The website's colours and fonts (src/styles.css).
library;

import 'package:material_ui/material_ui.dart';

const indigo = Color(0xFF1F2B4D);
const paper = Color(0xFFF9F9F7);
const wash = Color(0xFFEAEEF4);
const marigold = Color(0xFFDDA032);
const chilli = Color(0xFFB3301C);
const ink = Color(0xFF141A33);
const soft = Color(0xFF363F63);
const line = Color(0xFFD5DAE3);

const display = 'Jakarta';

final appTheme = ThemeData(
  // Screens slide and fade in the way each platform does it.
  pageTransitionsTheme: const PageTransitionsTheme(
    builders: {TargetPlatform.android: FadeForwardsPageTransitionsBuilder()},
  ),
  fontFamily: 'Jakarta',
  scaffoldBackgroundColor: paper,
  colorScheme: ColorScheme.fromSeed(seedColor: indigo).copyWith(
    primary: indigo,
    secondary: marigold,
    error: chilli,
    surface: paper,
    onSurface: ink,
    onSurfaceVariant: soft,
    outlineVariant: line,
  ),
  // Larger reading sizes than the Material defaults.
  textTheme: const TextTheme(
    bodyLarge: TextStyle(fontSize: 17, height: 1.45),
    bodyMedium: TextStyle(fontSize: 16, height: 1.45),
  ),
  chipTheme: ChipThemeData(
    backgroundColor: Colors.white,
    selectedColor: indigo,
    checkmarkColor: Colors.white,
    side: const BorderSide(color: line),
    shape: const StadiumBorder(),
    labelStyle: TextStyle(
      fontFamily: 'Jakarta',
      fontSize: 15,
      fontWeight: FontWeight.w600,
      color: WidgetStateColor.resolveWith(
        (s) => s.contains(WidgetState.selected) ? Colors.white : ink,
      ),
    ),
  ),
  // A light header, flat until the page scrolls under it.
  appBarTheme: const AppBarTheme(
    backgroundColor: paper,
    foregroundColor: ink,
    surfaceTintColor: Colors.transparent,
    scrolledUnderElevation: 0,
    titleTextStyle: TextStyle(
      fontFamily: display,
      fontSize: 23,
      fontWeight: FontWeight.w800,
      letterSpacing: -0.5,
      color: ink,
    ),
  ),
  navigationBarTheme: const NavigationBarThemeData(
    backgroundColor: Colors.white,
    indicatorColor: marigold,
    labelTextStyle: WidgetStatePropertyAll(
      TextStyle(
        fontFamily: 'Jakarta',
        fontSize: 13,
        fontWeight: FontWeight.w700,
        color: ink,
      ),
    ),
  ),
  navigationRailTheme: const NavigationRailThemeData(
    backgroundColor: Colors.white,
    indicatorColor: wash,
  ),
  cardTheme: const CardThemeData(
    color: Colors.white,
    elevation: 0,
    margin: EdgeInsets.zero,
    clipBehavior: Clip.antiAlias,
    shape: RoundedRectangleBorder(
      side: BorderSide(color: line),
      borderRadius: BorderRadius.all(Radius.circular(20)),
    ),
  ),
  inputDecorationTheme: const InputDecorationTheme(
    filled: true,
    fillColor: Colors.white,
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.all(Radius.circular(14)),
      borderSide: BorderSide(color: line),
    ),
    border: OutlineInputBorder(
      borderRadius: BorderRadius.all(Radius.circular(12)),
    ),
  ),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
  ),
);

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
  navigationBarTheme: NavigationBarThemeData(
    height: 68,
    elevation: 0,
    backgroundColor: Colors.white,
    surfaceTintColor: Colors.transparent,
    indicatorColor: indigo.withValues(alpha: 0.12),
    indicatorShape: const StadiumBorder(),
    iconTheme: WidgetStateProperty.resolveWith(
      (s) => IconThemeData(
        size: 24,
        color: s.contains(WidgetState.selected) ? indigo : soft,
      ),
    ),
    labelTextStyle: WidgetStateProperty.resolveWith(
      (s) => TextStyle(
        fontFamily: 'Jakarta',
        fontSize: 12,
        fontWeight: s.contains(WidgetState.selected)
            ? FontWeight.w800
            : FontWeight.w600,
        color: s.contains(WidgetState.selected) ? indigo : soft,
      ),
    ),
  ),
  navigationRailTheme: const NavigationRailThemeData(
    backgroundColor: Colors.white,
    indicatorColor: wash,
  ),
  cardTheme: CardThemeData(
    color: Colors.white,
    elevation: 0,
    margin: EdgeInsets.zero,
    clipBehavior: Clip.antiAlias,
    shape: RoundedRectangleBorder(
      side: BorderSide(color: line.withValues(alpha: 0.9)),
      borderRadius: const BorderRadius.all(Radius.circular(18)),
    ),
  ),
  inputDecorationTheme: const InputDecorationTheme(
    filled: true,
    fillColor: Colors.white,
    contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 14),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.all(Radius.circular(14)),
      borderSide: BorderSide(color: line),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.all(Radius.circular(14)),
      borderSide: BorderSide(color: indigo, width: 1.8),
    ),
    border: OutlineInputBorder(
      borderRadius: BorderRadius.all(Radius.circular(14)),
    ),
  ),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(
      minimumSize: const Size(48, 48),
      shape: const StadiumBorder(),
      textStyle: const TextStyle(
        fontFamily: 'Jakarta',
        fontSize: 15,
        fontWeight: FontWeight.w700,
      ),
    ),
  ),
  outlinedButtonTheme: OutlinedButtonThemeData(
    style: OutlinedButton.styleFrom(
      minimumSize: const Size(48, 48),
      shape: const StadiumBorder(),
      side: const BorderSide(color: indigo, width: 1.4),
      textStyle: const TextStyle(
        fontFamily: 'Jakarta',
        fontSize: 15,
        fontWeight: FontWeight.w700,
      ),
    ),
  ),
);

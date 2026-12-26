/// The website's colours and fonts (src/styles.css).
library;

import 'package:flutter/material.dart';

const indigo = Color(0xFF1F2B4D);
const paper = Color(0xFFF9F9F7);
const wash = Color(0xFFEAEEF4);
const marigold = Color(0xFFDDA032);
const chilli = Color(0xFFB3301C);
const ink = Color(0xFF141A33);
const soft = Color(0xFF4A5378);
const line = Color(0xFFD5DAE3);

const display = 'Fraunces';

final appTheme = ThemeData(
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
  appBarTheme: const AppBarTheme(
    backgroundColor: indigo,
    foregroundColor: Colors.white,
    titleTextStyle: TextStyle(
      fontFamily: display,
      fontSize: 24,
      color: Colors.white,
    ),
  ),
  navigationBarTheme: const NavigationBarThemeData(
    backgroundColor: Colors.white,
    indicatorColor: wash,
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
      borderRadius: BorderRadius.all(Radius.circular(16)),
    ),
  ),
  inputDecorationTheme: const InputDecorationTheme(
    filled: true,
    fillColor: Colors.white,
    border: OutlineInputBorder(),
  ),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
  ),
);

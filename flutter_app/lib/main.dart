import 'dart:async';

import 'package:flutter/material.dart';

import 'data.dart';
import 'forms.dart';
import 'pages.dart';
import 'theme.dart';

void main() => runApp(FoodMenuApp(store: Store()));

class FoodMenuApp extends StatelessWidget {
  const FoodMenuApp({super.key, required this.store});

  final Store store;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Neel Chulha',
    debugShowCheckedModeBanner: false,
    theme: appTheme,
    home: Shell(store: store),
  );
}

class Shell extends StatefulWidget {
  const Shell({super.key, required this.store});

  final Store store;

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> with WidgetsBindingObserver {
  int _tab = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _sync();
  }

  /// Refresh now, then every minute while the app is on screen.
  void _sync() {
    widget.store.refresh();
    _timer?.cancel();
    _timer = Timer.periodic(
      const Duration(minutes: 1),
      (_) => widget.store.refresh(),
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _sync();
    if (state == AppLifecycleState.paused) _timer?.cancel();
  }

  @override
  void dispose() {
    _timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  static const _tabs = [
    (Icons.home_outlined, Icons.home, 'Home'),
    (Icons.restaurant_menu_outlined, Icons.restaurant_menu, 'Menu'),
    (Icons.event_seat_outlined, Icons.event_seat, 'Book'),
    (Icons.place_outlined, Icons.place, 'Visit'),
  ];

  void _go(int tab) => setState(() => _tab = tab);

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.store,
    builder: (context, _) {
      final store = widget.store;
      final wide = MediaQuery.sizeOf(context).width >= 720;
      // IndexedStack keeps a half-filled booking form when switching tabs.
      final body = IndexedStack(
        index: _tab,
        children: [
          HomePage(store: store, onNavigate: _go),
          MenuPage(store: store),
          BookPage(store: store),
          VisitPage(store: store),
        ],
      );
      return Scaffold(
        appBar: AppBar(title: Text(store.settings.name)),
        body: SafeArea(
          child: Row(
            children: [
              if (wide)
                NavigationRail(
                  selectedIndex: _tab,
                  onDestinationSelected: _go,
                  labelType: NavigationRailLabelType.all,
                  scrollable: true,
                  destinations: [
                    for (final (icon, selected, label) in _tabs)
                      NavigationRailDestination(
                        icon: Icon(icon),
                        selectedIcon: Icon(selected),
                        label: Text(label),
                      ),
                  ],
                ),
              Expanded(child: body),
            ],
          ),
        ),
        bottomNavigationBar: wide
            ? null
            : NavigationBar(
                selectedIndex: _tab,
                onDestinationSelected: _go,
                destinations: [
                  for (final (icon, selected, label) in _tabs)
                    NavigationDestination(
                      icon: Icon(icon),
                      selectedIcon: Icon(selected),
                      label: label,
                    ),
                ],
              ),
      );
    },
  );
}

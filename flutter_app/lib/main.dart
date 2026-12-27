import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'data.dart';
import 'forms.dart';
import 'info.dart';
import 'order.dart';
import 'pages.dart';
import 'theme.dart';

void main() => runApp(FoodMenuApp(store: Store()));

class FoodMenuApp extends StatelessWidget {
  const FoodMenuApp({super.key, required this.store});

  final Store store;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Jhatpat Bites',
    debugShowCheckedModeBanner: false,
    theme: appTheme,
    home: Shell(store: store),
    // A table link opens the app on the normal screen; Shell reads the link.
    onGenerateInitialRoutes: (_) => [
      MaterialPageRoute<void>(builder: (_) => Shell(store: store)),
    ],
  );
}

class Shell extends StatefulWidget {
  const Shell({super.key, required this.store});

  final Store store;

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell>
    with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  int _tab = 0;
  final _opened = {0};
  late final _enter = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 240),
    value: 1,
  );
  Timer? _timer;
  Timer? _orderTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _sync();
    final link = Uri.tryParse(
      WidgetsBinding.instance.platformDispatcher.defaultRouteName,
    );
    if (link != null) _openTable(link);
  }

  /// A table QR code scanned with the phone's camera: jhatpatbites://order?t=…
  Future<bool> _openTable(Uri link) async {
    final token = tableToken(link.queryParameters['t'] ?? '');
    if (token == null) return false;
    try {
      await widget.store.joinTable(token);
      if (mounted) _go(2);
    } on ApiError catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.message)));
      }
    }
    return true;
  }

  @override
  Future<bool> didPushRouteInformation(RouteInformation info) =>
      _openTable(info.uri);

  /// Refresh now, then every minute while the app is on screen.
  void _sync() {
    widget.store.refresh();
    _orderTimer?.cancel();
    // Follow the kitchen more closely than the menu.
    _orderTimer = Timer.periodic(
      const Duration(seconds: 15),
      (_) => widget.store.refreshOrders(),
    );
    _timer?.cancel();
    _timer = Timer.periodic(
      const Duration(minutes: 1),
      (_) => widget.store.refresh(),
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _sync();
    if (state == AppLifecycleState.paused) {
      _timer?.cancel();
      _orderTimer?.cancel();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _orderTimer?.cancel();
    _enter.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  static const _tabs = [
    (Icons.home_rounded, Icons.home_rounded, 'Home'),
    (Icons.restaurant_menu_rounded, Icons.restaurant_menu_rounded, 'Menu'),
    (Icons.qr_code_scanner_rounded, Icons.qr_code_scanner_rounded, 'Order'),
    (Icons.event_seat_rounded, Icons.event_seat_rounded, 'Book'),
    (Icons.place_rounded, Icons.place_rounded, 'Visit'),
  ];

  /// The number of items waiting in the cart.
  Widget _badge(Widget icon) {
    final n = widget.store.cartLines.fold<int>(0, (sum, l) => sum + l.$2);
    return Badge(isLabelVisible: n > 0, label: Text('$n'), child: icon);
  }

  void _go(int tab) {
    if (tab == _tab) return;
    setState(() {
      _tab = tab;
      _opened.add(tab);
    });
    if (!MediaQuery.disableAnimationsOf(context)) _enter.forward(from: 0);
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.store,
    builder: (context, _) {
      final store = widget.store;
      final wide = MediaQuery.sizeOf(context).width >= 720;
      // IndexedStack keeps a half-filled booking form when switching tabs.
      final pages = <Widget Function()>[
        () => HomePage(
          store: store,
          onNavigate: _go,
          onCategory: (id) {
            store.filter(category: () => id, savedOnly: false);
            _go(1);
          },
        ),
        () => MenuPage(store: store),
        () => OrderPage(store: store),
        () => BookPage(store: store),
        () => VisitPage(store: store),
      ];
      final body = IndexedStack(
        index: _tab,
        children: [
          for (final (i, page) in pages.indexed)
            _opened.contains(i) ? page() : const SizedBox.shrink(),
        ],
      );
      final cartCount = store.cartLines.fold<int>(0, (sum, l) => sum + l.$2);
      final scaffold = Scaffold(
        // Lets the page show through the glass bar.
        extendBody: true,
        floatingActionButton: _tab >= 2 || cartCount == 0
            ? null
            : AnimatedSwitcher(
                duration: const Duration(milliseconds: 250),
                transitionBuilder: (child, a) =>
                    ScaleTransition(scale: a, child: child),
                child: FloatingActionButton.extended(
                  key: ValueKey(cartCount),
                  heroTag: null,
                  backgroundColor: marigold,
                  foregroundColor: ink,
                  shape: const StadiumBorder(),
                  onPressed: () => _go(2),
                  icon: const Icon(Icons.shopping_bag_rounded),
                  label: Text('View cart · $cartCount'),
                ),
              ),
        appBar: AppBar(
          toolbarHeight: 68,
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(store.settings.name),
              if (store.settings.address.isNotEmpty)
                Row(
                  children: [
                    const Icon(
                      Icons.location_on_rounded,
                      size: 14,
                      color: marigold,
                    ),
                    const SizedBox(width: 4),
                    Flexible(
                      child: Text(
                        store.settings.address,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: 'Jakarta',
                          fontSize: 13,
                          color: soft,
                        ),
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
        drawer: SideMenu(
          settings: store.settings,
          tabs: _tabs,
          selected: _tab,
          onSelect: _go,
          onInfo: (title) => openInfo(context, title, store),
          onSaved: () {
            store.filter(category: () => null, savedOnly: true);
            _go(1);
          },
        ),
        body: SafeArea(
          bottom: false,
          child: Row(
            children: [
              if (wide)
                NavigationRail(
                  // Labels sit beside the icons on a desktop-sized window.
                  extended: MediaQuery.sizeOf(context).width >= 1200,
                  selectedIndex: _tab,
                  onDestinationSelected: _go,
                  labelType: MediaQuery.sizeOf(context).width >= 1200
                      ? NavigationRailLabelType.none
                      : NavigationRailLabelType.all,
                  scrollable: true,
                  destinations: [
                    for (final (i, (icon, selected, label)) in _tabs.indexed)
                      NavigationRailDestination(
                        icon: i == 2 ? _badge(Icon(icon)) : Icon(icon),
                        selectedIcon: Icon(selected),
                        label: Text(label),
                      ),
                  ],
                ),
              Expanded(
                child: SlideTransition(
                  position: _enter.drive(
                    Tween(
                      begin: const Offset(0, 0.03),
                      end: Offset.zero,
                    ).chain(CurveTween(curve: Curves.easeOutCubic)),
                  ),
                  child: body,
                ),
              ),
            ],
          ),
        ),
        bottomNavigationBar: wide
            ? null
            : GlassBar(
                child: Padding(
                  padding: const EdgeInsets.all(6),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      for (final (i, (icon, selected, label)) in _tabs.indexed)
                        Expanded(
                          child: _NavItem(
                            icon: i == 2
                                ? _badge(Icon(i == _tab ? selected : icon))
                                : Icon(i == _tab ? selected : icon),
                            label: label,
                            selected: i == _tab,
                            onTap: () => _go(i),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
      );
      // Back returns to Home before it leaves the app.
      return PopScope(
        canPop: _tab == 0,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _go(0);
        },
        child: scaffold,
      );
    },
  );
}

/// A floating, frosted pill that holds the navigation, as on iOS.
class GlassBar extends StatelessWidget {
  const GlassBar({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => SafeArea(
    minimum: const EdgeInsets.fromLTRB(12, 0, 12, 12),
    child: DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(34),
        boxShadow: const [
          BoxShadow(
            color: Color(0x330C101E),
            blurRadius: 24,
            offset: Offset(0, 8),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(34),
        child: ColoredBox(
          color: const Color(0xF2141A33),
          child: MediaQuery.removePadding(
            context: context,
            removeBottom: true,
            child: child,
          ),
        ),
      ),
    ),
  );
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.icon,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final Widget icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    label: label,
    excludeSemantics: true,
    child: InkWell(
      customBorder: const StadiumBorder(),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
        height: 56,
        decoration: ShapeDecoration(
          shape: const StadiumBorder(),
          color: selected ? marigold : Colors.transparent,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            IconTheme(
              data: IconThemeData(color: selected ? ink : Colors.white),
              child: icon,
            ),
            Text(
              label,
              maxLines: 1,
              textScaler: TextScaler.noScaling,
              style: TextStyle(
                fontSize: 12,
                color: selected ? ink : Colors.white,
                fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

/// Slide-out menu: the four screens, then ways to reach the restaurant.
class SideMenu extends StatelessWidget {
  const SideMenu({
    super.key,
    required this.settings,
    required this.tabs,
    required this.selected,
    required this.onSelect,
    required this.onSaved,
    required this.onInfo,
  });

  final Settings settings;
  final List<(IconData, IconData, String)> tabs;
  final int selected;
  final ValueChanged<int> onSelect;
  final VoidCallback onSaved;
  final ValueChanged<String> onInfo;

  Widget _item(
    IconData icon,
    String label,
    VoidCallback onTap, [
    bool on = false,
  ]) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
    child: ListTile(
      selected: on,
      selectedColor: ink,
      selectedTileColor: marigold,
      shape: const StadiumBorder(),
      leading: Icon(icon),
      title: Text(
        label,
        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600),
      ),
      onTap: onTap,
    ),
  );

  @override
  Widget build(BuildContext context) {
    final s = settings;
    void open(Uri uri) {
      openLink(context, uri);
      Navigator.pop(context);
    }

    return Drawer(
      backgroundColor: paper,
      child: ListView(
        padding: EdgeInsets.zero,
        children: [
          Container(
            color: indigo,
            padding: EdgeInsets.fromLTRB(
              24,
              MediaQuery.paddingOf(context).top + 28,
              24,
              24,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  s.name,
                  style: const TextStyle(
                    fontFamily: display,
                    fontWeight: FontWeight.w800,
                    fontSize: 30,
                    color: Colors.white,
                  ),
                ),
                if (s.hours.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(s.hours, style: const TextStyle(color: Colors.white)),
                ],
              ],
            ),
          ),
          const SizedBox(height: 12),
          for (final (i, (icon, selectedIcon, label)) in tabs.indexed)
            _item(i == selected ? selectedIcon : icon, label, () {
              Navigator.pop(context);
              onSelect(i);
            }, i == selected),
          _item(Icons.favorite_border_rounded, 'Saved dishes', () {
            Navigator.pop(context);
            onSaved();
          }),
          for (final (icon, title) in const [
            (Icons.info_outline_rounded, 'About'),
            (Icons.photo_library_rounded, 'Gallery'),
            (Icons.help_outline_rounded, 'Questions'),
            (Icons.health_and_safety_rounded, 'Allergens'),
          ])
            _item(icon, title, () {
              Navigator.pop(context);
              onInfo(title);
            }),
          const Divider(indent: 24, endIndent: 24, height: 32),
          if (s.address.isNotEmpty)
            _item(
              Icons.directions_rounded,
              'Directions',
              () => open(
                Uri.https('www.google.com', '/maps/search/', {
                  'api': '1',
                  'query': '${s.name}, ${s.address}',
                }),
              ),
            ),
          if (s.whatsapp.isNotEmpty)
            _item(
              Icons.chat_rounded,
              'WhatsApp',
              () => open(Uri.https('wa.me', '/${s.whatsapp}')),
            ),
        ],
      ),
    );
  }
}

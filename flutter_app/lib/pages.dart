/// Home, menu and dish details.
library;

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'data.dart';
import 'info.dart';
import 'order.dart';
import 'theme.dart';

/// Centres content and stops it stretching across a tablet or desktop.
EdgeInsets pagePadding(double width, [double maxWidth = 1100]) =>
    EdgeInsets.symmetric(
      horizontal: width > maxWidth + 32 ? (width - maxWidth) / 2 : 16,
    );

/// A scrolling, pull-to-refresh page with the offline notice on top.
class AppPage extends StatelessWidget {
  const AppPage({
    super.key,
    required this.store,
    required this.slivers,
    this.maxWidth = 1100,
  });

  final Store store;
  final List<Widget> slivers;
  final double maxWidth;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) => RefreshIndicator(
      onRefresh: store.refresh,
      child: CustomScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        slivers: [
          if (store.error != null)
            SliverToBoxAdapter(
              child: MaterialBanner(
                backgroundColor: wash,
                leading: const Icon(Icons.wifi_off_rounded),
                content: Text(store.error!),
                actions: [
                  TextButton(
                    onPressed: store.refresh,
                    child: const Text('Try again'),
                  ),
                ],
              ),
            ),
          for (final sliver in slivers)
            SliverPadding(
              padding: pagePadding(box.maxWidth, maxWidth),
              sliver: sliver,
            ),
          // Room to scroll clear of the floating navigation bar.
          SliverToBoxAdapter(
            child: SizedBox(height: 32 + MediaQuery.paddingOf(context).bottom),
          ),
        ],
      ),
    ),
  );
}

class Heading extends StatelessWidget {
  const Heading(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 24, bottom: 12),
    child: Semantics(
      header: true,
      child: Text(
        text,
        style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
      ),
    ),
  );
}

/// Fades and lifts its child into place once.
class Rise extends StatelessWidget {
  const Rise({super.key, required this.child, this.order = 0});

  final Widget child;
  final int order;

  @override
  Widget build(BuildContext context) {
    if (order > 3 || MediaQuery.disableAnimationsOf(context)) return child;
    final wait = order.clamp(0, 5) * 90;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: 450 + wait),
      curve: Interval(wait / (450 + wait), 1, curve: Curves.easeOutCubic),
      builder: (context, t, child) => Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(0, 24 * (1 - t)),
          child: child,
        ),
      ),
      child: child,
    );
  }
}

class HeroCarousel extends StatefulWidget {
  const HeroCarousel({
    super.key,
    required this.badge,
    required this.onMenu,
    required this.fallbackTitle,
  });

  final Widget? badge;
  final VoidCallback onMenu;
  final String fallbackTitle;

  @override
  State<HeroCarousel> createState() => _HeroCarouselState();
}

class _HeroCarouselState extends State<HeroCarousel> {
  static const _slides = [
    (
      '/photos/hero-768.jpg',
      'Cooked fresh in the blue city',
      'Curries, tandoor, dosas and sweets made to order.',
    ),
    (
      '/photos/shahi-paneer.jpg',
      'Rich curries & smoky tandoor',
      'Dal makhani, shahi paneer and crisp kebabs served hot.',
    ),
    (
      '/photos/dum-biryani.jpg',
      'Order at your table in seconds',
      'Scan your table QR or book online without any app hassle.',
    ),
    (
      '/photos/butter-dosa.jpg',
      'Golden dosas under ₹200',
      'Hot South Indian tiffin, chaat and chilled lassi all day.',
    ),
  ];

  int _index = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (!mounted) return;
      if (MediaQuery.disableAnimationsOf(context)) return;
      setState(() => _index = (_index + 1) % _slides.length);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final (photo, title, sub) = _slides[_index];
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: SizedBox(
        height: 270,
        child: Stack(
          fit: StackFit.expand,
          children: [
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 650),
              child: Image.network(
                imageUrl(photo),
                key: ValueKey(photo),
                fit: BoxFit.cover,
                width: double.infinity,
                height: double.infinity,
                cacheWidth: 900,
                excludeFromSemantics: true,
                webHtmlElementStrategy: WebHtmlElementStrategy.fallback,
                errorBuilder: (_, _, _) => const ColoredBox(color: indigo),
              ),
            ),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0x330C101E), Color(0xD90C101E), Color(0xF50C101E)],
                  stops: [0, 0.48, 1],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (widget.badge != null) ...[
                    widget.badge!,
                    const SizedBox(height: 10),
                  ],
                  AnimatedSwitcher(
                    duration: const Duration(milliseconds: 350),
                    child: Column(
                      key: ValueKey(_index),
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _index == 0 && widget.fallbackTitle.isNotEmpty
                              ? widget.fallbackTitle
                              : title,
                          style: const TextStyle(
                            fontFamily: display,
                            fontWeight: FontWeight.w800,
                            letterSpacing: -0.5,
                            color: Colors.white,
                            fontSize: 24,
                            height: 1.15,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          sub,
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 14,
                            height: 1.35,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      FilledButton.icon(
                        style: FilledButton.styleFrom(
                          backgroundColor: marigold,
                          foregroundColor: ink,
                        ),
                        onPressed: widget.onMenu,
                        icon: const Icon(Icons.restaurant_menu_rounded),
                        label: const Text('See the menu'),
                      ),
                      const Spacer(),
                      Row(
                        children: List.generate(
                          _slides.length,
                          (i) => GestureDetector(
                            onTap: () => setState(() => _index = i),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 220),
                              margin: const EdgeInsets.only(left: 6),
                              width: i == _index ? 20 : 7,
                              height: 7,
                              decoration: BoxDecoration(
                                color: i == _index
                                    ? marigold
                                    : Colors.white.withValues(alpha: 0.45),
                                borderRadius: BorderRadius.circular(999),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class HeroPhoto extends StatelessWidget {
  const HeroPhoto({super.key});

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      Image.network(
        imageUrl('/photos/hero-768.jpg'),
        fit: BoxFit.cover,
        cacheWidth: 900,
        excludeFromSemantics: true,
        webHtmlElementStrategy: WebHtmlElementStrategy.fallback,
        errorBuilder: (_, _, _) => const ColoredBox(color: indigo),
      ),
      const DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0x330C101E), Color(0xE60C101E), Color(0xF50C101E)],
            stops: [0, 0.55, 1],
          ),
        ),
      ),
    ],
  );
}

class HomePage extends StatelessWidget {
  const HomePage({
    super.key,
    required this.store,
    required this.onNavigate,
    required this.onCategory,
  });

  final Store store;
  final ValueChanged<int> onNavigate;
  final ValueChanged<String> onCategory;

  Widget _shortcut(IconData icon, String label, VoidCallback onTap) => Expanded(
    child: InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Column(
          spacing: 6,
          children: [
            CircleAvatar(
              radius: 28,
              backgroundColor: wash,
              foregroundColor: indigo,
              child: Icon(icon),
            ),
            Text(
              label,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final s = store.settings;
    final popular = store.dishes.where((d) => d.popular).toList();
    final special = store.dishes.where((d) => d.id == s.special).firstOrNull;
    final closedToday = s.closedToday();
    final open = !closedToday && isOpenNow(s.openTime, s.closeTime);

    final hour = DateTime.now().hour;
    final greeting = hour < 12
        ? 'Good morning'
        : hour < 17
        ? 'Good afternoon'
        : 'Good evening';

    return AppPage(
      store: store,
      slivers: [
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.only(top: 4, bottom: 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  greeting,
                  style: const TextStyle(
                    color: chilli,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const Text(
                  'What would you like to eat?',
                  style: TextStyle(
                    fontSize: 26,
                    height: 1.2,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.5,
                  ),
                ),
              ],
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: Material(
            color: Colors.white,
            shape: const StadiumBorder(side: BorderSide(color: line)),
            clipBehavior: Clip.antiAlias,
            child: ListTile(
              leading: const Icon(Icons.search_rounded, color: chilli),
              title: const Text(
                'Search dosa, paneer, dal…',
                style: TextStyle(color: soft),
              ),
              onTap: () => onNavigate(1),
            ),
          ),
        ),
        // Someone already at a table is one tap from their order.
        if (store.tableName != null)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Material(
                color: marigold,
                borderRadius: BorderRadius.circular(20),
                clipBehavior: Clip.antiAlias,
                child: ListTile(
                  leading: const Icon(Icons.table_restaurant_rounded),
                  title: Text(
                    'You are at Table ${store.tableName}',
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  subtitle: const Text('Order or call a waiter'),
                  trailing: const Icon(Icons.arrow_forward_rounded),
                  onTap: () => onNavigate(2),
                ),
              ),
            ),
          ),
        SliverToBoxAdapter(
          child: Rise(
            child: Padding(
              padding: const EdgeInsets.only(top: 14),
              child: HeroCarousel(
                fallbackTitle: s.tagline.isEmpty ? s.name : s.tagline,
                onMenu: () => onNavigate(1),
                badge: s.openTime.isNotEmpty
                    ? Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 4,
                        ),
                        decoration: const ShapeDecoration(
                          color: Colors.white,
                          shape: StadiumBorder(),
                        ),
                        child: Text(
                          closedToday
                              ? 'Closed today'
                              : open
                              ? 'Open now · closes ${to12h(s.closeTime)}'
                              : 'Closed · opens ${to12h(s.openTime)}',
                          style: TextStyle(
                            fontSize: 13,
                            color: open ? const Color(0xFF156B36) : chilli,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      )
                    : null,
              ),
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _shortcut(
                      Icons.qr_code_scanner_rounded,
                      'Scan table',
                      () => onNavigate(2),
                    ),
                    _shortcut(
                      Icons.event_seat_rounded,
                      'Book',
                      () => onNavigate(3),
                    ),
                    if (s.address.isNotEmpty)
                      _shortcut(
                        Icons.directions_rounded,
                        'Directions',
                        () => openLink(
                          context,
                          Uri.https('www.google.com', '/maps/search/', {
                            'api': '1',
                            'query': '${s.name}, ${s.address}',
                          }),
                        ),
                      ),
                    if (s.whatsapp.isNotEmpty)
                      _shortcut(
                        Icons.chat_rounded,
                        'WhatsApp',
                        () => openLink(
                          context,
                          Uri.https('wa.me', '/${s.whatsapp}'),
                        ),
                      )
                    else
                      _shortcut(
                        Icons.place_rounded,
                        'Visit us',
                        () => onNavigate(4),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (store.loading) const SkeletonGrid(),
        if (store.dishes.isNotEmpty) ...[
          const SliverToBoxAdapter(child: Heading('What are you craving?')),
          SliverToBoxAdapter(
            child: CategoryRow(dishes: store.dishes, onTap: onCategory),
          ),
        ],
        if (popular.isNotEmpty) ...[
          SliverToBoxAdapter(
            child: Row(
              children: [
                const Expanded(child: Heading('Popular dishes')),
                TextButton(
                  onPressed: () => onNavigate(1),
                  child: const Text('See all'),
                ),
              ],
            ),
          ),
          SliverToBoxAdapter(
            child: PopularStrip(dishes: popular, store: store),
          ),
        ],
        if (special != null) ...[
          const SliverToBoxAdapter(child: Heading("Today's special")),
          DishGrid(dishes: [special], store: store),
        ],
        if (store.reviews.isNotEmpty) ...[
          const SliverToBoxAdapter(child: Heading('From our guests')),
          SliverList.builder(
            itemCount: store.reviews.length.clamp(0, 5),
            itemBuilder: (context, i) {
              final r = store.reviews[i];
              return Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Card(
                  child: ListTile(
                    title: Text(
                      '★' * r.rating,
                      semanticsLabel: '${r.rating} of 5 stars',
                      style: const TextStyle(color: marigold, fontSize: 20),
                    ),
                    subtitle: r.text.isEmpty ? null : Text(r.text),
                  ),
                ),
              );
            },
          ),
        ],
        SliverToBoxAdapter(child: MoreLinks(store: store)),
      ],
    );
  }
}

class MenuPage extends StatefulWidget {
  const MenuPage({super.key, required this.store});

  final Store store;

  @override
  State<MenuPage> createState() => _MenuPageState();
}

class _MenuPageState extends State<MenuPage> {
  String _query = '';
  int _sort = 0; // 0 menu order, 1 cheapest first, -1 dearest first

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final store = widget.store;
    final shown = [
      for (final d in store.dishes)
        if ((store.category == null || d.category == store.category) &&
            (!store.vegOnly || d.veg) &&
            (!store.savedOnly || store.saved.contains(d.id)) &&
            (q.isEmpty ||
                '${d.name} ${d.description}'.toLowerCase().contains(q)))
          d,
    ];
    if (_sort != 0) shown.sort((a, b) => _sort * a.price.compareTo(b.price));

    return AppPage(
      store: widget.store,
      slivers: [
        SliverToBoxAdapter(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 16),
              TextField(
                decoration: const InputDecoration(
                  labelText: 'Search dishes',
                  prefixIcon: Icon(Icons.search_rounded),
                ),
                textInputAction: TextInputAction.search,
                onChanged: (v) => setState(() => _query = v),
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  spacing: 8,
                  children: [
                    for (final (id, label) in [
                      (null, 'Everything'),
                      for (final e in categoryLabels.entries) (e.key, e.value),
                    ])
                      ChoiceChip(
                        label: Text(label),
                        showCheckmark: false,
                        selected: store.category == id,
                        onSelected: (_) => store.filter(category: () => id),
                      ),
                  ],
                ),
              ),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  spacing: 8,
                  children: [
                    FilterChip(
                      label: const Text('Veg only'),
                      selected: store.vegOnly,
                      onSelected: (on) => store.filter(vegOnly: on),
                    ),
                    FilterChip(
                      label: const Text('Saved'),
                      selected: store.savedOnly,
                      onSelected: (on) => store.filter(savedOnly: on),
                    ),
                    DropdownButton<int>(
                      value: _sort,
                      underline: const SizedBox(),
                      onChanged: (v) => setState(() => _sort = v ?? 0),
                      items: const [
                        DropdownMenuItem(value: 0, child: Text('Sort')),
                        DropdownMenuItem(
                          value: 1,
                          child: Text('Price: low first'),
                        ),
                        DropdownMenuItem(
                          value: -1,
                          child: Text('Price: high first'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
            ],
          ),
        ),
        if (widget.store.loading)
          const SkeletonGrid()
        else if (shown.isEmpty)
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.all(32),
              child: Column(
                spacing: 12,
                children: [
                  const Icon(Icons.search_off_rounded, size: 48, color: soft),
                  const Text('No dishes match.'),
                  OutlinedButton(
                    onPressed: () => widget.store.filter(
                      category: () => null,
                      vegOnly: false,
                      savedOnly: false,
                    ),
                    child: const Text('Clear filters'),
                  ),
                ],
              ),
            ),
          )
        else
          DishGrid(dishes: shown, store: widget.store),
      ],
    );
  }
}

/// One column on a phone, more as the screen widens.
class DishGrid extends StatelessWidget {
  const DishGrid({super.key, required this.dishes, required this.store});

  final List<Dish> dishes;
  final Store store;

  @override
  Widget build(BuildContext context) => SliverLayoutBuilder(
    builder: (context, box) => box.crossAxisExtent < 600
        ? SliverList.builder(
            itemCount: dishes.length,
            itemBuilder: (context, i) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Rise(
                order: i,
                child: DishRow(dish: dishes[i], store: store),
              ),
            ),
          )
        : SliverGrid.builder(
            itemCount: dishes.length,
            gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 380,
              mainAxisSpacing: 16,
              crossAxisSpacing: 16,
              // Taller when the user has large text switched on.
              mainAxisExtent:
                  190 + MediaQuery.textScalerOf(context).scale(140).toDouble(),
            ),
            itemBuilder: (context, i) => Rise(
              order: i,
              child: DishCard(dish: dishes[i], store: store),
            ),
          ),
  );
}

/// Popular dishes in one swipeable row.
class PopularStrip extends StatelessWidget {
  const PopularStrip({super.key, required this.dishes, required this.store});

  final List<Dish> dishes;
  final Store store;

  @override
  Widget build(BuildContext context) => SizedBox(
    // Taller when the user has large text switched on.
    height: 184 + MediaQuery.textScalerOf(context).scale(56),
    child: ListView.separated(
      scrollDirection: Axis.horizontal,
      itemCount: dishes.length,
      separatorBuilder: (_, _) => const SizedBox(width: 12),
      itemBuilder: (context, i) {
        final d = dishes[i];
        return SizedBox(
          width: 200,
          child: Card(
            margin: EdgeInsets.zero,
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => showDish(context, d, store),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SizedBox(height: 128, child: DishPhoto(d)),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                      child: Text(
                        d.name,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w800),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 0, 8, 10),
                    child: Row(
                      children: [
                        VegMark(d.veg),
                        const SizedBox(width: 6),
                        Expanded(child: Text('₹${d.price}')),
                        SizedBox(
                          width: 92,
                          child: FittedBox(
                            child: CartStepper(dish: d, store: store),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    ),
  );
}

/// Name and price on the left, photo and Add on the right.
class DishRow extends StatelessWidget {
  const DishRow({super.key, required this.dish, required this.store});

  final Dish dish;
  final Store store;

  @override
  Widget build(BuildContext context) => Pressable(
    child: Card(
      child: InkWell(
        onTap: () => showDish(context, dish, store),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        VegMark(dish.veg),
                        if (dish.popular)
                          const Flexible(
                            child: Text(
                              '  ★ Popular',
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: chilli,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      dish.name,
                      style: const TextStyle(
                        fontSize: 17,
                        height: 1.25,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '₹${dish.price}',
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      dish.description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 13.5, color: soft),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              SizedBox(
                width: 120,
                child: Column(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(14),
                      child: SizedBox.square(
                        dimension: 120,
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            DishPhoto(dish),
                            Positioned(
                              top: 0,
                              right: 0,
                              child: Transform.scale(
                                scale: 0.8,
                                child: SaveButton(dish: dish, store: store),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    CartStepper(dish: dish, store: store),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class DishCard extends StatelessWidget {
  const DishCard({super.key, required this.dish, required this.store});

  final Dish dish;
  final Store store;

  @override
  Widget build(BuildContext context) => Pressable(
    child: Card(
      child: InkWell(
        onTap: () => showDish(context, dish, store),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Stack(
                fit: StackFit.expand,
                children: [
                  DishPhoto(dish),
                  Positioned(
                    top: 8,
                    right: 8,
                    child: SaveButton(dish: dish, store: store),
                  ),
                  if (dish.available)
                    Positioned(
                      right: 8,
                      bottom: 8,
                      child: CartStepper(dish: dish, store: store),
                    ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      VegMark(dish.veg),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          dish.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 18,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '₹${dish.price}',
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 18,
                          color: chilli,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    dish.available ? dish.description : 'Sold out today',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: dish.available ? soft : chilli,
                      fontSize: 14.5,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class Pressable extends StatefulWidget {
  const Pressable({super.key, required this.child});

  final Widget child;

  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _down = false;
  bool _hover = false;

  @override
  Widget build(BuildContext context) => MouseRegion(
    onEnter: (_) => setState(() => _hover = true),
    onExit: (_) => setState(() => _hover = false),
    child: Listener(
      onPointerDown: (_) => setState(() => _down = true),
      onPointerUp: (_) => setState(() => _down = false),
      onPointerCancel: (_) => setState(() => _down = false),
      child: AnimatedScale(
        scale: _down
            ? 0.97
            : _hover
            ? 1.02
            : 1,
        duration: const Duration(milliseconds: 130),
        child: widget.child,
      ),
    ),
  );
}

class DishPhoto extends StatelessWidget {
  const DishPhoto(this.dish, {super.key, this.full = false});

  final Dish dish;
  final bool full;

  @override
  Widget build(BuildContext context) {
    const fallback = ColoredBox(
      color: wash,
      child: Center(
        child: Icon(Icons.restaurant_rounded, size: 40, color: soft),
      ),
    );
    if (dish.image.isEmpty) return fallback;
    final image = Image.network(
      imageUrl(full ? dish.image : thumbPath(dish.image)),
      fit: BoxFit.cover,
      semanticLabel: dish.name,
      // Decode at screen size, not the photo's full size.
      cacheWidth: full ? 1000 : 500,
      frameBuilder: (_, child, frame, sync) => sync
          ? child
          : ColoredBox(
              color: wash,
              child: AnimatedOpacity(
                opacity: frame == null ? 0 : 1,
                duration: const Duration(milliseconds: 250),
                child: child,
              ),
            ),
      // Lets the web build show photos from a server without CORS headers.
      webHtmlElementStrategy: WebHtmlElementStrategy.fallback,
      // A new photo may not have a small copy yet.
      errorBuilder: (_, _, _) => full
          ? fallback
          : Image.network(
              imageUrl(dish.image),
              fit: BoxFit.cover,
              cacheWidth: 500,
              errorBuilder: (_, _, _) => fallback,
            ),
    );
    return dish.available ? image : Opacity(opacity: 0.45, child: image);
  }
}

void showDish(BuildContext context, Dish dish, Store store) {
  final whatsapp = store.settings.whatsapp;
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    showDragHandle: true,
    constraints: const BoxConstraints(maxWidth: 640),
    builder: (context) => DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.85,
      maxChildSize: 1,
      builder: (context, controller) => ListView(
        controller: controller,
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 32),
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: AspectRatio(
              aspectRatio: 4 / 3,
              child: DishPhoto(dish, full: true),
            ),
          ),
          Heading(dish.name),
          Row(
            children: [
              VegMark(dish.veg),
              const SizedBox(width: 6),
              Text(dish.veg ? 'Vegetarian' : 'Non-vegetarian'),
              const SizedBox(width: 12),
              if (dish.spice > 0)
                Text('🌶' * dish.spice.clamp(0, 3), semanticsLabel: 'Spicy'),
              const Spacer(),
              SaveButton(dish: dish, store: store),
            ],
          ),
          Text(
            '₹${dish.price}${dish.available ? '' : '  ·  Sold out today'}',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: dish.available ? ink : chilli,
            ),
          ),
          const SizedBox(height: 12),
          Align(
            alignment: Alignment.centerLeft,
            child: CartStepper(dish: dish, store: store),
          ),
          const SizedBox(height: 12),
          Text(dish.description),
          for (final (title, text) in [
            ('About this dish', dish.story),
            ('Ingredients', dish.ingredients),
            ('Allergens', dish.allergens),
            ('Serving', dish.serving),
          ])
            if (text.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text(text),
            ],
          if (whatsapp.isNotEmpty) ...[
            const SizedBox(height: 20),
            FilledButton.icon(
              icon: const Icon(Icons.chat_rounded),
              label: const Text('Ask on WhatsApp'),
              onPressed: () => openLink(
                context,
                Uri.https('wa.me', '/$whatsapp', {
                  'text': 'Hello, I have a question about ${dish.name}.',
                }),
              ),
            ),
          ],
        ],
      ),
    ),
  );
}

/// Hands a link to the phone's browser, dialler or maps app.
Future<void> openLink(BuildContext context, Uri uri) async {
  final messenger = ScaffoldMessenger.of(context);
  var opened = false;
  try {
    opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {}
  if (!opened) {
    messenger.showSnackBar(
      const SnackBar(content: Text('Could not open this on your device.')),
    );
  }
}

/// The green or red square used on Indian menus.
class VegMark extends StatelessWidget {
  const VegMark(this.veg, {super.key});

  final bool veg;

  @override
  Widget build(BuildContext context) {
    final color = veg ? const Color(0xFF156B36) : chilli;
    return Semantics(
      label: veg ? 'Vegetarian' : 'Non-vegetarian',
      child: Container(
        width: 16,
        height: 16,
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(border: Border.all(color: color, width: 1.5)),
        child: DecoratedBox(
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
      ),
    );
  }
}

/// Listens on its own, so it also updates inside the dish sheet.
class SaveButton extends StatelessWidget {
  const SaveButton({super.key, required this.dish, required this.store});

  final Dish dish;
  final Store store;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) {
      final on = store.saved.contains(dish.id);
      return IconButton.filled(
        tooltip: on ? 'Remove from saved' : 'Save dish',
        style: IconButton.styleFrom(
          backgroundColor: Colors.white,
          foregroundColor: chilli,
        ),
        onPressed: () => store.toggleSaved(dish.id),
        icon: AnimatedSwitcher(
          duration: const Duration(milliseconds: 250),
          transitionBuilder: (child, a) =>
              ScaleTransition(scale: a, child: child),
          child: Icon(
            on ? Icons.favorite_rounded : Icons.favorite_border_rounded,
            key: ValueKey(on),
          ),
        ),
      );
    },
  );
}

/// Round photo shortcuts into each part of the menu.
class CategoryRow extends StatelessWidget {
  const CategoryRow({super.key, required this.dishes, required this.onTap});

  final List<Dish> dishes;
  final ValueChanged<String> onTap;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final e in categoryLabels.entries)
          if (dishes.where((d) => d.category == e.key).firstOrNull
              case final dish?)
            InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: () => onTap(e.key),
              child: SizedBox(
                width: 96,
                child: Column(
                  children: [
                    ClipOval(
                      child: SizedBox.square(
                        dimension: 76,
                        child: ExcludeSemantics(child: DishPhoto(dish)),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      e.value,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
      ],
    ),
  );
}

/// Grey cards in the shape of the menu, pulsing while it loads.
class SkeletonGrid extends StatefulWidget {
  const SkeletonGrid({super.key});

  @override
  State<SkeletonGrid> createState() => _SkeletonGridState();
}

class _SkeletonGridState extends State<SkeletonGrid>
    with SingleTickerProviderStateMixin {
  late final _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat();

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  Widget _bar(double width) => Container(
    width: width,
    height: 14,
    margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
    decoration: BoxDecoration(
      color: line,
      borderRadius: BorderRadius.circular(8),
    ),
  );

  @override
  Widget build(BuildContext context) => SliverPadding(
    padding: const EdgeInsets.only(top: 16),
    sliver: SliverGrid.builder(
      itemCount: 6,
      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 380,
        mainAxisSpacing: 16,
        crossAxisSpacing: 16,
        mainAxisExtent: 270,
      ),
      itemBuilder: (context, _) => AnimatedBuilder(
        animation: _pulse,
        builder: (context, child) => ShaderMask(
          blendMode: BlendMode.srcATop,
          shaderCallback: (box) => LinearGradient(
            begin: Alignment(-3 + 4 * _pulse.value, -0.3),
            end: Alignment(-1 + 4 * _pulse.value, 0.3),
            colors: const [
              Color(0x00FFFFFF),
              Color(0xE6FFFFFF),
              Color(0x00FFFFFF),
            ],
          ).createShader(box),
          child: child,
        ),
        child: Card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Expanded(
                child: ColoredBox(color: wash, child: SizedBox.expand()),
              ),
              const SizedBox(height: 12),
              _bar(180),
              _bar(240),
            ],
          ),
        ),
      ),
    ),
  );
}

/// The end of Home: the other pages as tiles, with the small print under them.
class MoreLinks extends StatelessWidget {
  const MoreLinks({super.key, required this.store});

  final Store store;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const Heading('Good to know'),
      for (final row in const [
        [
          ('About', 'Our kitchen', Icons.soup_kitchen_rounded),
          ('Gallery', 'Food photos', Icons.photo_library_rounded),
        ],
        [
          ('Questions', 'Quick answers', Icons.help_outline_rounded),
          ('Allergens', 'Dish by dish', Icons.spa_rounded),
        ],
        [('Group dining', 'Up to 50 guests', Icons.groups_rounded)],
      ])
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Row(
            spacing: 10,
            children: [
              for (final (title, hint, icon) in row)
                Expanded(
                  child: Card(
                    margin: EdgeInsets.zero,
                    clipBehavior: Clip.antiAlias,
                    child: InkWell(
                      onTap: () => openInfo(context, title, store),
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          spacing: 12,
                          children: [
                            CircleAvatar(
                              backgroundColor: wash,
                              foregroundColor: indigo,
                              child: Icon(icon),
                            ),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    title,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  Text(
                                    hint,
                                    style: const TextStyle(
                                      fontSize: 13,
                                      color: soft,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      Wrap(
        alignment: WrapAlignment.center,
        children: [
          for (final title in const ['Privacy', 'Terms', 'Refunds'])
            TextButton(
              style: TextButton.styleFrom(foregroundColor: soft),
              onPressed: () => openInfo(context, title, store),
              child: Text(title),
            ),
        ],
      ),
      if (store.settings.fssai.isNotEmpty)
        Text(
          'FSSAI licence ${store.settings.fssai}',
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 13, color: soft),
        ),
    ],
  );
}

/// A small progress ring that fits inside a button.
class Spinner extends StatelessWidget {
  const Spinner({super.key});

  @override
  Widget build(BuildContext context) => const SizedBox.square(
    dimension: 18,
    child: CircularProgressIndicator(strokeWidth: 2.5),
  );
}

/// Runs an action once, keeping its button disabled until it finishes.
class Busy extends StatefulWidget {
  const Busy({super.key, required this.run, required this.builder});

  final Future<void> Function() run;
  final Widget Function(VoidCallback? onPressed, bool busy) builder;

  @override
  State<Busy> createState() => _BusyState();
}

class _BusyState extends State<Busy> {
  bool _busy = false;

  Future<void> _go() async {
    setState(() => _busy = true);
    try {
      await widget.run();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) =>
      widget.builder(_busy ? null : _go, _busy);
}

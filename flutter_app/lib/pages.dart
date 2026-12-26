/// Home, menu and dish details.
library;

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'data.dart';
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
                leading: const Icon(Icons.wifi_off),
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
          const SliverToBoxAdapter(child: SizedBox(height: 32)),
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
        style: const TextStyle(fontFamily: display, fontSize: 26),
      ),
    ),
  );
}

class HomePage extends StatelessWidget {
  const HomePage({super.key, required this.store, required this.onNavigate});

  final Store store;
  final ValueChanged<int> onNavigate;

  @override
  Widget build(BuildContext context) {
    final s = store.settings;
    final popular = store.dishes.where((d) => d.popular).toList();
    final special = store.dishes.where((d) => d.id == s.special).firstOrNull;
    final open = isOpenNow(s.openTime, s.closeTime);

    return AppPage(
      store: store,
      slivers: [
        SliverToBoxAdapter(
          child: Container(
            margin: const EdgeInsets.only(top: 16),
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: indigo,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (s.openTime.isNotEmpty)
                  Text(
                    open
                        ? 'Open now · closes ${s.closeTime}'
                        : 'Closed · opens ${s.openTime}',
                    style: const TextStyle(
                      color: marigold,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                const SizedBox(height: 8),
                Text(
                  s.tagline.isEmpty ? s.name : s.tagline,
                  style: const TextStyle(
                    fontFamily: display,
                    color: Colors.white,
                    fontSize: 34,
                    height: 1.15,
                  ),
                ),
                const SizedBox(height: 20),
                Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: [
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: marigold,
                        foregroundColor: ink,
                      ),
                      onPressed: () => onNavigate(1),
                      child: const Text('See the menu'),
                    ),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        side: const BorderSide(color: Colors.white54),
                        minimumSize: const Size(48, 48),
                      ),
                      onPressed: () => onNavigate(2),
                      child: const Text('Book a table'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        if (store.loading)
          const SliverToBoxAdapter(
            child: Padding(
              padding: EdgeInsets.all(48),
              child: Center(child: CircularProgressIndicator()),
            ),
          ),
        if (special != null) ...[
          const SliverToBoxAdapter(child: Heading("Today's special")),
          DishGrid(dishes: [special], store: store),
        ],
        if (popular.isNotEmpty) ...[
          const SliverToBoxAdapter(child: Heading('Popular dishes')),
          DishGrid(dishes: popular, store: store),
        ],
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
  String? _category;

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final shown = [
      for (final d in widget.store.dishes)
        if ((_category == null || d.category == _category) &&
            (q.isEmpty ||
                '${d.name} ${d.description}'.toLowerCase().contains(q)))
          d,
    ];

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
                  prefixIcon: Icon(Icons.search),
                ),
                textInputAction: TextInputAction.search,
                onChanged: (v) => setState(() => _query = v),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 4,
                children: [
                  for (final (id, label) in [
                    (null, 'Everything'),
                    for (final e in categoryLabels.entries) (e.key, e.value),
                  ])
                    ChoiceChip(
                      label: Text(label),
                      selected: _category == id,
                      onSelected: (_) => setState(() => _category = id),
                    ),
                ],
              ),
              const SizedBox(height: 16),
            ],
          ),
        ),
        if (widget.store.loading)
          const SliverToBoxAdapter(
            child: Center(child: CircularProgressIndicator()),
          )
        else if (shown.isEmpty)
          const SliverToBoxAdapter(
            child: Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: Text('No dishes found.')),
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
  Widget build(BuildContext context) => SliverGrid.builder(
    itemCount: dishes.length,
    gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
      maxCrossAxisExtent: 380,
      mainAxisSpacing: 16,
      crossAxisSpacing: 16,
      // Taller when the user has large text switched on.
      mainAxisExtent:
          180 + MediaQuery.textScalerOf(context).scale(130).toDouble(),
    ),
    itemBuilder: (context, i) => DishCard(dish: dishes[i], store: store),
  );
}

class DishCard extends StatelessWidget {
  const DishCard({super.key, required this.dish, required this.store});

  final Dish dish;
  final Store store;

  @override
  Widget build(BuildContext context) => Card(
    child: InkWell(
      onTap: () => showDish(context, dish, store),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(child: DishPhoto(dish)),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        dish.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 16,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '₹${dish.price}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 16,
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
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

class DishPhoto extends StatelessWidget {
  const DishPhoto(this.dish, {super.key});

  final Dish dish;

  @override
  Widget build(BuildContext context) {
    const fallback = ColoredBox(
      color: wash,
      child: Center(child: Icon(Icons.restaurant, size: 40, color: soft)),
    );
    if (dish.image.isEmpty) return fallback;
    final image = Image.network(
      imageUrl(dish.image),
      fit: BoxFit.cover,
      semanticLabel: dish.name,
      // Lets the web build show photos from a server without CORS headers.
      webHtmlElementStrategy: WebHtmlElementStrategy.fallback,
      errorBuilder: (_, _, _) => fallback,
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
            child: AspectRatio(aspectRatio: 4 / 3, child: DishPhoto(dish)),
          ),
          Heading(dish.name),
          Text(
            '₹${dish.price}${dish.available ? '' : '  ·  Sold out today'}',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: dish.available ? ink : chilli,
            ),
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
              icon: const Icon(Icons.chat),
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

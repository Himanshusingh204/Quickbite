/// The website's information pages, shown inside the app.
/// The wording follows src/pages/About, Info, More and Policies on the website.
library;

import 'package:material_ui/material_ui.dart';

import 'data.dart';
import 'pages.dart';
import 'theme.dart';

const infoTitles = [
  'About',
  'Gallery',
  'Questions',
  'Allergens',
  'Group dining',
  'Privacy',
  'Terms',
  'Refunds',
];

void openInfo(BuildContext context, String title, Store store) =>
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => InfoPage(title: title, store: store),
      ),
    );

const _gallery = [
  ('jharokha', 'Carved sandstone balconies at Mehrangarh'),
  ('courtyard', 'Palace courtyard inside the fort'),
  ('arch', 'A fort gateway framing the city'),
  ('chillies', 'Red chillies drying'),
  ('thali', 'A thali with breads and curries'),
  ('naan', 'Bread from the tandoor'),
  ('samosa', 'Fresh samosas'),
  ('vadapav', 'Vada pav with chutneys'),
];

class InfoPage extends StatelessWidget {
  const InfoPage({super.key, required this.title, required this.store});

  final String title;
  final Store store;

  /// Heading and text pairs.
  List<(String, String)> _sections(Settings s) => switch (title) {
    'About' => [
      (
        'A neighbourhood kitchen in Sardarpura',
        'We cook the food you order when you order it, in the blue city we call home.',
      ),
      (
        'The tawa and the steamer',
        'South Indian plates come off a hot griddle and out of the steamer: dosas, idlis and vadas with sambar and chutneys.',
      ),
      (
        'The pot and the flame',
        'Curries are built from onion, tomato and whole spices, and dal is given the time it needs.',
      ),
      (
        'The wok and the counter',
        'For quick cravings there are noodles, momos, rolls and chaat.',
      ),
    ],
    'Questions' => [
      (
        'Is a table request a confirmed booking?',
        'No. We phone you to confirm. Please wait for that call before you set out with a large group.',
      ),
      (
        'How large a group can you seat?',
        'You can request a table for 1 to 50 guests. For more than 50, send us a message.',
      ),
      (
        'Do you serve vegetarian food?',
        'Yes. Each dish carries a mark, and the menu has a vegetarian-only filter.',
      ),
      (
        'Can you make a dish less spicy?',
        'Tell us when you order. The menu shows the usual spice level of each dish.',
      ),
      (
        'I have an allergy. What should I do?',
        'Tell the staff before you order. Our kitchen uses dairy, nuts and wheat, so we cannot promise any dish is free of them.',
      ),
      if (s.hours.isNotEmpty) ('When are you open?', '${s.hours}.'),
      (
        'Can I order in the app?',
        'At our tables, yes: scan the QR code on your table and send your order to the kitchen. Pay at the counter. We do not deliver.',
      ),
    ],
    'Group dining' => [
      (
        'Up to 50 guests',
        'Send a table request with your date, time and number of guests. Use the note to mention a birthday, children\'s seating or dishes you want ready.',
      ),
      (
        'More than 50',
        'Send us a message and we will call to talk through what is possible.',
      ),
    ],
    'Privacy' => [
      (
        'What you send us',
        'With a table request or message we receive your name, phone number and what you type. It is saved so we can call you back. Staff with permission to handle bookings can see it.',
      ),
      (
        'Table orders and ratings',
        'An order saves your mobile number (so staff can confirm it; removed once you pay or cancel), the table, the dishes and your note. A rating you leave after paying can be shown to other guests, without your name.',
      ),
      (
        'Kept on your phone',
        'Saved dishes, your table and recent orders, and a copy of the menu. Removing the app removes them.',
      ),
      (
        'Camera',
        'Used only while you scan a table code. No picture is saved or sent.',
      ),
      (
        'How long we keep it',
        'Until the owner deletes it. To have your details removed, phone us or send a message.',
      ),
    ],
    'Terms' => [
      (
        'Menu and prices',
        'Dishes, prices and availability can change without notice. The price on the day, at the restaurant, is the one that applies.',
      ),
      (
        'Table requests',
        'A request sent through this app is not a booking until we confirm it by phone. Please tell us if your plans change.',
      ),
      (
        'Photographs',
        'Photos illustrate the kind of food we serve. A dish on your plate may look different.',
      ),
      (
        'Fair use',
        'Do not send false requests, automated submissions or attempts to break into the service.',
      ),
    ],
    'Refunds' => [
      (
        'Paying',
        'You pay at the counter after your meal, in cash, UPI or card.',
      ),
      (
        'A wrong or missing dish',
        'Tell the staff at your table before you pay, so the bill can be put right.',
      ),
      (
        'After you have paid',
        'Speak to us at the counter, or send a message from the Visit screen with the date and your table number.',
      ),
    ],
    _ => [],
  };

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: ListenableBuilder(
      listenable: store,
      builder: (context, _) => AppPage(
        store: store,
        maxWidth: 720,
        slivers: [
          const SliverToBoxAdapter(child: SizedBox(height: 16)),
          if (title == 'Gallery')
            ..._photos(context)
          else if (title == 'Allergens')
            _allergens(context)
          else
            SliverList.list(
              children: [
                for (final (i, (head, text)) in _sections(
                  store.settings,
                ).indexed)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Rise(order: i, child: _card(head, text)),
                  ),
              ],
            ),
        ],
      ),
    ),
  );

  Widget _card(String head, String text) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            head,
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 6),
          Text(text),
        ],
      ),
    ),
  );

  // Live from the menu, so a change in the dashboard shows here too.
  Widget _allergens(BuildContext context) => SliverList.list(
    children: [
      const Text(
        'Our kitchen handles dairy, nuts, wheat and soy, so no dish can be '
        'promised free of them. Tell us about any allergy before you order.',
        style: TextStyle(color: chilli, fontWeight: FontWeight.w700),
      ),
      for (final c in categoryLabels.entries)
        if (store.dishes.any((d) => d.category == c.key)) ...[
          Heading(c.value),
          for (final d in store.dishes.where((d) => d.category == c.key))
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(d.name),
              subtitle: Text(
                d.allergens.isEmpty ? 'Ask our staff' : d.allergens,
              ),
              onTap: () => showDish(context, d, store),
            ),
        ],
    ],
  );

  List<Widget> _photos(BuildContext context) => [
    SliverGrid.builder(
      itemCount: _gallery.length,
      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 240,
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
      ),
      itemBuilder: (context, i) {
        final (name, alt) = _gallery[i];
        return ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: InkWell(
            onTap: () => showDialog<void>(
              context: context,
              builder: (context) => Dialog(
                clipBehavior: Clip.antiAlias,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Flexible(
                      child: InteractiveViewer(
                        child: Image.network(
                          imageUrl('/photos/gallery/$name.jpg'),
                          semanticLabel: alt,
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: Text(alt),
                    ),
                  ],
                ),
              ),
            ),
            child: Image.network(
              imageUrl('/photos/gallery/thumbs/$name.jpg'),
              fit: BoxFit.cover,
              semanticLabel: alt,
              errorBuilder: (_, _, _) => const ColoredBox(color: wash),
            ),
          ),
        );
      },
    ),
    SliverToBoxAdapter(
      child: TextButton(
        onPressed: () => openLink(context, webPage('/credits')),
        child: const Text('Photo credits'),
      ),
    ),
  ];
}

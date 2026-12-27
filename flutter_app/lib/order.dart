/// Ordering from the table: scan its QR code, fill the cart, follow the order.
/// Orders go to the same server as the website's, so the kitchen sees one queue.
library;

import 'dart:async';
import 'dart:math';

import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform;
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import 'data.dart';
import 'pages.dart';
import 'theme.dart';

/// The secret in a table card: a link such as https://site/order?t=abc, or the
/// code on its own. Only the code is kept, so a strange QR code can never make
/// the app talk to another server.
String? tableToken(String scanned) {
  final text = scanned.trim();
  final token = Uri.tryParse(text)?.queryParameters['t'] ?? text;
  return RegExp(r'^[A-Za-z0-9_-]{8,128}$').hasMatch(token) ? token : null;
}

String _newKey() {
  final r = Random.secure();
  return List.generate(
    16,
    (_) => r.nextInt(256).toRadixString(16).padLeft(2, '0'),
  ).join();
}

class OrderPage extends StatefulWidget {
  const OrderPage({super.key, required this.store});

  final Store store;

  @override
  State<OrderPage> createState() => _OrderPageState();
}

class _OrderPageState extends State<OrderPage> {
  final _note = TextEditingController();
  final _phone = TextEditingController();
  bool _busy = false;
  // Why the last send failed, shown in the cart so it never covers the button.
  String? _sendError;
  // Sent with the order, so a second tap or retry can never make two.
  String? _key;
  String _keyFor = '';

  Store get store => widget.store;

  @override
  void dispose() {
    _note.dispose();
    _phone.dispose();
    super.dispose();
  }

  void _say(String message) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));

  Future<void> _join(String? scanned) async {
    if (scanned == null) return;
    final token = tableToken(scanned);
    if (token == null) return _say('That is not a table code.');
    try {
      await store.joinTable(token);
    } on ApiError catch (e) {
      if (mounted) _say(e.message);
    }
  }

  Future<void> _scan() async {
    final code = await Navigator.of(context)
        .push<String>(MaterialPageRoute(builder: (_) => const ScanPage()));
    if (mounted) await _join(code);
  }

  Future<void> _type() async {
    var text = '';
    final code = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Table code'),
        content: TextField(
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Code or link from the table card',
          ),
          onChanged: (v) => text = v,
          onSubmitted: (v) => Navigator.pop(context, v),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, text),
            child: const Text('Use code'),
          ),
        ],
      ),
    );
    if (mounted) await _join(code);
  }

  Future<void> _send(List<(Dish, int)> lines, num total) async {
    final note = _note.text.trim();
    final phone = _phone.text.trim();
    if (phone.replaceAll(RegExp(r'\D'), '').length < 10) {
      setState(() => _sendError = 'Enter your 10-digit mobile number.');
      return;
    }
    final signature = '${[for (final (d, q) in lines) '${d.id}x$q']}|$note';
    if (signature != _keyFor) {
      _keyFor = signature;
      _key = _newKey();
    }
    setState(() {
      _busy = true;
      _sendError = null;
    });
    try {
      await store.placeOrder(
        lines,
        note: note,
        phone: phone,
        expect: total,
        key: _key!,
      );
      _note.clear();
      _keyFor = '';
      if (mounted) _say('Sent to the kitchen.');
    } on ApiError catch (e) {
      if (mounted) setState(() => _sendError = e.message);
      await store.refresh();
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _call(String kind, String label) async {
    try {
      await store.post('/tables/${store.tableCode}/call', {'kind': kind});
      if (mounted) _say('$label: our staff have been told.');
    } on ApiError catch (e) {
      if (mounted) _say(e.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final lines = store.cartLines;
    final total = lines.fold<num>(0, (sum, l) => sum + l.$1.price * l.$2);
    final count = lines.fold<int>(0, (sum, l) => sum + l.$2);
    final seated = store.tableName != null;

    return Column(
      children: [
        Expanded(
          child: AppPage(
            store: store,
            maxWidth: 720,
            slivers: [
              SliverToBoxAdapter(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (!seated) _welcome() else ..._table(),
                    for (final order in store.orders)
                      OrderCard(
                        key: ValueKey(order.code),
                        store: store,
                        order: order,
                      ),
                    if (seated) const Heading('Add dishes'),
                  ],
                ),
              ),
              if (seated)
                SliverList.builder(
                  itemCount: store.dishes.length,
                  itemBuilder: (context, i) =>
                      _dishRow(context, store.dishes[i]),
                ),
            ],
          ),
        ),
        // Slides up once there is something to send.
        AnimatedSize(
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOutCubic,
          child: seated && lines.isNotEmpty
              ? _cartBar(lines, total, count)
              : const SizedBox(width: double.infinity),
        ),
      ],
    );
  }

  Widget _welcome() => Rise(
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Icon(Icons.qr_code_scanner_rounded, size: 88, color: indigo),
          const Heading('Order from your table'),
          const Text(
            'Scan the QR code on your table, add your dishes and send them '
            'to the kitchen. Pay at the counter when you finish.',
          ),
          const SizedBox(height: 20),
          if (store.joining)
            const Column(
              spacing: 12,
              children: [Spinner(), Text('Finding your table…')],
            )
          else if (scannerSupported) ...[
            FilledButton.icon(
              icon: const Icon(Icons.qr_code_scanner_rounded),
              label: const Text('Scan table QR code'),
              onPressed: _scan,
            ),
            const SizedBox(height: 8),
          ],
          if (!store.joining)
            TextButton(
              onPressed: _type,
              child: const Text('Enter the code instead'),
            ),
        ],
      ),
    ),
  );

  List<Widget> _table() => [
    Row(
      children: [
        Expanded(child: Heading('Table ${store.tableName}')),
        TextButton(
          onPressed: store.leaveTable,
          child: const Text('Leave table'),
        ),
      ],
    ),
    if (store.blocked != null)
      Text(store.blocked!, style: const TextStyle(color: chilli)),
    Row(
      spacing: 8,
      children: [
        for (final (kind, label, icon) in const [
          ('waiter', 'Call a waiter', Icons.room_service_rounded),
          ('water', 'Bring water', Icons.water_drop_rounded),
          ('bill', 'Bring the bill', Icons.receipt_long_rounded),
        ])
          Expanded(
            child: Busy(
              run: () => _call(kind, label),
              builder: (onPressed, busy) => OutlinedButton(
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
                onPressed: onPressed,
                child: Column(
                  spacing: 6,
                  children: [
                    busy ? const Spinner() : Icon(icon),
                    Text(
                      label,
                      textAlign: TextAlign.center,
                      style: const TextStyle(fontSize: 13),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    ),
    const SizedBox(height: 12),
  ];

  Widget _dishRow(BuildContext context, Dish d) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: DishRow(dish: d, store: store),
  );

  Widget _cartBar(List<(Dish, int)> lines, num total, int count) => Material(
    color: Colors.white,
    elevation: 8,
    child: Padding(
      padding: pagePadding(MediaQuery.sizeOf(context).width, 720).add(
        EdgeInsets.fromLTRB(
          0,
          10,
          0,
          10 + MediaQuery.paddingOf(context).bottom,
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _note,
            maxLength: 200,
            decoration: const InputDecoration(
              isDense: true,
              counterText: '',
              labelText: 'Note for the kitchen',
            ),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _phone,
            onChanged: (_) {
              if (_sendError != null) setState(() => _sendError = null);
            },
            maxLength: 14,
            keyboardType: TextInputType.phone,
            autofillHints: const [AutofillHints.telephoneNumber],
            decoration: InputDecoration(
              isDense: true,
              counterText: '',
              labelText: 'Your mobile number',
              errorText: _sendError,
              errorMaxLines: 3,
              helperText: 'Staff may call to confirm. Removed after you pay.',
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 200),
                  child: Text(
                    '$count ${count == 1 ? 'item' : 'items'} · ₹$total',
                    key: ValueKey('$count-$total'),
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
              FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: marigold,
                  foregroundColor: ink,
                ),
                onPressed: _busy || store.blocked != null
                    ? null
                    : () => _send(lines, total),
                child: _busy ? const Spinner() : const Text('Send order'),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

/// "Add", or minus and plus once the dish is in the cart.
class CartStepper extends StatelessWidget {
  const CartStepper({super.key, required this.dish, required this.store});

  final Dish dish;
  final Store store;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) {
      if (!dish.available) {
        return const Text('Sold out', style: TextStyle(color: chilli));
      }
      final qty = store.cart[dish.id] ?? 0;
      Widget step(IconData icon, String tooltip, int by) => IconButton(
        tooltip: tooltip,
        visualDensity: VisualDensity.compact,
        color: Colors.white,
        iconSize: 20,
        onPressed: () => store.changeQty(dish.id, by),
        icon: Icon(icon),
      );
      return Material(
        color: qty == 0 ? Colors.white : chilli,
        elevation: 2,
        shape: StadiumBorder(side: BorderSide(color: qty == 0 ? line : chilli)),
        clipBehavior: Clip.antiAlias,
        child: AnimatedSize(
          duration: const Duration(milliseconds: 180),
          child: qty == 0
              ? InkWell(
                  onTap: () => store.changeQty(dish.id, 1),
                  child: const SizedBox(
                    width: 112,
                    height: 40,
                    child: Center(
                      child: Text(
                        'Add +',
                        textScaler: TextScaler.noScaling,
                        style: TextStyle(
                          color: chilli,
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
                )
              : SizedBox(
                  width: 112,
                  height: 40,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      step(Icons.remove_rounded, 'One less ${dish.name}', -1),
                      Text(
                        '$qty',
                        textScaler: TextScaler.noScaling,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      step(Icons.add_rounded, 'One more ${dish.name}', 1),
                    ],
                  ),
                ),
        ),
      );
    },
  );
}

const _steps = [
  ('new', 'Sent'),
  ('preparing', 'Cooking'),
  ('ready', 'Ready'),
  ('served', 'Served'),
  ('paid', 'Paid'),
];

class OrderCard extends StatelessWidget {
  const OrderCard({super.key, required this.store, required this.order});

  final Store store;
  final TableOrder order;

  Future<void> _rate(BuildContext context, int rating) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      await store.post('/orders/${order.code}/review', {
        'rating': rating,
        'review': '',
      });
      await store.refreshOrders();
    } on ApiError catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  Future<void> _cancel(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cancel this order?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Keep order'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Cancel order'),
          ),
        ],
      ),
    );
    if (yes != true) return;
    try {
      await store.post('/orders/${order.code}/cancel', {});
      await store.refreshOrders();
    } on ApiError catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final at = _steps.indexWhere((s) => s.$1 == order.status);
    final cancelled = order.status == 'cancelled';
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                [
                  'Order ${order.id}',
                  if (order.table.isNotEmpty) 'Table ${order.table}',
                  '₹${order.total}',
                ].join(' · '),
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              if (cancelled)
                Text(
                  order.reason.isEmpty
                      ? 'This order was cancelled. Please ask our staff.'
                      : order.reason.startsWith('Cancelled')
                      ? order.reason
                      : 'Cancelled: ${order.reason}',
                  style: const TextStyle(color: chilli),
                )
              else ...[
                TweenAnimationBuilder<double>(
                  tween: Tween(end: (at + 1) / _steps.length),
                  duration: const Duration(milliseconds: 500),
                  builder: (context, value, _) => LinearProgressIndicator(
                    value: value,
                    minHeight: 8,
                    color: const Color(0xFF156B36),
                    backgroundColor: wash,
                    borderRadius: BorderRadius.circular(8),
                  ),
                ),
                const SizedBox(height: 6),
                Text(at < 0 ? order.status : _steps[at].$2),
              ],
              const SizedBox(height: 8),
              Text(order.items),
              if (order.status == 'paid')
                order.rating > 0
                    ? const Text('Thank you for rating your meal.')
                    : Wrap(
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          const Text('Rate your meal '),
                          for (var n = 1; n <= 5; n++)
                            IconButton(
                              tooltip: '$n stars',
                              icon: const Icon(Icons.star_outline_rounded),
                              color: marigold,
                              onPressed: () => _rate(context, n),
                            ),
                        ],
                      ),
              if (order.status == 'new')
                Busy(
                  run: () => _cancel(context),
                  builder: (onPressed, busy) => TextButton.icon(
                    onPressed: onPressed,
                    icon: busy
                        ? const Spinner()
                        : const Icon(Icons.close_rounded),
                    label: const Text('Cancel order'),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The camera plugin covers phones, browsers and Macs, not Windows or Linux.
bool get scannerSupported =>
    isWeb ||
    const {
      TargetPlatform.android,
      TargetPlatform.iOS,
      TargetPlatform.macOS,
    }.contains(defaultTargetPlatform);

class ScanPage extends StatefulWidget {
  const ScanPage({super.key});

  @override
  State<ScanPage> createState() => _ScanPageState();
}

class _ScanPageState extends State<ScanPage> {
  bool _done = false;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Scan table code')),
    body: MobileScanner(
      onDetect: (capture) {
        final value = capture.barcodes.firstOrNull?.rawValue;
        if (_done || value == null) return;
        _done = true;
        Navigator.pop(context, value);
      },
      errorBuilder: (context, error) => const Center(
        child: Padding(
          padding: EdgeInsets.all(32),
          child: Text(
            'The camera is not available. Allow camera access, or go back '
            'and enter the code instead.',
            textAlign: TextAlign.center,
          ),
        ),
      ),
    ),
  );
}

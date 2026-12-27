/// Everything that talks to the website's server. The app holds no menu of its
/// own, so whatever the owner changes in the dashboard shows up here.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

const _apiUrl = String.fromEnvironment('API_URL');
const phoneTel = String.fromEnvironment('PHONE_TEL');
const privacyUrl = String.fromEnvironment('PRIVACY_URL');

/// Set with --dart-define=API_URL=https://your-site/api for a real build.
String get apiUrl {
  if (_apiUrl.isNotEmpty) return _apiUrl;
  // The Android emulator reaches your computer at 10.0.2.2, not localhost.
  final host = !kIsWeb && defaultTargetPlatform == TargetPlatform.android
      ? '10.0.2.2'
      : 'localhost';
  return 'http://$host:3001/api';
}

const _webUrl = String.fromEnvironment('WEB_URL');

/// The website, for pages the app does not repeat (gallery, policies, FAQ).
/// In development it is Vite on port 5173; live, it shares the API's address.
Uri webPage(String path) {
  final api = Uri.parse(apiUrl);
  final base = _webUrl.isNotEmpty
      ? Uri.parse(_webUrl)
      : _apiUrl.isNotEmpty
      ? api
      : api.replace(port: 5173);
  return base.resolve(path);
}

/// Dish photos are stored as site paths such as /photos/x.jpg.
String imageUrl(String path) =>
    path.isEmpty ? '' : Uri.parse(apiUrl).resolve(path).toString();

/// The website's small copy of a dish photo, for cards and lists.
String thumbPath(String path) => path.replaceFirstMapped(
  RegExp(r'^/photos/([\w-]+\.jpg)$'),
  (m) => '/photos/thumbs/${m[1]}',
);

const categoryLabels = {
  'snacks': 'Snacks and tandoor',
  'main-course': 'Main course',
  'south-indian': 'South Indian',
  'chinese': 'Indo-Chinese',
  'fast-food': 'Fast food',
  'desserts': 'Sweets',
  'drinks': 'Drinks',
};

class Dish {
  Dish.fromJson(Map<String, dynamic> j)
    : id = '${j['id']}',
      name = '${j['name'] ?? ''}',
      category = '${j['category'] ?? ''}',
      price = (j['price'] as num?) ?? 0,
      description = '${j['description'] ?? ''}',
      image = '${j['image'] ?? ''}',
      story = '${j['story'] ?? ''}',
      ingredients = '${j['ingredients'] ?? ''}',
      allergens = '${j['allergens'] ?? ''}',
      serving = '${j['serving'] ?? ''}',
      popular = j['popular'] == true,
      veg = j['veg'] != false,
      spice = (j['spice'] as num?)?.toInt() ?? 0,
      available = j['available'] != false;

  final String id, name, category, description, image;
  final String story, ingredients, allergens, serving;
  final num price;
  final bool popular, available, veg;
  final int spice;
}

class Settings {
  Settings([Map<String, dynamic> j = const {}])
    : name = '${j['name'] ?? 'Jhatpat Bites'}',
      tagline = '${j['tagline'] ?? ''}',
      hours = '${j['hours'] ?? ''}',
      address = '${j['address'] ?? ''}',
      openTime = '${j['open_time'] ?? ''}',
      closeTime = '${j['close_time'] ?? ''}',
      special = '${j['special'] ?? ''}',
      whatsapp = '${j['whatsapp'] ?? ''}',
      fssai = '${j['fssai'] ?? ''}',
      weeklyOff = '${j['weekly_off'] ?? ''}',
      closedDates = '${j['closed_dates'] ?? ''}';

  final String name, tagline, hours, address;
  final String openTime, closeTime, special, whatsapp;
  final String weeklyOff, closedDates, fssai;

  /// The weekly day off (0 is Sunday) or a holiday, by India's calendar.
  bool closedToday([DateTime? at]) {
    final ist = (at ?? DateTime.now()).toUtc().add(
      const Duration(hours: 5, minutes: 30),
    );
    final today = '${ist.year}-${two(ist.month)}-${two(ist.day)}';
    return closedDates.split(',').any((d) => d.trim() == today) ||
        int.tryParse(weeklyOff) == ist.weekday % 7;
  }
}

/// Open/closed by the restaurant's clock (India), wherever the phone is.
bool isOpenNow(String open, String close, [DateTime? at]) {
  final ist = (at ?? DateTime.now()).toUtc().add(
    const Duration(hours: 5, minutes: 30),
  );
  final now = '${two(ist.hour)}:${two(ist.minute)}';
  final afterOpen = now.compareTo(open) >= 0;
  final beforeClose = now.compareTo(close) < 0;
  // Closing after midnight, e.g. 18:00 to 02:00.
  return open.compareTo(close) < 0
      ? afterOpen && beforeClose
      : afterOpen || beforeClose;
}

const isWeb = kIsWeb;

class TableOrder {
  TableOrder.fromJson(this.code, Map<String, dynamic> j)
    : id = '${j['id']}',
      status = '${j['status'] ?? ''}',
      total = (j['total'] as num?) ?? 0,
      reason = '${j['reason'] ?? ''}',
      table = '${j['table'] ?? ''}',
      rating = (j['rating'] as num?)?.toInt() ?? 0,
      items = [
        for (final i in (j['items'] as List? ?? []))
          '${i['qty']} × ${i['name']}',
      ].join('\n');

  final String code, id, status, reason, table, items;
  final num total;
  final int rating;

  String get signature => '$code|$status|$reason|$rating|$total';
}

/// "23:00" as "11:00 PM", the way the website writes it.
String to12h(String time) {
  final parts = time.split(':');
  final h = int.tryParse(parts.first);
  if (h == null || parts.length < 2) return time;
  return '${h % 12 == 0 ? 12 : h % 12}:${parts[1]} ${h < 12 ? 'AM' : 'PM'}';
}

String two(int n) => n.toString().padLeft(2, '0');

class Review {
  Review.fromJson(Map<String, dynamic> j)
    : rating = (j['rating'] as num?)?.toInt() ?? 0,
      text = '${j['review'] ?? ''}';

  final int rating;
  final String text;
}

class Store extends ChangeNotifier {
  Store([http.Client? client]) : _client = client ?? http.Client() {
    _loadSaved();
    _loadTable();
    _loadCache();
  }

  // ── Table ordering ──
  String? tableCode, tableName, blocked;
  final Map<String, int> cart = {};
  List<TableOrder> orders = [];
  List<String> _codes = [];

  /// Dishes in the cart that can still be made, with quantities.
  List<(Dish, int)> get cartLines => [
    for (final d in dishes)
      if (d.available && (cart[d.id] ?? 0) > 0) (d, cart[d.id]!),
  ];

  void changeQty(String id, int by) {
    final qty = ((cart[id] ?? 0) + by).clamp(0, 20);
    qty == 0 ? cart.remove(id) : cart[id] = qty;
    notifyListeners();
  }

  Future<dynamic> _get(String path) =>
      _send(_client.get(Uri.parse('$apiUrl$path')));

  bool joining = false;

  Future<void> joinTable(String code) async {
    final Map<String, dynamic> table;
    joining = true;
    notifyListeners();
    try {
      table = await _get('/tables/$code') as Map<String, dynamic>;
    } finally {
      joining = false;
      notifyListeners();
    }
    tableCode = code;
    tableName = '${table['name']}';
    blocked = table['blocked'] is String && table['blocked'] != ''
        ? table['blocked'] as String
        : null;
    notifyListeners();
    await _storeTable();
  }

  Future<void> leaveTable() async {
    tableCode = tableName = blocked = null;
    cart.clear();
    notifyListeners();
    await _storeTable();
  }

  Future<void> placeOrder(
    List<(Dish, int)> lines, {
    required String note,
    required String phone,
    required num expect,
    required String key,
  }) async {
    final reply = await post('/orders', {
      'table': tableCode!,
      'note': note,
      'phone': phone,
      'key': key,
      'expect': expect,
      'items': [
        for (final (d, q) in lines) {'id': d.id, 'qty': q},
      ],
    });
    _codes = ['${reply['code']}', ..._codes].take(8).toList();
    cart.clear();
    notifyListeners();
    await _storeTable();
    await refreshOrders();
  }

  Future<void> refreshOrders() async {
    final fresh = <TableOrder>[];
    for (final code in _codes) {
      try {
        fresh.add(
          TableOrder.fromJson(
            code,
            await _get('/orders/$code') as Map<String, dynamic>,
          ),
        );
      } catch (_) {
        // Keep what was shown last if the connection drops.
        fresh.addAll(orders.where((o) => o.code == code));
      }
    }
    final changed = !listEquals(
      [for (final o in orders) o.signature],
      [for (final o in fresh) o.signature],
    );
    orders = fresh;
    if (changed) notifyListeners();
  }

  // Kept for half a day, so closing the app does not lose a meal being cooked.
  Future<void> _storeTable() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('table', tableCode ?? '');
      await prefs.setStringList('orders', _codes);
      await prefs.setInt('seated', DateTime.now().millisecondsSinceEpoch);
    } catch (_) {}
  }

  Future<void> _loadTable() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final age =
          DateTime.now().millisecondsSinceEpoch - (prefs.getInt('seated') ?? 0);
      if (age > const Duration(hours: 12).inMilliseconds) return;
      _codes = prefs.getStringList('orders') ?? [];
      final code = prefs.getString('table') ?? '';
      if (code.isNotEmpty) await joinTable(code);
      await refreshOrders();
    } catch (_) {} // Offline or table removed: the guest scans again.
  }

  List<Review> reviews = [];

  /// Dishes the guest tapped the heart on. Kept on this phone only.
  Set<String> saved = {};

  // What the Menu screen is showing. Kept here so Home can set it.
  String? category;
  bool vegOnly = false;
  bool savedOnly = false;

  void filter({String? Function()? category, bool? vegOnly, bool? savedOnly}) {
    if (category != null) this.category = category();
    this.vegOnly = vegOnly ?? this.vegOnly;
    this.savedOnly = savedOnly ?? this.savedOnly;
    notifyListeners();
  }

  Future<void> _loadCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final cached = prefs.getString('cache');
      if (cached == null || !loading) return;
      _apply(jsonDecode(cached) as List);
      loading = false;
      notifyListeners();
    } catch (_) {}
  }

  void _apply(List<dynamic> results) {
    dishes = [
      for (final j in results[0] as List)
        Dish.fromJson(j as Map<String, dynamic>),
    ];
    settings = Settings(results[1] as Map<String, dynamic>);
  }

  Future<void> _loadSaved() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      saved = {...?prefs.getStringList('saved')};
      notifyListeners();
    } catch (_) {} // No storage: hearts last until the app closes.
  }

  Future<void> toggleSaved(String id) async {
    saved.contains(id) ? saved.remove(id) : saved.add(id);
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setStringList('saved', saved.toList());
    } catch (_) {}
  }

  /// Reviews are extra, so a failure here never shows an error.
  Future<void> _loadReviews() async {
    try {
      final list = await _send(_client.get(Uri.parse('$apiUrl/reviews')));
      final json = jsonEncode(list);
      if (json == _lastReviews) return;
      _lastReviews = json;
      reviews = [
        for (final j in list as List)
          Review.fromJson(j as Map<String, dynamic>),
      ];
      notifyListeners();
    } catch (_) {}
  }

  final http.Client _client;
  List<Dish> dishes = [];
  Settings settings = Settings();
  bool loading = true;
  String _last = '', _lastReviews = '';
  String? error;

  Future<dynamic> _send(Future<http.Response> request) async {
    final http.Response res;
    try {
      res = await request.timeout(const Duration(seconds: 15));
    } catch (_) {
      throw const ApiError('Cannot reach the restaurant. Check your internet.');
    }
    dynamic data;
    try {
      data = jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {}
    if (res.statusCode >= 300 || data == null) {
      final message = data is Map ? data['error'] : null;
      throw ApiError('${message ?? 'Something went wrong. Please try again.'}');
    }
    return data;
  }

  /// Keeps the last good menu on screen if a refresh fails.
  Future<void> refresh() async {
    final before = (_last, error, loading);
    _loadReviews();
    try {
      final results = await Future.wait([
        _send(_client.get(Uri.parse('$apiUrl/menu'))),
        _send(_client.get(Uri.parse('$apiUrl/settings'))),
      ]);
      _apply(results);
      _last = jsonEncode(results);
      SharedPreferences.getInstance()
          .then((p) => p.setString('cache', jsonEncode(results)))
          .ignore();
      error = null;
    } on ApiError catch (e) {
      error = e.message;
    } catch (_) {
      error = 'The menu could not be read. Please try again.';
    }
    loading = false;
    if (before != (_last, error, loading)) notifyListeners();
  }

  /// Sends a booking or message. Returns the server's reply, or throws [ApiError].
  Future<Map<String, dynamic>> post(
    String path,
    Map<String, Object> body,
  ) async => await _send(
    _client.post(
      Uri.parse('$apiUrl$path'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(body),
    ),
  ) as Map<String, dynamic>;
}

class ApiError implements Exception {
  const ApiError(this.message);
  final String message;
}

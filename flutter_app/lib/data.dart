/// Everything that talks to the website's server. The app holds no menu of its
/// own, so whatever the owner changes in the dashboard shows up here.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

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

/// Dish photos are stored as site paths such as /photos/x.jpg.
String imageUrl(String path) =>
    path.isEmpty ? '' : Uri.parse(apiUrl).resolve(path).toString();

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
      available = j['available'] != false;

  final String id, name, category, description, image;
  final String story, ingredients, allergens, serving;
  final num price;
  final bool popular, available;
}

class Settings {
  Settings([Map<String, dynamic> j = const {}])
    : name = '${j['name'] ?? 'Neel Chulha'}',
      tagline = '${j['tagline'] ?? ''}',
      hours = '${j['hours'] ?? ''}',
      address = '${j['address'] ?? ''}',
      openTime = '${j['open_time'] ?? ''}',
      closeTime = '${j['close_time'] ?? ''}',
      special = '${j['special'] ?? ''}',
      whatsapp = '${j['whatsapp'] ?? ''}';

  final String name, tagline, hours, address;
  final String openTime, closeTime, special, whatsapp;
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

String two(int n) => n.toString().padLeft(2, '0');

class Store extends ChangeNotifier {
  Store([http.Client? client]) : _client = client ?? http.Client();

  final http.Client _client;
  List<Dish> dishes = [];
  Settings settings = Settings();
  bool loading = true;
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
    try {
      final results = await Future.wait([
        _send(_client.get(Uri.parse('$apiUrl/menu'))),
        _send(_client.get(Uri.parse('$apiUrl/settings'))),
      ]);
      dishes = [
        for (final j in results[0] as List)
          Dish.fromJson(j as Map<String, dynamic>),
      ];
      settings = Settings(results[1] as Map<String, dynamic>);
      error = null;
    } on ApiError catch (e) {
      error = e.message;
    } catch (_) {
      error = 'The menu could not be read. Please try again.';
    }
    loading = false;
    notifyListeners();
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

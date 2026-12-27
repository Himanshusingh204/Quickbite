import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:food_menu/data.dart';
import 'package:food_menu/main.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

Store fakeStore() => Store(
  MockClient((request) async {
    final body = request.url.path.endsWith('/menu')
        ? [
            {
              'id': 'a',
              'name': 'A very long dish name that has to be cut off',
              'category': 'snacks',
              'price': 320,
              'description': 'A long description. ' * 10,
              'popular': true,
              'available': false,
            },
          ]
        : {'name': 'Jhatpat Bites', 'open_time': '10:00', 'close_time': '23:00'};
    return http.Response(jsonEncode(body), 200);
  }),
);

void main() {
  test('opening hours use India time, also past midnight', () {
    // 12:00 UTC is 17:30 in India.
    final noon = DateTime.utc(2026, 1, 1, 12);
    expect(isOpenNow('10:00', '23:00', noon), isTrue);
    expect(isOpenNow('18:00', '23:00', noon), isFalse);
    expect(isOpenNow('18:00', '02:00', DateTime.utc(2026, 1, 1, 20)), isTrue);
  });

  test('a failed refresh keeps the menu already shown', () async {
    var fail = false;
    final store = Store(
      MockClient(
        (r) async => fail
            ? http.Response('down', 500)
            : http.Response(
                r.url.path.endsWith('/menu') ? '[{"id":"a"}]' : '{}',
                200,
              ),
      ),
    );
    await store.refresh();
    fail = true;
    await store.refresh();
    expect(store.dishes, hasLength(1));
    expect(store.error, isNotNull);
  });

  // Small phone, phone on its side, tablet, desktop; normal and large text.
  for (final size in const [
    Size(320, 568),
    Size(740, 360),
    Size(820, 1180),
    Size(1920, 1080),
  ]) {
    for (final textScale in [1.0, 2.0]) {
      testWidgets('every tab fits $size at text x$textScale', (tester) async {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1;
        tester.platformDispatcher.textScaleFactorTestValue = textScale;
        addTearDown(tester.view.reset);
        addTearDown(tester.platformDispatcher.clearAllTestValues);

        await tester.pumpWidget(FoodMenuApp(store: fakeStore()));
        await tester.pumpAndSettle();
        for (final icon in [
          Icons.restaurant_menu_outlined,
          Icons.event_seat_outlined,
          Icons.place_outlined,
        ]) {
          await tester.tap(find.byIcon(icon));
          await tester.pumpAndSettle();
        }
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox()); // stops the refresh timer
      });
    }
  }
}

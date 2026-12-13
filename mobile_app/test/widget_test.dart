import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_qr_attendance/main.dart';

void main() {
  testWidgets('App renders login screen', (WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: SmartAttendanceApp()));
    expect(find.text('SmartQR Attendance'), findsOneWidget);
  });
}

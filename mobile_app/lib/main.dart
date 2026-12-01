import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'features/authentication/login_screen.dart';
import 'features/authentication/register_screen.dart';
import 'features/dashboard/dashboard_screen.dart';
import 'features/qr_scanner/qr_scanner_screen.dart';
import 'features/scan_history/scan_history_screen.dart';

void main() {
  runApp(const ProviderScope(child: SmartAttendanceApp()));
}

class SmartAttendanceApp extends StatelessWidget {
  const SmartAttendanceApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SmartQR Attendance',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF002350)),
        useMaterial3: true,
      ),
      initialRoute: '/login',
      routes: {
        '/login': (_) => const LoginScreen(),
        '/register': (_) => const RegisterScreen(),
        '/dashboard': (_) => const DashboardScreen(),
        '/scanner': (_) => const QrScannerScreen(),
        '/history': (_) => const ScanHistoryScreen(),
      },
    );
  }
}


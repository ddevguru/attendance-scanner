import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';

class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  Map<String, dynamic>? _data;
  bool _loading = true;

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await ref.read(scanServiceProvider).fetchDashboard();
      if (mounted) setState(() => _data = res);
    } catch (_) {
      if (mounted) Navigator.pushReplacementNamed(context, '/login');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final user = _data?['user'] as Map<String, dynamic>?;
    final today = _data?['today_status'] as Map<String, dynamic>?;
    final stats = _data?['stats'] as Map<String, dynamic>?;
    final recent = (_data?['recent_scans'] as List<dynamic>?) ?? [];
    final completed = today?['completed'] == true;
    final scanningOpen = today?['scanning_open'] == true;
    final fullName = (user?['full_name'] as String?) ?? 'User';
    final areaCity = user?['area_city_name'] as String?;
    final rawPhoto = user?['profile_photo'] as String?;
    Uint8List? photoBytes;
    if (rawPhoto != null && rawPhoto.contains(',')) {
      try {
        photoBytes = base64Decode(rawPhoto.split(',').last);
      } catch (_) {}
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('SmartQR Attendance'),
        actions: [
          IconButton(
            tooltip: 'Scan History',
            icon: const Icon(Icons.history_rounded),
            onPressed: () => Navigator.pushNamed(context, '/history'),
          ),
          IconButton(
            tooltip: 'Logout',
            icon: const Icon(Icons.logout_rounded),
            onPressed: () async {
              final nav = Navigator.of(context);
              await ref.read(authServiceProvider).logout();
              if (mounted) nav.pushReplacementNamed('/login');
            },
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [AppTheme.navy, AppTheme.navyLight],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 26,
                          backgroundColor: AppTheme.gold,
                          backgroundImage:
                              photoBytes != null ? MemoryImage(photoBytes) : null,
                          child: photoBytes == null
                              ? Text(
                                  fullName.isNotEmpty
                                      ? fullName[0].toUpperCase()
                                      : 'U',
                                  style: const TextStyle(
                                    color: AppTheme.navy,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 22,
                                  ),
                                )
                              : null,
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Welcome, $fullName',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 18,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                areaCity != null && areaCity.isNotEmpty
                                    ? '${(user?['email'] as String?) ?? ''} • $areaCity'
                                    : (user?['email'] as String?) ?? '',
                                style: const TextStyle(
                                  color: Color(0xFFD0DCF0),
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Row(
                        children: [
                          CircleAvatar(
                            backgroundColor: completed
                                ? AppTheme.success.withValues(alpha: 0.14)
                                : (scanningOpen
                                    ? AppTheme.navy.withValues(alpha: 0.12)
                                    : Colors.orange.withValues(alpha: 0.14)),
                            child: Icon(
                              completed
                                  ? Icons.verified_rounded
                                  : (scanningOpen
                                      ? Icons.sensors_rounded
                                      : Icons.schedule_rounded),
                              color: completed
                                  ? AppTheme.success
                                  : (scanningOpen
                                      ? AppTheme.navy
                                      : Colors.orange.shade800),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  completed
                                      ? 'Today\'s Attendance Complete'
                                      : (scanningOpen
                                          ? 'Scanning Active'
                                          : 'Scanning Status'),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 14.5,
                                    color: AppTheme.textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  (today?['availability_message'] as String?) ??
                                      '',
                                  style: const TextStyle(
                                    color: AppTheme.textMuted,
                                    fontSize: 13,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: Card(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Total Scans',
                                  style: TextStyle(
                                    color: AppTheme.textMuted,
                                    fontSize: 12.5,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  '${stats?['total_successful_scans'] ?? 0}',
                                  style: const TextStyle(
                                    fontSize: 26,
                                    fontWeight: FontWeight.w800,
                                    color: AppTheme.navy,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Card(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Today\'s Scans',
                                  style: TextStyle(
                                    color: AppTheme.textMuted,
                                    fontSize: 12.5,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  '${today?['scans_today'] ?? 0}',
                                  style: TextStyle(
                                    fontSize: 26,
                                    fontWeight: FontWeight.w800,
                                    color: completed
                                        ? AppTheme.success
                                        : AppTheme.navy,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.gold,
                        foregroundColor: AppTheme.navy,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                      ),
                      icon: const Icon(Icons.qr_code_scanner_rounded, size: 24),
                      label: const Text(
                        'Scan Attendance QR Code',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      onPressed: () async {
                        await Navigator.pushNamed(context, '/scanner');
                        _load();
                      },
                    ),
                  ),
                  const SizedBox(height: 20),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Recent Activity',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.navy,
                        ),
                      ),
                      TextButton(
                        onPressed: () =>
                            Navigator.pushNamed(context, '/history'),
                        child: const Text('View All'),
                      ),
                    ],
                  ),
                  if (recent.isEmpty)
                    const Card(
                      child: Padding(
                        padding: EdgeInsets.all(20),
                        child: Center(
                          child: Text(
                            'No scans recorded yet.',
                            style: TextStyle(color: AppTheme.textMuted),
                          ),
                        ),
                      ),
                    )
                  else
                    ...recent.map((item) {
                      final m = item as Map<String, dynamic>;
                      final dt = DateTime.tryParse(
                          (m['scanned_at'] as String?) ?? '');
                      final formatted = dt != null
                          ? DateFormat('dd MMM, hh:mm a').format(dt.toLocal())
                          : '';
                      return Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          leading: const Icon(Icons.check_circle_rounded,
                              color: AppTheme.success),
                          title: Text(
                            (m['location_name'] as String?) ?? 'Location',
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          subtitle: Text('$formatted • ${m['distance_meters']}m'),
                          trailing: Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 4),
                            decoration: BoxDecoration(
                              color: AppTheme.success.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              (m['status'] as String?) ?? 'SUCCESS',
                              style: const TextStyle(
                                color: AppTheme.success,
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ),
                      );
                    }),
                ],
              ),
            ),
    );
  }
}

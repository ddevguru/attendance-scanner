import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/providers.dart';
import '../../models/scan_model.dart';

class ScanHistoryScreen extends ConsumerStatefulWidget {
  const ScanHistoryScreen({super.key});

  @override
  ConsumerState<ScanHistoryScreen> createState() => _ScanHistoryScreenState();
}

class _ScanHistoryScreenState extends ConsumerState<ScanHistoryScreen> {
  List<ScanModel> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    ref.read(scanServiceProvider).fetchHistory().then((list) {
      if (mounted) {
        setState(() {
          _items = list;
          _loading = false;
        });
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Scan History')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView.builder(
              itemCount: _items.length,
              itemBuilder: (context, idx) {
                final item = _items[idx];
                return ListTile(
                  leading: const Icon(Icons.verified, color: Colors.green),
                  title: Text(item.locationName),
                  subtitle: Text('${item.scannedAt} • ${item.distanceMeters}m'),
                  trailing: Text(item.status),
                );
              },
            ),
    );
  }
}


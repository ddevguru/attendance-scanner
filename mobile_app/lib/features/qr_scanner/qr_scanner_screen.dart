import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';
import '../../core/providers.dart';
import '../../core/theme/app_theme.dart';

class QrScannerScreen extends ConsumerStatefulWidget {
  const QrScannerScreen({super.key});

  @override
  ConsumerState<QrScannerScreen> createState() => _QrScannerScreenState();
}

class _QrScannerScreenState extends ConsumerState<QrScannerScreen> {
  final MobileScannerController _controller = MobileScannerController();
  bool _permissionsGranted = false;
  bool _processing = false;
  String? _statusMessage;
  bool _isSuccess = false;

  @override
  void initState() {
    super.initState();
    _ensurePermissions();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _ensurePermissions() async {
    final cam = await Permission.camera.request();
    final loc = await Permission.locationWhenInUse.request();
    if (!mounted) return;
    if (!cam.isGranted || !loc.isGranted) {
      setState(() {
        _permissionsGranted = false;
        _statusMessage =
            'Camera and GPS location permissions are required to scan.';
      });
      return;
    }
    setState(() => _permissionsGranted = true);
  }

  Future<void> _onDetect(BarcodeCapture capture) async {
    if (_processing || _isSuccess) return;
    final raw = capture.barcodes.firstOrNull?.rawValue;
    if (raw == null || raw.isEmpty) return;

    setState(() {
      _processing = true;
      _statusMessage = 'Verifying GPS & QR token...';
    });

    try {
      final gps =
          await ref.read(locationServiceProvider).getVerifiedCurrentLocation();
      final res = await ref.read(scanServiceProvider).submitScan(
            qrPayload: raw,
            gps: gps,
          );
      if (!mounted) return;
      setState(() {
        _isSuccess = res['success'] == true;
        _statusMessage = res['message'] as String? ?? 'Scan completed!';
      });
    } on DioException catch (e) {
      final data = e.response?.data;
      setState(() {
        _isSuccess = false;
        _statusMessage = (data is Map && data['message'] != null)
            ? data['message'].toString()
            : 'Scan rejected by server.';
      });
    } catch (e) {
      setState(() {
        _isSuccess = false;
        _statusMessage = e.toString().replaceFirst('Exception: ', '');
      });
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Scan Attendance QR'),
        actions: [
          if (_permissionsGranted)
            IconButton(
              icon: const Icon(Icons.flash_on_rounded),
              onPressed: () => _controller.toggleTorch(),
            ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            flex: 3,
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (_permissionsGranted)
                  MobileScanner(
                    controller: _controller,
                    onDetect: _onDetect,
                  )
                else
                  Container(
                    color: AppTheme.navy,
                    child: const Center(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Text(
                          'Camera & Location permission required.',
                          style: TextStyle(color: Colors.white, fontSize: 16),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ),
                  ),
                Center(
                  child: Container(
                    width: 240,
                    height: 240,
                    decoration: BoxDecoration(
                      border: Border.all(color: AppTheme.gold, width: 3),
                      borderRadius: BorderRadius.circular(20),
                    ),
                  ),
                ),
              ],
            ),
          ),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(20),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
            ),
            child: _processing
                ? const Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      CircularProgressIndicator(),
                      SizedBox(height: 12),
                      Text('Verifying GPS coordinates & schedule...'),
                    ],
                  )
                : Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        _statusMessage == null
                            ? Icons.qr_code_2_rounded
                            : (_isSuccess
                                ? Icons.check_circle_rounded
                                : Icons.cancel_rounded),
                        size: 36,
                        color: _statusMessage == null
                            ? AppTheme.navy
                            : (_isSuccess ? AppTheme.success : AppTheme.danger),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _statusMessage ??
                            'Align the attendance QR code inside the gold frame.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: _statusMessage == null
                              ? AppTheme.textPrimary
                              : (_isSuccess
                                  ? AppTheme.success
                                  : AppTheme.danger),
                        ),
                      ),
                      if (_statusMessage != null) ...[
                        const SizedBox(height: 12),
                        ElevatedButton(
                          onPressed: _isSuccess
                              ? () => Navigator.pop(context)
                              : () => setState(() => _statusMessage = null),
                          child: Text(_isSuccess ? 'Back to Dashboard' : 'Try Again'),
                        ),
                      ],
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}

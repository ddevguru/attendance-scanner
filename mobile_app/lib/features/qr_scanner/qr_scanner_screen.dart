import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';
import '../../core/providers.dart';

class QrScannerScreen extends ConsumerStatefulWidget {
  const QrScannerScreen({super.key});

  @override
  ConsumerState<QrScannerScreen> createState() => _QrScannerScreenState();
}

class _QrScannerScreenState extends ConsumerState<QrScannerScreen> {
  bool _cameraGranted = false;
  bool _processing = false;
  String? _statusMessage;
  bool _isSuccess = false;

  @override
  void initState() {
    super.initState();
    _ensurePermissions();
  }

  Future<void> _ensurePermissions() async {
    final cam = await Permission.camera.request();
    final loc = await Permission.locationWhenInUse.request();
    if (!mounted) return;
    if (!cam.isGranted || !loc.isGranted) {
      setState(() {
        _cameraGranted = false;
        _statusMessage =
            'Camera and GPS location permissions are required to scan.';
      });
      return;
    }
    setState(() => _cameraGranted = true);
  }

  Future<void> _onDetect(BarcodeCapture capture) async {
    if (_processing) return;
    final raw = capture.barcodes.firstOrNull?.rawValue;
    if (raw == null || raw.isEmpty) return;

    setState(() {
      _processing = true;
      _statusMessage = 'Verifying GPS & QR code...';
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
        _statusMessage = res['message'] as String? ?? 'Scan completed.';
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
        _statusMessage = e.toString();
      });
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Scan Attendance QR')),
      body: Column(
        children: [
          if (_cameraGranted)
            Expanded(
              flex: 3,
              child: MobileScanner(onDetect: _onDetect),
            )
          else
            const Expanded(
              flex: 3,
              child: Center(
                child: Text('Camera & Location permission required.'),
              ),
            ),
          Expanded(
            flex: 1,
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: _processing
                    ? const CircularProgressIndicator()
                    : Text(
                        _statusMessage ?? 'Point camera at the attendance QR code.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          color: _statusMessage == null
                              ? Colors.black87
                              : (_isSuccess ? Colors.green : Colors.red),
                        ),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}


import '../core/network/api_client.dart';
import '../models/scan_model.dart';
import 'location_service.dart';

class ScanService {
  final ApiClient _client;

  ScanService(this._client);

  Future<Map<String, dynamic>> fetchDashboard() async {
    final res = await _client.dio.get('/users/dashboard');
    return res.data as Map<String, dynamic>;
  }

  Future<List<ScanModel>> fetchHistory({int page = 1}) async {
    final res = await _client.dio.get(
      '/users/scan-history',
      queryParameters: {'page': page, 'per_page': 20},
    );
    final items = res.data['items'] as List<dynamic>;
    return items
        .map((e) => ScanModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<Map<String, dynamic>> submitScan({
    required String qrPayload,
    required GpsFix gps,
    String? deviceId,
  }) async {
    final res = await _client.dio.post(
      '/scans/submit',
      data: {
        'qr_payload': qrPayload,
        'latitude': gps.latitude,
        'longitude': gps.longitude,
        'gps_accuracy': gps.accuracy,
        'location_permission_granted': true,
        'platform': 'ANDROID',
        'device_id': deviceId,
        'device_integrity': {
          'is_mock_location': gps.isMocked,
        },
      },
    );
    return res.data as Map<String, dynamic>;
  }
}


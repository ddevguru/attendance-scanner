import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/network/api_client.dart';
import '../core/storage/secure_token_storage.dart';
import '../services/auth_service.dart';
import '../services/location_service.dart';
import '../services/scan_service.dart';

final tokenStorageProvider = Provider((ref) => SecureTokenStorage());

final apiClientProvider = Provider(
  (ref) => ApiClient(ref.watch(tokenStorageProvider)),
);

final authServiceProvider = Provider(
  (ref) => AuthService(
    ref.watch(apiClientProvider),
    ref.watch(tokenStorageProvider),
  ),
);

final locationServiceProvider = Provider((ref) => LocationService());

final scanServiceProvider = Provider(
  (ref) => ScanService(ref.watch(apiClientProvider)),
);


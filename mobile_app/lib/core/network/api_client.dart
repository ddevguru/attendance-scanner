import 'package:dio/dio.dart';
import '../config/app_config.dart';
import '../storage/secure_token_storage.dart';

class ApiClient {
  final Dio dio;
  final SecureTokenStorage tokenStorage;

  ApiClient(this.tokenStorage)
      : dio = Dio(
          BaseOptions(
            baseUrl: AppConfig.apiBaseUrl,
            connectTimeout: const Duration(seconds: 15),
            receiveTimeout: const Duration(seconds: 15),
            headers: {'Content-Type': 'application/json'},
          ),
        ) {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await tokenStorage.getAccessToken();
          if (token != null && !options.path.startsWith('/auth/')) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          if (error.response?.statusCode == 401 &&
              !error.requestOptions.path.startsWith('/auth/')) {
            final refresh = await tokenStorage.getRefreshToken();
            if (refresh != null) {
              try {
                final res = await Dio(
                  BaseOptions(baseUrl: AppConfig.apiBaseUrl),
                ).post('/auth/refresh', data: {'refresh_token': refresh});

                final newAccess = res.data['access_token'] as String;
                final newRefresh = res.data['refresh_token'] as String;
                await tokenStorage.saveTokens(
                  accessToken: newAccess,
                  refreshToken: newRefresh,
                );

                error.requestOptions.headers['Authorization'] =
                    'Bearer $newAccess';
                final cloned = await dio.fetch(error.requestOptions);
                return handler.resolve(cloned);
              } catch (_) {
                await tokenStorage.clearTokens();
              }
            }
          }
          handler.next(error);
        },
      ),
    );
  }
}


import '../core/network/api_client.dart';
import '../core/storage/secure_token_storage.dart';
import '../models/user_model.dart';

class AuthService {
  final ApiClient _client;
  final SecureTokenStorage _storage;

  AuthService(this._client, this._storage);

  Future<UserModel> login(String email, String password) async {
    final res = await _client.dio.post(
      '/auth/login',
      data: {'email': email, 'password': password, 'client_type': 'mobile'},
    );
    await _storage.saveTokens(
      accessToken: res.data['access_token'] as String,
      refreshToken: res.data['refresh_token'] as String,
    );
    return UserModel.fromJson(res.data['user'] as Map<String, dynamic>);
  }

  Future<void> register({
    required String fullName,
    required String email,
    required String phone,
    required String password,
    required String confirmPassword,
    String? profilePhoto,
  }) async {
    await _client.dio.post(
      '/auth/register',
      data: {
        'full_name': fullName,
        'email': email,
        'phone': phone,
        'password': password,
        'confirm_password': confirmPassword,
        if (profilePhoto != null) 'profile_photo': profilePhoto,
      },
    );
  }

  Future<void> forgotPassword(String email) async {
    await _client.dio.post('/auth/forgot-password', data: {'email': email});
  }

  Future<UserModel> fetchCurrentUser() async {
    final res = await _client.dio.get('/auth/me');
    return UserModel.fromJson(res.data['user'] as Map<String, dynamic>);
  }

  Future<void> logout() async {
    final refresh = await _storage.getRefreshToken();
    try {
      await _client.dio.post('/auth/logout', data: {'refresh_token': refresh});
    } finally {
      await _storage.clearTokens();
    }
  }
}


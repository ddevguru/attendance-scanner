class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://smart-attendance-api-vdhz.onrender.com/api/v1',
  );
}

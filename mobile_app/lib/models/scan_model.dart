class ScanModel {
  final String scanId;
  final String locationName;
  final String scannedAt;
  final double distanceMeters;
  final String platform;
  final String status;

  const ScanModel({
    required this.scanId,
    required this.locationName,
    required this.scannedAt,
    required this.distanceMeters,
    required this.platform,
    required this.status,
  });

  factory ScanModel.fromJson(Map<String, dynamic> json) {
    return ScanModel(
      scanId: json['scan_id'] as String,
      locationName: json['location_name'] as String? ?? 'Unknown',
      scannedAt: json['scanned_at'] as String,
      distanceMeters: (json['distance_meters'] as num?)?.toDouble() ?? 0.0,
      platform: json['platform'] as String? ?? 'ANDROID',
      status: json['status'] as String? ?? 'SUCCESS',
    );
  }
}


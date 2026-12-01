const EARTH_RADIUS_METERS = 6371000;

export function validateCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined
): { valid: boolean; errorCode: string | null } {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) {
    return { valid: false, errorCode: "GPS_COORDINATES_MISSING" };
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { valid: false, errorCode: "GPS_COORDINATES_INVALID" };
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return { valid: false, errorCode: "GPS_COORDINATES_INVALID" };
  }
  if (latitude === 0 && longitude === 0) {
    return { valid: false, errorCode: "GPS_COORDINATES_INVALID" };
  }
  return { valid: true, errorCode: null };
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}


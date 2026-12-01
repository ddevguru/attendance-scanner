import { pool } from "../config/db";
import { haversineDistanceMeters, validateCoordinates } from "../utils/distance";

export interface LocationRow {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  gps_accuracy_threshold: number;
  is_active: boolean;
}

export class GeofenceService {
  static async calculateDistanceMeters(
    location: LocationRow,
    latitude: number,
    longitude: number
  ): Promise<number> {
    try {
      const pointWkt = `SRID=4326;POINT(${longitude} ${latitude})`;
      const res = await pool.query(
        `SELECT ST_Distance(geofence, ST_GeogFromText($1)) AS dist FROM locations WHERE id = $2`,
        [pointWkt, location.id]
      );
      if (res.rows[0]?.dist !== undefined && res.rows[0]?.dist !== null) {
        return Number(res.rows[0].dist);
      }
    } catch {
      // Fallback to Haversine if PostGIS query fails
    }
    return haversineDistanceMeters(
      location.latitude,
      location.longitude,
      latitude,
      longitude
    );
  }

  static async validateLocationAccess(params: {
    location: LocationRow;
    latitude?: number | null;
    longitude?: number | null;
    gpsAccuracy?: number | null;
    locationPermissionGranted?: boolean;
  }): Promise<{
    valid: boolean;
    distanceMeters: number | null;
    errorCode: string | null;
    errorMessage: string | null;
  }> {
    if (params.locationPermissionGranted === false) {
      return {
        valid: false,
        distanceMeters: null,
        errorCode: "LOCATION_PERMISSION_REQUIRED",
        errorMessage: "Location permission is required to verify your attendance.",
      };
    }

    const coordCheck = validateCoordinates(params.latitude, params.longitude);
    if (!coordCheck.valid) {
      return {
        valid: false,
        distanceMeters: null,
        errorCode: coordCheck.errorCode || "GPS_COORDINATES_INVALID",
        errorMessage: "Valid GPS coordinates are required.",
      };
    }

    if (
      params.gpsAccuracy === null ||
      params.gpsAccuracy === undefined ||
      params.gpsAccuracy <= 0
    ) {
      return {
        valid: false,
        distanceMeters: null,
        errorCode: "GPS_ACCURACY_INVALID",
        errorMessage: "Valid GPS accuracy measurement is required.",
      };
    }

    if (params.gpsAccuracy > params.location.gps_accuracy_threshold) {
      return {
        valid: false,
        distanceMeters: null,
        errorCode: "GPS_ACCURACY_INSUFFICIENT",
        errorMessage: `GPS accuracy (${params.gpsAccuracy.toFixed(1)}m) exceeds the allowed threshold (${params.location.gps_accuracy_threshold.toFixed(1)}m).`,
      };
    }

    const distance = await this.calculateDistanceMeters(
      params.location,
      Number(params.latitude),
      Number(params.longitude)
    );

    if (distance > params.location.radius_meters) {
      return {
        valid: false,
        distanceMeters: distance,
        errorCode: "OUTSIDE_GEOFENCE",
        errorMessage: `You are outside the authorized location radius (${distance.toFixed(1)}m away, max ${params.location.radius_meters.toFixed(0)}m).`,
      };
    }

    return {
      valid: true,
      distanceMeters: distance,
      errorCode: null,
      errorMessage: null,
    };
  }
}


"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeofenceService = void 0;
const db_1 = require("../config/db");
const distance_1 = require("../utils/distance");
class GeofenceService {
    static async calculateDistanceMeters(location, latitude, longitude) {
        try {
            const pointWkt = `SRID=4326;POINT(${longitude} ${latitude})`;
            const res = await db_1.pool.query(`SELECT ST_Distance(geofence, ST_GeogFromText($1)) AS dist FROM locations WHERE id = $2`, [pointWkt, location.id]);
            if (res.rows[0]?.dist !== undefined && res.rows[0]?.dist !== null) {
                return Number(res.rows[0].dist);
            }
        }
        catch {
            // Fallback to Haversine if PostGIS query fails
        }
        return (0, distance_1.haversineDistanceMeters)(location.latitude, location.longitude, latitude, longitude);
    }
    static async validateLocationAccess(params) {
        if (params.locationPermissionGranted === false) {
            return {
                valid: false,
                distanceMeters: null,
                errorCode: "LOCATION_PERMISSION_REQUIRED",
                errorMessage: "Location permission is required to verify your attendance.",
            };
        }
        const coordCheck = (0, distance_1.validateCoordinates)(params.latitude, params.longitude);
        if (!coordCheck.valid) {
            return {
                valid: false,
                distanceMeters: null,
                errorCode: coordCheck.errorCode || "GPS_COORDINATES_INVALID",
                errorMessage: "Valid GPS coordinates are required.",
            };
        }
        if (params.gpsAccuracy === null ||
            params.gpsAccuracy === undefined ||
            params.gpsAccuracy <= 0) {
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
        const distance = await this.calculateDistanceMeters(params.location, Number(params.latitude), Number(params.longitude));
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
exports.GeofenceService = GeofenceService;

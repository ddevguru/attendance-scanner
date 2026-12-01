# QR-Based Smart Attendance, Geo-Fencing & Verification Management System

A production-ready smart attendance platform powered by **Node.js + Express + TypeScript**, **PostgreSQL + PostGIS**, **Redis**, **Next.js (TypeScript + Plain CSS)**, and **Flutter**.

---

## Components

1. **`backend/`**: Centralized Node.js + Express API (`/api/v1`) with `bcryptjs` auth, JWT + rotating refresh tokens, PostGIS `GEOGRAPHY(POINT, 4326)` geofencing, timezone-aware schedule validation (`Asia/Kolkata` 06:30–07:30 default), transactional scan frequency locking, static/dynamic QR engine, Swagger (`/apidocs`), and CSV/Excel/PDF exports.
2. **`web_app/`**: Responsive Next.js User Portal (TypeScript + Plain CSS) using WebRTC Camera (`jsQR`) and Browser Geolocation API.
3. **`admin_panel/`**: Responsive Next.js Admin Console (TypeScript + Plain CSS, Navy `#002350` & Gold `#D2AE39`) with Recharts analytics, Leaflet/OpenStreetMap geofence picker, live rotating QR generator, scan records, rejected attempts, and audit logs.
4. **`mobile_app/`**: Flutter Android Application using Riverpod, Dio, `flutter_secure_storage`, `mobile_scanner`, `geolocator` (with Android mock-location detection), and `permission_handler`.

---

## Quick Start (Docker Compose)

1. Copy environment files:
   ```bash
   cp backend/.env.example backend/.env
   cp web_app/.env.example web_app/.env.local
   cp admin_panel/.env.example admin_panel/.env.local
   ```
2. Start PostgreSQL + PostGIS, Redis, Node/Express Backend, Web App, Admin Panel, and Nginx:
   ```bash
   docker compose up -d --build
   ```
3. Run database seed (development accounts + sample location/QR):
   ```bash
   docker exec -it attendance_backend npm run seed
   ```
4. Access the services:
   - **Backend API & Swagger Docs**: `http://localhost:5000/api/v1/health` and `http://localhost:5000/apidocs`
   - **User Web App**: `http://localhost:3000`
   - **Admin Panel**: `http://localhost:3001/admin/login`

---

## Local Node.js Backend Development

```bash
cd backend
npm install
npm run migrate
npm run seed
npm run dev
```

Run automated tests:
```bash
cd backend
npm test
```

For full production deployment with domain, HTTPS (Let's Encrypt), and Android APK release, see [GO_LIVE_BLUEPRINT.md](file:///c:/scaner%20application/GO_LIVE_BLUEPRINT.md).

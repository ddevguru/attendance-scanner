# Render.com Live Deployment Blueprint Guide

Is guide ko follow karke aap **backend API (Node.js/Express + PostgreSQL + Redis)**, **User Web App**, **Admin Panel**, aur **Flutter Android App** ko live kar sakte hain.

---

## Step 1: Code ko GitHub par Push Karein

```bash
git init
git add .
git commit -m "Initial SmartQR Attendance system"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

---

## Step 2: Render Blueprint Deploy Karein

1. [Render Dashboard](https://dashboard.render.com) par login karein.
2. **New +** -> **Blueprint** par click karein.
3. Apna GitHub repository select karein — Render automatically root me maujood [render.yaml](file:///c:/scaner%20application/render.yaml) file detect kar lega.
4. **Apply** par click karein. Render automatically yeh 5 resources create karega:
   - `smart-attendance-db` (PostgreSQL)
   - `smart-attendance-redis` (Redis)
   - `smart-attendance-api` (Node.js + Express Backend -> `https://smart-attendance-api.onrender.com`)
   - `smart-attendance-web` (Next.js User App -> `https://smart-attendance-web.onrender.com`)
   - `smart-attendance-admin` (Next.js Admin Panel -> `https://smart-attendance-admin.onrender.com`)

> [!IMPORTANT]
> Agar Render ke service URLs me random suffix aaye (jaise `smart-attendance-api-xxxx.onrender.com`), to deploy hone ke baad:
> 1. `smart-attendance-web` aur `smart-attendance-admin` ke **Environment** tab me `BACKEND_URL` ko exact API URL (`https://smart-attendance-api-xxxx.onrender.com`) se update karein.
> 2. `smart-attendance-api` ke **Environment** tab me `CORS_ORIGINS` me exact web aur admin URLs daalein.

---

## Step 3: PostGIS Check & Database Seed

`smart-attendance-api` start hote hi `001_init.sql` migration automatically run karta hai.

1. Agar Render Free PostgreSQL par PostGIS extension enabled na ho, to aap **Neon.tech** (free PostgreSQL with PostGIS) par ek database bana kar uska `DATABASE_URL` Render ke `smart-attendance-api` env vars me daal sakte hain (`CREATE EXTENSION postgis;` Neon me free tier par supported hai).
2. Initial Super Admin, Admin, Sample User aur Main Office location seed karne ke liye Render Dashboard -> `smart-attendance-api` -> **Shell** tab me run karein:
   ```bash
   npm run seed
   ```
3. Health check verify karein:
   - API Health: `https://smart-attendance-api.onrender.com/api/v1/health`
   - Swagger Docs: `https://smart-attendance-api.onrender.com/apidocs`

---

## Step 4: User Web App & Admin Panel me Backend API Use Karna

- Dono Next.js apps (`web_app` aur `admin_panel`) me `/api/v1/*` proxy rewrite configured hai (`BACKEND_URL` env var ke through).
- Iska fayda: Browser same-origin par rehta hai, isliye **HttpOnly Cookies**, **HTTPS Camera**, aur **GPS Geolocation** bina kisi CORS ya third-party cookie issue ke seamlessly kaam karte hain.
- Agar aap `web_app` ya `admin_panel` ko alag se (jaise Vercel par) host karna chahein, to bas environment variable set karein:
  ```env
  BACKEND_URL=https://smart-attendance-api.onrender.com
  NEXT_PUBLIC_API_URL=/api/v1
  ```

---

## Step 5: Flutter Android App ko Live Render API se Connect Karna

Apne laptop par `mobile_app/` folder me jaayein aur exact live Render API URL ke saath release APK build karein:

```bash
cd mobile_app
flutter pub get
flutter build apk --release --dart-define=API_BASE_URL=https://smart-attendance-api.onrender.com/api/v1
```

Generated APK path:
`mobile_app/build/app/outputs/flutter-apk/app-release.apk`

> [!TIP]
> Production me jaane ke baad `superadmin@example.com` aur `admin@example.com` ke default passwords turant change kar dein.


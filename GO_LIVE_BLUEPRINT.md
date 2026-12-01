# Production Go-Live Deployment Blueprint
## QR-Based Smart Attendance, Geo-Fencing & Verification System

This blueprint takes you from code on your laptop to a **live, HTTPS-secured production deployment** on an Ubuntu Linux VPS (DigitalOcean, AWS EC2, Hetzner, Linode, etc.).

---

## 1. Architecture Overview

| Service | Domain | Internal Port |
|---|---|---|
| **Nginx Reverse Proxy (SSL)** | All 3 domains | `80`, `443` |
| **Node.js + Express API** | `api.yourdomain.com` | `5000` |
| **Next.js User Web App** | `app.yourdomain.com` | `3000` |
| **Next.js Admin Panel** | `admin.yourdomain.com` | `3001` |
| **PostgreSQL 16 + PostGIS** | Internal Docker network only | `5432` (never public) |
| **Redis 7** | Internal Docker network only | `6379` (never public) |

> [!IMPORTANT]
> Browser **Camera** (`getUserMedia`) and **GPS Geolocation** (`navigator.geolocation`) are blocked by browsers on plain HTTP (except `localhost`). **HTTPS is mandatory** before going live.

---

## 2. Step-by-Step Server Setup (Ubuntu 22.04 / 24.04)

### Step 1: Provision VPS & Point DNS
1. Create an Ubuntu 22.04/24.04 server (minimum **2 vCPU, 4 GB RAM, 40 GB SSD**).
2. In your domain registrar (Cloudflare, Namecheap, GoDaddy, Route53), add 3 **A Records** pointing to your VPS Public IP:
   - `api.yourdomain.com` -> `<SERVER_IP>`
   - `app.yourdomain.com` -> `<SERVER_IP>`
   - `admin.yourdomain.com` -> `<SERVER_IP>`

### Step 2: Install Docker, Docker Compose & Firewall
SSH into your server and run:
```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Configure UFW Firewall (only SSH, HTTP, HTTPS allowed)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```
Log out and log back in so the `docker` group takes effect.

### Step 3: Upload / Clone Your Project
```bash
git clone <YOUR_REPO_URL> /opt/smart-attendance
cd /opt/smart-attendance
```

### Step 4: Configure Production Environment Variables
Create `backend/.env` from `backend/.env.example`:
```bash
cp backend/.env.example backend/.env
nano backend/.env
```
Update these critical values in `backend/.env`:
```env
NODE_ENV=production
PORT=5000

# Generate strong secrets with: openssl rand -hex 32
JWT_ACCESS_SECRET=<PASTE_64_CHAR_RANDOM_HEX>
JWT_REFRESH_SECRET=<PASTE_DIFFERENT_64_CHAR_RANDOM_HEX>
CSRF_SECRET=<PASTE_ANOTHER_64_CHAR_RANDOM_HEX>

DATABASE_URL=postgresql://attendance_user:<STRONG_DB_PASSWORD>@postgres:5432/attendance_db
REDIS_URL=redis://redis:6379/0

COOKIE_SECURE=true
COOKIE_SAMESITE=lax
CORS_ORIGINS=https://app.yourdomain.com,https://admin.yourdomain.com
```

Create a root `.env` for Docker Compose:
```bash
cat << 'EOF' > /opt/smart-attendance/.env
POSTGRES_DB=attendance_db
POSTGRES_USER=attendance_user
POSTGRES_PASSWORD=<STRONG_DB_PASSWORD>
PUBLIC_API_URL=https://api.yourdomain.com/api/v1
EOF
```

### Step 5: Issue Free SSL Certificates (Let's Encrypt)
Stop anything on port 80, install Certbot, and issue certificates for all 3 domains:
```bash
sudo apt install -y certbot
sudo certbot certonly --standalone \
  -d api.yourdomain.com \
  -d app.yourdomain.com \
  -d admin.yourdomain.com
```
Certificates will be saved at `/etc/letsencrypt/live/api.yourdomain.com/`.

### Step 6: Update Nginx for HTTPS
Replace `infra/nginx/nginx.conf` with HTTPS + HTTP-to-HTTPS redirect (replace `yourdomain.com`):
```nginx
server {
    listen 80;
    server_name api.yourdomain.com app.yourdomain.com admin.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name api.yourdomain.com;
    ssl_certificate /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://backend:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 443 ssl;
    server_name app.yourdomain.com;
    ssl_certificate /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://web_app:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 443 ssl;
    server_name admin.yourdomain.com;
    ssl_certificate /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://admin_panel:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
And in `docker-compose.yml`, mount `/etc/letsencrypt:/etc/letsencrypt:ro` under the `nginx` service volumes.

### Step 7: Build, Launch & Initialize Database
```bash
cd /opt/smart-attendance
docker compose up -d --build
```
Verify all containers are healthy:
```bash
docker compose ps
curl https://api.yourdomain.com/api/v1/health
```
Create your initial Super Admin (or run seed for testing, then change passwords immediately):
```bash
docker exec -it attendance_backend npm run seed
```

---

## 3. Build Flutter Android App for Production

On your local machine inside `mobile_app/`:
```bash
flutter pub get
flutter build apk --release --dart-define=API_BASE_URL=https://api.yourdomain.com/api/v1
```
Output APK: `mobile_app/build/app/outputs/flutter-apk/app-release.apk`
For Google Play Store:
```bash
flutter build appbundle --release --dart-define=API_BASE_URL=https://api.yourdomain.com/api/v1
```

---

## 4. Automated Daily Database Backups

Make the backup script executable and schedule a daily 2:00 AM cron job:
```bash
chmod +x /opt/smart-attendance/infra/scripts/backup_db.sh
(crontab -l 2>/dev/null; echo "0 2 * * * /opt/smart-attendance/infra/scripts/backup_db.sh >> /var/log/attendance_backup.log 2>&1") | crontab -
```

---

## 5. Pre-Launch Checklist

- [ ] `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` changed to unique 64-char hex strings.
- [ ] `POSTGRES_PASSWORD` changed from default.
- [ ] Default seeded passwords (`superadmin@example.com`, `admin@example.com`) changed or removed.
- [ ] HTTPS working on `api.`, `app.`, and `admin.` domains.
- [ ] Camera & GPS permissions tested on mobile Chrome/Safari over HTTPS.
- [ ] `backup_db.sh` cron job tested.


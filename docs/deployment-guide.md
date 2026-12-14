# Hotel Signature Inn — Production & HTTPS Deployment Guide

This guide covers deploying Hotel Signature Inn to either a **Cloud VPS (Ubuntu + Nginx + Let's Encrypt HTTPS + PM2)** or a **Managed Cloud Platform (Render / Railway + Vercel)**.

---

## 1. Pre-Deployment Security Checklist
1. **MongoDB Atlas:**
   - Enable TLS (default on `mongodb+srv://`).
   - Create a dedicated database user with **Read and write to any database** (not Atlas Admin).
   - Restrict Atlas **Network Access** to your Cloud VPS IP or Managed Cloud outbound IPs.
2. **Strong Secrets (`backend/.env`):**
   - Generate a 64-character `JWT_SECRET`:
     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```
   - Set `STAFF_REGISTRATION_CODE` to a private property invite secret so random visitors cannot self-register staff accounts on `/login`.
   - Set `NODE_ENV=production` and `ENFORCE_HTTPS=true`.
   - Set `FRONTEND_URL=https://concierge.yourdomain.com` (ensures all generated guest QR codes encode your public HTTPS URL).

---

## 2. Option A: Single Cloud VPS (Ubuntu + Nginx HTTPS + PM2)

In single-server mode (`SERVE_FRONTEND_DIST=true`), Express serves the compiled React frontend (`frontend/dist`), REST API (`/api`), and Socket.IO (`/socket.io`) behind Nginx with Let's Encrypt TLS.

### Step 1: Build Both Apps
```bash
git clone <your-repo-url> /var/www/hotel-signature-inn
cd /var/www/hotel-signature-inn
npm run install:all
npm run build
```

### Step 2: Configure `backend/.env`
```env
NODE_ENV=production
PORT=5000
HOTEL_NAME="Hotel Signature Inn"
FRONTEND_URL=https://concierge.yourdomain.com
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/hotel_signature_inn?retryWrites=true&w=majority
JWT_SECRET=<your-64-char-random-secret>
STAFF_REGISTRATION_CODE=<your-private-staff-invite-code>
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-6-luna
OPENAI_REASONING_EFFORT=none
ENFORCE_HTTPS=true
SERVE_FRONTEND_DIST=true
```

### Step 3: Seed Initial Departments, Rooms & Admin Account
```bash
SEED_STAFF_PASSWORD="YourStrongAdminPassword!2026" npm run seed
```

### Step 4: Start Backend with PM2
```bash
npm install -g pm2
cd /var/www/hotel-signature-inn/backend
pm2 start dist/server.js --name hotel-signature-inn
pm2 save
pm2 startup
```

### Step 5: Nginx HTTPS + Socket.IO Reverse Proxy (`/etc/nginx/sites-available/signatureinn`)
```nginx
server {
    listen 80;
    server_name concierge.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name concierge.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/concierge.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/concierge.yourdomain.com/privkey.pem;

    # REST API & Static React SPA
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Socket.IO WebSocket Upgrade
    location /socket.io/ {
        proxy_pass http://127.0.0.1:5000/socket.io/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
```

---

## 3. Option B: Managed Cloud Split Hosting (Render + Vercel)

1. **Backend (Render / Railway Web Service):**
   - Root Directory: `backend`
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
   - Set `FRONTEND_URL` to your Vercel URL (e.g., `https://hotel-signature-inn.vercel.app`) and `SERVE_FRONTEND_DIST=false`.

2. **Frontend (Vercel / Netlify):**
   - Root Directory: `frontend`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variables:
     - `VITE_API_BASE_URL=https://your-backend.onrender.com/api`
     - `VITE_SOCKET_URL=https://your-backend.onrender.com`
   - Configure SPA rewrite (`/*` → `/index.html`) so scanning `/chat/:qrToken` routes to React Router cleanly.

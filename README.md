# Hotel Signature Inn — QR-Based AI Guest Management System

A real-time, multi-language QR-based hotel guest management and automated department request-routing platform.

## Tech Stack
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + Socket.IO Client
- **Backend:** Node.js + Express + TypeScript + Socket.IO
- **Database:** MongoDB Atlas + Mongoose
- **Authentication:** JWT + RBAC (`admin`, `reception`, `department_staff`, `guest`)
- **AI Module:** Dedicated OpenAI LLM service (`backend/src/modules/ai`) for multi-language Q&A, department routing, Reception fallback, and request-completion notifications
- **Security:** Helmet, CORS, Zod input validation, rate limiting, checkout QR revocation

## Project Structure
- `backend/` — Express + TypeScript REST API, Socket.IO real-time server, and modular domain services
- `frontend/` — React + TypeScript portals for Guests (`/chat/:qrToken`), Department Staff (`/department`), Reception (`/reception`), and Admins (`/admin`)
- `docs/` — Architecture, API, and deployment documentation

## Quick Start (Development)

### 1. Backend
```bash
cd backend
npm install
# Add MONGODB_URI and OPENAI_API_KEY in backend/.env
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

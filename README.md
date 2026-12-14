# Hotel Signature Inn — QR-Based AI Guest Management System

A real-time, multilingual QR-based hotel guest concierge and automated department request-routing platform built with React, Node.js/Express, TypeScript, MongoDB Atlas, Socket.IO, and the OpenAI API (**GPT-6 Luna**).

## Key Capabilities
- **Unique Per-Guest QR Passes:** Every guest checked into a room receives a unique cryptographic QR pass verified via **Room Number + Last Name**, automatically revoked the instant Reception clicks **Check Out**.
- **Phone Wi-Fi Ready Out-of-the-Box:** Automatically detects your active Wi-Fi IPv4 address in local development so scanning QR codes from a mobile phone on the same Wi-Fi opens the guest chat directly.
- **Multilingual AI Concierge (`backend/src/modules/ai`):** Guests chat in any language; **GPT-6 Luna (`gpt-6-luna`)** via the official OpenAI API answers hotel/menu questions from the managed Knowledge Base, seeks guest permission before placing any menu order, and formats actionable orders/requests in **English** for staff (`Order generated: Chicken Soup for Room No: 101 / Mr. Winston`), falling back to **Reception** whenever unsure.
- **Real-Time Department Routing & Completion Notifications:** Live Socket.IO queues with Web Audio chime alerts for *Housekeeping*, *Restaurant*, *Maintenance*, *Concierge*, and *Reception*. Clicking **Mark Completed** sends an AI-generated confirmation back to the guest's chat in their language.
- **Full Admin & Reception Suite:** Left-sidebar operations portal in a high-contrast Off-White, Gold & Black hospitality theme with multi-guest check-in, printable QR cards, menu/knowledge CRUD, staff registration & RBAC, ticket reassignment, and Admin chat/request cleanup controls.

---

## Project Structure
- `backend/` — Express + TypeScript REST API, Socket.IO server, separate OpenAI module, Mongoose schemas, and Vitest test suites
- `frontend/` — React + TypeScript + Tailwind CSS portals (`/chat/:qrToken`, `/login`, `/department`, `/reception`, `/admin`)
- `docs/` — [Architecture](docs/architecture.md), [API & Socket Reference](docs/api-reference.md), and [Production HTTPS Deployment Guide](docs/deployment-guide.md)

---

## Local Setup & Running

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure `backend/.env`
Copy `backend/.env.example` to `backend/.env` and add your credentials:
- `MONGODB_URI=` *(your MongoDB Atlas connection string)*
- `OPENAI_API_KEY=` *(your OpenAI `sk-...` API key)*
- `OPENAI_MODEL=gpt-6-luna` *(defaults to GPT-6 Luna on the OpenAI API)*

*(Optional)* Seed default departments, rooms, menu items, and demo staff accounts (`Signature@123`):
```bash
npm run seed
```

### 3. Start Backend & Frontend
```bash
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev
```
- **Laptop:** Open `http://localhost:5173`
- **Phone QR Scan:** Connect your phone to the **same Wi-Fi network** as your laptop and scan any room QR pass generated in **Reception & QR**!

---

## Verification & Production Build
```bash
npm test
npm run build
```

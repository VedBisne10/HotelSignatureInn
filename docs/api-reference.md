# Hotel Signature Inn — REST API & Socket.IO Reference

Base URL: `/api`

---

## 1. Health & Diagnostics
- `GET /api/health` — Public health check returning database status, AI configuration status, and uptime.

## 2. Authentication & RBAC (`/api/auth`)
- `POST /api/auth/staff/register` — Creates a new hashed staff account directly in MongoDB Atlas (`admin`, `reception`, `department_staff`) and returns a Staff JWT.
- `POST /api/auth/staff/login` — Staff email + password login issuing a Staff JWT.
- `GET /api/auth/guest/qr/:qrToken` — Public check confirming whether a stay QR token is active or checked out/expired.
- `POST /api/auth/guest/verify` — Verifies `{ qrToken, roomNumber, lastName }` (case-insensitive) for any registered guest in the room and issues a Guest JWT.
- `GET /api/auth/me` — Returns current authenticated Staff or Guest session.

## 3. Stays & Per-Guest QR Codes (`/api/guest-sessions` & `/api/qr-codes`)
*(Roles: `admin`, `reception`)*
- `GET /api/guest-sessions?status=active|checked_out` — Lists stays with dynamically synced QR passes.
- `POST /api/guest-sessions/check-in` — Checks in 1–12 guests for a room and generates a unique QR token + PNG Data URL for every guest.
- `GET /api/guest-sessions/:stayId` — Retrieves stay details and QR passes.
- `POST /api/guest-sessions/:stayId/guests` — Adds a roommate mid-stay and issues their unique QR code.
- `POST /api/guest-sessions/:stayId/check-out` — Marks stay `checked_out`, revokes all QR codes & active Guest JWTs immediately, frees the room, and broadcasts `stay:checked_out`.
- `GET /api/qr-codes/stay/:stayId` — Lists QR passes for a stay.
- `POST /api/qr-codes/:qrId/regenerate` — Revokes and reissues a single guest QR code.
- `PATCH /api/qr-codes/:qrId/revoke` — Revokes an individual QR code.

## 4. Multilingual AI Chat (`/api/chat` & `/api/ai`)
- `GET /api/chat/history` *(Guest)* — Returns stay messages, live stay requests, and quick-reply chips.
- `POST /api/chat/message` *(Guest, rate-limited)* — Sends guest message → runs OpenAI module → replies in guest's language → routes English ticket to `housekeeping`, `restaurant`, `maintenance`, `concierge`, or `reception` (fallback when unsure).
- `GET /api/chat/stay/:stayId` *(`admin`, `reception`)* — Views a stay's chat transcript.
- `DELETE /api/chat/stay/:stayId` *(`admin`)* — Deletes a stay's chat history and broadcasts `chat:cleared`.
- `POST /api/ai/preview` *(`admin`, `reception`)* — Dry-run tests AI routing against live Knowledge Base without creating a ticket.

## 5. Service Requests & Routing (`/api/requests`)
- `GET /api/requests/my-stay` *(Guest)* — Lists requests belonging to the guest's stay.
- `GET /api/requests` *(Staff — auto-scoped to assigned department for `department_staff`)* — Lists routed tickets.
- `PATCH /api/requests/:requestId/status` *(Staff)* — Updates status (`pending` → `in_progress` → `completed`); marking `completed` automatically sends an AI-generated completion message in the guest's language.
- `PATCH /api/requests/:requestId/reassign` *(`admin`, `reception`)* — Reassigns a ticket to another department.
- `DELETE /api/requests/:requestId` *(`admin`)* — Deletes a single request card.
- `DELETE /api/requests/clear?scope=completed|all` *(`admin`)* — Bulk-clears completed or all requests.

## 6. Knowledge Base, Menu, Staff, Rooms & Analytics
- `GET /api/knowledge-base`, `POST /api/knowledge-base`, `PATCH /api/knowledge-base/:itemId`, `DELETE /api/knowledge-base/:itemId`
- `GET /api/employees`, `POST /api/employees`, `PATCH /api/employees/:employeeId`
- `GET /api/rooms`, `POST /api/rooms`, `PATCH /api/rooms/:roomId`
- `GET /api/hotels/profile`, `PATCH /api/hotels/profile`
- `GET /api/departments`, `PATCH /api/departments/:code`
- `GET /api/analytics/overview`

---

## 7. Real-Time Socket.IO Events
| Event | Direction | Description |
| :--- | :--- | :--- |
| `connection:ack` | Server → Client | Confirms authenticated socket connection and joined rooms (`stay:<id>`, `dept:<code>`, `admin:all`) |
| `chat:new_message` | Server → `stay:<id>` | Streams guest messages, AI replies, and AI request-completion confirmations |
| `chat:ai_typing` | Server → `stay:<id>` | Toggles typing indicator while OpenAI processes a turn |
| `chat:cleared` | Server → `stay:<id>`, `admin:all` | Notifies clients when Admin deletes a room's chat history |
| `request:created` | Server → `dept:<code>`, `admin:all`, `stay:<id>` | Pushes newly routed request (triggers audio chime on staff dashboards) |
| `request:status_updated` | Server → All | Syncs status changes (`in_progress`) |
| `request:completed` | Server → All | Syncs request completion |
| `request:reassigned` | Server → Old/New Dept & `admin:all` | Syncs department override |
| `request:deleted` / `request:cleared` | Server → All | Syncs Admin single/bulk deletion |
| `stay:checked_out` | Server → `stay:<id>`, `admin:all` | Immediately terminates active guest portal sessions upon check-out |

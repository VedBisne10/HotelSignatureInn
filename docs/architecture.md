# Hotel Signature Inn — System Architecture

## 1. Overview
Hotel Signature Inn provides every checked-in guest with a **unique QR code** linked to their stay. Scanning the QR code opens a mobile-friendly web portal verified by **Room Number + Last Name**, connecting the guest to a **multi-language AI Concierge** powered by OpenAI and backed by real-time Socket.IO department routing.

## 2. Role-Based Access Control (RBAC)
| Role | Token Type | Capabilities |
| :--- | :--- | :--- |
| `admin` | `staff` | Full control: Check-in/out, QR generation/revocation, Knowledge Base & Restaurant Menu CRUD, Staff management, live monitor & ticket reassignment |
| `reception` | `staff` | Check-in/out, QR generation/revocation, live monitor, handling fallback/escalated tickets, ticket reassignment |
| `department_staff` | `staff` | Scoped strictly to assigned department queue (`housekeeping`, `restaurant`, `maintenance`, `concierge`, `reception`) to mark requests `in_progress` or `completed` |
| `guest` | `guest` | Scoped strictly to active stay chat & request updates; automatically revoked upon checkout |

## 3. Real-Time Socket.IO Rooms
- `stay:<stayId>` — Delivers AI responses, live status updates, and AI-generated completion messages to all guests sharing the stay.
- `dept:<department>` — Pushes new incoming requests (with Web Audio chime alert) and status updates to department dashboards.
- `admin:all` — Streams all incoming requests and status transitions to Admin & Reception monitors.

## 4. Separate AI Module (`backend/src/modules/ai`)
- Connects directly to the **OpenAI API** (`https://api.openai.com/v1`) running **GPT-6 Luna** (`OPENAI_MODEL=gpt-6-luna`, `OPENAI_REASONING_EFFORT=none`).
- Replies to the guest in their **detected language** while normalizing staff tickets (`formattedRequest`) into **English** (e.g., `Order generated: Chicken Soup for Room No: 101 / Mr. Winston`).
- Automatically routes ambiguous or low-confidence requests to `reception`.
- Generates a warm completion message in the guest's language when a department marks a request `completed`.

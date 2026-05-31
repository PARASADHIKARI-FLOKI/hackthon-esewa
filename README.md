# PaySmart Backend

This backend provides a fake API server for PaySmart, using in-memory data for bills, schedules, notifications, and a mock chatbot response engine.

## What it includes

- Express.js server with CORS, Helmet, and logging
- Fake bill and schedule data for quick local testing
- Mock AI assistant behavior in `index.js`
- Endpoints for bills, schedules, summaries, notifications, and chat

## Prerequisites

- Node.js v18+
- npm

Verify the version:

```bash
node -v
npm -v
```

## Install dependencies

```bash
cd backend
npm install
```

## Run the server

- `npm run dev` — start with `nodemon` for local development
- `npm start` — start the server with Node

```bash
cd backend
npm run dev
```

The backend listens on `http://localhost:3000` by default.

## API endpoints

- `GET /` — health check
- `POST /api/chat` — send a chatbot message
- `POST /api/session/start` — start a session and receive an opening reminder
- `GET /api/bills/overdue` — list overdue bills
- `GET /api/bills/upcoming` — list upcoming bills
- `POST /api/bills/:id/pay` — mark a bill as paid
- `GET /api/schedules/missed` — list missed auto-pay schedules
- `POST /api/schedules/:id/retry` — retry a missed schedule
- `GET /api/summary` — dashboard summary metrics
- `GET /api/notifications` — fetch active user notifications
- `POST /api/notifications/:id/dismiss` — dismiss a notification
- `POST /api/notifications/:id/snooze` — snooze a notification
- `POST /api/seed` — reset demo data to default state

## Notes

- All data is stored in memory, so restarting the backend resets the demo data.
- The chatbot is keyword-driven from `fakeAI()` inside `backend/index.js`.
- This backend is intended for local demo/testing only.

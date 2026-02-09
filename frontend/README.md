# Restaurant Menu Catalog – Frontend

React + Vite + Tailwind frontend for the Restaurant Menu Catalog. Connects to the Express backend for API and Socket.IO real-time updates.

## Features

- **Restaurant Admin Dashboard** (multi-tenant, one dashboard per restaurant)
  - Drag-and-drop menu builder (categories and items)
  - Real-time preview panel (updates via WebSocket)
- **Customer-facing menu view**
  - Responsive, mobile-first
  - Language selector with browser auto-detection
  - Accessibility: skip link, focus styles, high-contrast toggle, screen-reader friendly
- **QR Code Manager**
  - Custom QR designer (colors, size)
  - Bulk generation (e.g. Table 1, Table 2, …)
  - Print-ready template (opens in new window for print)
- **Analytics Dashboard**
  - Engagement metrics (views, clicks, shares, favorites, scans)
  - Scans over time (line chart)
  - Scans by device (pie chart)
  - Menu item popularity (bar chart)
  - Export CSV and PDF reports

## Setup

1. **Install**: `npm install`
2. **Env**: Copy `.env.example` to `.env` if you need to override API URL (dev uses Vite proxy to backend).
3. **Run**: `npm run dev` (frontend on http://localhost:3000; API proxied to backend).
4. **Build**: `npm run build` then `npm run preview` to test production build.

## Tech

- React 18, React Router 6, Vite 5
- Tailwind CSS 3
- @dnd-kit (drag-and-drop)
- Recharts (charts)
- Socket.IO client (real-time)
- jsPDF + jspdf-autotable (PDF export)

## Backend

Ensure the backend is running on port 5000 (or set Vite proxy in `vite.config.js`). Frontend uses:

- `POST/GET /api/auth/*` – login, register, me, API keys
- `GET/POST/PUT/DELETE /api/menus`, `/api/categories`, `/api/items` – menu CRUD
- `GET /api/restaurants/:id/menus`, `/api/restaurants/:id/qr`, `/api/restaurants/:id/analytics/*` – dashboard data
- `POST /api/qr`, `GET /api/scan/:shortCode` – QR create and scan
- `GET /api/menu/:restaurantId`, `/api/menu/slug/:slug` – public menu (customer view)
- WebSocket (Socket.IO) for real-time menu/translation updates

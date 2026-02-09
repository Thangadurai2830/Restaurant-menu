# Restaurant Menu Catalog

Digital menu system with **QR codes**, **real-time updates**, and **multi-language** support. Built for restaurants, cafes, and food chains.

## Features

- **Digital menu catalog** with categories and items
- **QR codes** per menu/table with scan analytics and custom styling
- **Real-time updates** via WebSocket (Socket.IO) when menus or translations change
- **Multi-language** with language packs and per-item translations
- **Analytics**: item popularity, scan stats (time/device/location), engagement
- **Media**: image/video upload (Cloudinary), CDN-ready
- **API keys** for external integrations (POS, kiosks, etc.)

## Project structure

```
Restaurant Menu Site/
├── backend/          # Express + MongoDB API
│   ├── config/       # DB, Cloudinary
│   ├── models/       # User, Restaurant, Menu, QRCode, Analytics, etc.
│   ├── controllers/  # Auth, Menu, Translation, QR, Analytics, Media
│   ├── routes/       # REST + public menu routes
│   ├── middleware/   # Auth, roles, validation, upload
│   ├── services/     # QR generation, WebSocket, notifications
│   ├── server.js     # HTTP + Socket.IO server
│   ├── .env.example
│   └── README.md
├── frontend/         # React + Vite + Tailwind
│   ├── src/
│   │   ├── components/  # Layout, MenuBuilderEditor, MenuPreview, Sortable*, etc.
│   │   ├── contexts/   # AuthContext
│   │   ├── hooks/      # useSocket
│   │   ├── lib/        # api client
│   │   ├── pages/      # auth, admin (Dashboard, MenuBuilder, QRManager, Analytics), menu (MenuView)
│   │   └── main.jsx, App.jsx, index.css
│   ├── .env.example
│   └── README.md
└── README.md
```

## Quick start

### Backend

1. **Prerequisites**: Node.js 18+, MongoDB
2. **Install**: `cd backend && npm install`
3. **Configure**: copy `backend/.env.example` to `backend/.env` and set:
   - `MONGODB_URI` (e.g. `mongodb://localhost:27017/restaurant-menu-catalog`)
   - `JWT_SECRET`
   - Optional: `CLOUDINARY_*` for media and QR image storage
4. **Run**: `npm run dev` (from `backend/`) → API at `http://localhost:5000/api`, WebSocket on same origin

See **backend/README.md** for full API and WebSocket details.

### Frontend

1. **Install**: `cd frontend && npm install`
2. **Run**: `npm run dev` → app at `http://localhost:3000` (proxies `/api` and Socket.IO to backend)
3. **Build**: `npm run build` then `npm run preview` for production

See **frontend/README.md** for features (admin dashboard, menu builder, QR manager, analytics, customer menu view).

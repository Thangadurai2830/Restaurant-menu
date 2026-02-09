# Restaurant Menu Catalog – Backend

Digital menu system with QR codes, real-time updates, and multi-language support. Target: restaurants, cafes, food chains.

## Features

- **Authentication**: JWT-based owner/login, roles (Owner/Manager/Staff), API key generation for integrations
- **Menu Management**: CRUD for menus, categories, items; versioning and history; seasonal/scheduled menus
- **Multi-Language**: Language packs and per-entity translations; real-time translation updates
- **QR Codes**: Dynamic QR generation, scan analytics, custom styling per restaurant
- **Analytics**: Item popularity, scan analytics (time/device/location), engagement metrics
- **Real-Time**: WebSocket (Socket.IO) for live menu and translation updates; offline-friendly design
- **Media**: Image/video upload (Cloudinary), optimization, gallery for menu items

## Setup

1. **Install dependencies**

   ```bash
   cd backend && npm install
   ```

2. **Environment**
   - Copy `.env.example` to `.env`
   - Set `MONGODB_URI` (e.g. `mongodb://localhost:27017/restaurant-menu-catalog`)
   - Set `JWT_SECRET`
   - Optionally set Cloudinary vars for media and QR image storage; QR still works without it (data URL).

3. **Run**
   ```bash
   npm run dev
   ```
   Server: `http://localhost:5000`  
   WebSocket: same server, Socket.IO path default.

## API Overview

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`  
  API keys: `POST /api/auth/api-keys`, `GET /api/auth/api-keys`, `DELETE /api/auth/api-keys/:keyId`

- **Public menu (no auth)**
  - `GET /api/menu/slug/:slug` – menu by restaurant slug
  - `GET /api/menu/:restaurantId/:menuId?` – menu by IDs; `?lang=` for language
  - `GET /api/restaurants/:restaurantId/language/:language` – language pack
  - `GET /api/scan/:shortCode` – record QR scan and get redirect URL

- **Menus (auth + restaurant access)**
  - Menus: `POST /api/menus`, `GET /api/restaurants/:restaurantId/menus`, `GET /api/menus/:menuId`, `PUT /api/menus/:menuId`, `DELETE /api/menus/:menuId`, `GET /api/menus/:menuId/history`, `GET /api/restaurants/:restaurantId/menus/scheduled`
  - Categories: `POST /api/categories`, `PUT /api/categories/:categoryId`, `DELETE /api/categories/:categoryId`
  - Items: `POST /api/items`, `PUT /api/items/:itemId`, `DELETE /api/items/:itemId`

- **Translations**: `POST /api/language-packs`, `GET /api/restaurants/:restaurantId/language-packs`, `GET /api/restaurants/:restaurantId/language-packs/:language`, `POST /api/translations`, `GET /api/translations/:entityType/:entityId`, `POST /api/translations/bulk`

- **QR**: `POST /api/qr`, `GET /api/restaurants/:restaurantId/qr`, `GET /api/qr/:qrId`, `PUT /api/qr/:qrId`, `GET /api/qr/:qrId/analytics`

- **Analytics**: `POST /api/analytics/event`, `GET /api/restaurants/:restaurantId/analytics/popularity`, `GET /api/restaurants/:restaurantId/analytics/scans`, `GET /api/restaurants/:restaurantId/analytics/engagement`

- **Media**: `POST /api/media/upload/image`, `POST /api/media/upload/video`, `GET /api/restaurants/:restaurantId/media`, `DELETE /api/media/:mediaId`, `PUT /api/media/reorder`

Use `Authorization: Bearer <token>` or `Authorization: ApiKey <key>` for protected routes. For restaurant-scoped routes, send `restaurantId` in body/query/path as required.

## WebSocket (Socket.IO)

- Connect with optional `auth: { token }` or `auth: { restaurantId }`.
- Join room: `subscribe_restaurant` with `restaurantId`.
- Events received: `menu_update` (event, payload), `translation_update` (language). Use these for real-time UI and offline sync.

## Tech Stack

- Node.js, Express, MongoDB (Mongoose), JWT, Socket.IO, express-validator, multer, qrcode, Cloudinary (optional).

# Database Schema (MongoDB)

## 1. RESTAURANTS

- **restaurantName** (String, required)
- **slug** (String, unique) – for URLs
- **ownerId** (ObjectId → Users)
- **contact**: `{ phone, email, address: { street, city, state, country, postalCode } }`
- **branding**: `{ logo, colors: { primary, secondary, accent }, font }`
- **subscription**: `{ plan, status, expiresAt }`
- **settings**: `{ languages[], defaultLanguage, currency, taxSettings: { enabled, rate, inclusive } }`
- Virtual: **name** (from restaurantName), **defaultLanguage** (from settings)

## 2. USERS

- **email** (String, unique), **password** (hash), **name**
- **role**: `'owner' | 'manager' | 'staff'`
- **restaurantId** (ObjectId → Restaurants)
- **permissions** (Array of strings)
- **lastLogin** (Date)

## 3. MENUS

- **restaurantId** (ObjectId), **name**, **description**
- **type**: `'main' | 'breakfast' | 'bar' | 'seasonal' | 'other'`
- **status**: `'active' | 'draft' | 'scheduled'`
- **version** (Number)
- **categories** (Array of ObjectIds → Categories)
- **schedule**: `{ startDate, endDate, daysOfWeek[], timeSlots[] }`
- **isDefault**, **isActive**

## 4. CATEGORIES (MenuCategory)

- **restaurantId** (ObjectId), **menuId** (ObjectId), **name**, **description**
- **order** / **sortOrder** (Number)
- **translations**: `{ en: { name, description }, es: {}, fr: {}, ... }`
- **image**, **isActive**

## 5. MENU ITEMS (MenuItem)

- **restaurantId**, **menuId**, **categoryId**
- **name**, **description**, **price**, **currency**
- **variants**: `[{ name, priceDelta }]`
- **dietaryInfo** / **dietaryTags** (Array)
- **allergens**, **images[]**, **video**
- **popularityScore** (Number)
- **translations** (Map: lang → { name, description })
- **modifiers**: `[{ name, options: [{ name, price }], required, maxChoices }]`
- **sortOrder**, **isAvailable**, **isFeatured**, **calories**

## 6. QR CODES (QRCode)

- **restaurantId**, **menuId**
- **tableNumber** (String)
- **shortCode** (String, unique), **url** / **targetUrl**
- **scanCount** (Number), **lastScanned** (Date)
- **design**: `{ color, logo, frame, foreground, background, size, margin }`
- **imageUrl**, **isActive**

## 7. ANALYTICS (unified)

- **restaurantId**, **eventType** (e.g. `'scan'`, `'item_view'`, `'language_change'`)
- **data** (Mixed) – event-specific payload
- **timestamp**, **userAgent**, **device**, **language**
- **location**: `{ country, city, coordinates }`
- **sessionId**, **referrer**

Legacy collections **ScanAnalytics** and **MenuAnalytics** are still written for backward compatibility; new events are also written to **Analytics**.

## Other collections

- **MenuVersion** – menu versioning/history
- **LanguagePack**, **Translation** – multi-language packs and per-entity translations
- **ApiKey** – API keys for external integrations
- **Media** – image/video references (Cloudinary)

# 🌾 AgriTradeHub

> **Full-Stack Farm-to-Market Digital Marketplace** — Connecting farmers directly with buyers with private farmer inventory, official AGMARKNET regional pricing, regional warehouse logistics, transparent cost breakdowns, and multi-language Indian UI.

[![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=fff)](https://vercel.com)
[![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=000)](https://agritradehub-6pr2.onrender.com/api/health)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=fff)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=fff)](https://www.postgresql.org/)

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Architecture](#-architecture)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Pages & Role Separation](#-pages--role-separation)
- [Data Model](#-data-model)
- [User Flows](#-user-flows)
- [Getting Started Locally](#-getting-started-locally)
- [Environment Variables](#-environment-variables)
- [Deployment (Vercel + Render)](#-deployment-vercel--render)

---

## 📌 Overview

AgriTradeHub is a full-stack agricultural marketplace built to give farmers fair regional pricing and buyers full cost transparency:

- **Strict Role-Separated Interfaces:** Farmers operate inside the **Farmer Dashboard** (`dashboard.html`) with no buying/cart access; Customers browse, filter by farmer/region, pay online or via COD, and track deliveries.
- **Private-by-Default Farmer Inventory:** Products added by a farmer default to `private` (visible and editable **only** by the owning farmer) and can be published (`public`) anytime.
- **Official Regional Gov Pricing (AGMARKNET / `data.gov.in`):** Uses live geolocation (reverse geocoded) or manual State/City/Area selection + crop condition (`FAQ`, `Grade A`, `Organic`) to show official government mandi benchmarks before farmers set prices and while customers shop.
- **Regional Warehouse & Cost Transparency:** Orders route through a Regional Agri-Warehouse for the customer's area, displaying the exact split between **100% Farmer Direct Payout**, **Warehouse → Customer Transport**, and a **Minimal Platform Maintenance Fee (`2%`, `₹5–₹25` cap)**.
- **9 Indian Languages:** Instant client-side switching across English, हिन्दी, मराठी, தமிழ், తెలుగు, বাংলা, ગુજરાતી, ਪੰਜਾਬੀ, and ಕನ್ನಡ.

---

## 🏗 Architecture

```mermaid
graph TB
    subgraph Frontend["Frontend (Vercel Static Hosting)"]
        HTML["HTML5 Pages<br/>index, products, mandi-prices, cart, orders, dashboard, login, register"]
        CSS["CSS3<br/>style.css"]
        I18N["js/i18n.js<br/>9 Indian Languages"]
        APIJS["js/api.js<br/>REST Client + Auth Headers"]
        MAINJS["js/main.js<br/>Role Guards, Location, Gov UI, Checkout"]
    end

    subgraph Backend["Backend API (Render Web Service - Node.js + Express)"]
        SERVER["backend/server.js<br/>REST Endpoints + CORS"]
        AUTH["backend/middleware/auth.js<br/>JWT + Role Enforcement"]
        GOV["backend/govPricing.js<br/>AGMARKNET + Warehouse + Transport + Reverse Geocode"]
        DBJS["backend/db.js<br/>DB Repository + Auto Migrations"]
    end

    subgraph Storage["Persistence & External Services"]
        PG["PostgreSQL (DATABASE_URL)<br/>Users, Products, Cart, Orders, Reviews, Mandi"]
        JSONDB["Local Dev Fallback<br/>backend/data/db.json"]
        DATAGOV["data.gov.in / AGMARKNET<br/>(Optional DATA_GOV_API_KEY)"]
        NOMINATIM["OpenStreetMap Nominatim<br/>Live Geolocation Reverse Lookup"]
    end

    HTML --> MAINJS
    I18N --> MAINJS
    MAINJS --> APIJS
    APIJS -->|HTTPS + Bearer JWT| SERVER
    SERVER --> AUTH
    SERVER --> GOV
    SERVER --> DBJS
    DBJS --> PG
    DBJS -.->|When DATABASE_URL unset| JSONDB
    GOV -.-> DATAGOV
    GOV -.-> NOMINATIM
```

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🔐 **JWT Auth & Role Isolation** | Separate **Farmer** and **Customer** interfaces; farmers cannot access cart/buying APIs (`403`), and logged-in users never see `Start Selling` or auth forms |
| 🔒 **Private Farmer Products** | Farmers add/edit/delete products in `dashboard.html`; `private` items are strictly hidden from all other users and blocked at API level (`403`) |
| 🏛️ **Official Regional Gov Pricing** | Farmers see regional AGMARKNET `Min / Modal / Max` (`₹/kg` & `₹/qtl`) by State/City/Area & Quality Grade before setting a price; customers see regional gov rates per card |
| 📍 **Live Location Detection** | `📍 Use Live Location` detects State, City/Town, and Area via browser Geolocation + `/api/location/reverse` |
| 🏭 **Regional Warehouse & Dispatch** | Customer orders appear immediately in the owning farmer's **Order & Regional Warehouse Dispatch Requests** with 1-click `Accept & Send to Warehouse` → `Dispatch` → `Delivered` |
| 💳 **Payment Methods & Pay Now** | Checkout supports **UPI / QR**, **Debit/Credit Card**, **Net Banking**, and **Cash on Delivery (COD)**, plus inline **Pay Now** on unpaid/COD orders |
| 🔍 **Full Cost Transparency** | Shows **100% Farmer Direct Payout**, **Warehouse → Customer Transport (`₹25` local / `₹49` regional / `₹89` inter-state)**, and **Minimal Platform Maintenance Fee (`2%`, `₹5–₹25`)** |
| 🌐 **Indian Languages Selector** | Switch between English, हिन्दी, मराठी, தமிழ், తెలుగు, বাংলা, ગુજરાતી, ਪੰਜਾਬੀ, and ಕನ್ನಡ across all pages |
| 🌗 **Light & Dark Theme** | Instant Light / Dark mode switcher in the header persisted across pages via `localStorage` |
| 📈 **Mandi Prices & Reviews** | Filterable mandi table by State, City/Town, Commodity, and Condition, plus customer ratings and reviews |

---

## 🛠 Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript | Multi-page responsive UI, role guards, i18n, geolocation |
| **Backend** | Node.js 20+, Express.js | REST API, JWT auth, role checks, transport & gov pricing |
| **Auth & Security** | `jsonwebtoken`, `bcryptjs`, `cors` | Password hashing, bearer tokens, owner/role authorization |
| **Database** | PostgreSQL (`pg`) + local JSON fallback | Persistent production storage with auto table creation/migrations |
| **Frontend Hosting** | Vercel | Static deployment from repo root (`vercel.json`) |
| **Backend Hosting** | Render | Express Web Service from `backend/` (`render.yaml`) |

---

## 📄 Pages & Role Separation

| Page | Route | Who Can Access | Purpose |
|------|-------|----------------|---------|
| 🏠 **Home** | `index.html` | Guests, Customers, Farmers | Guests see `Browse Products` & `Start Selling`; Customers see `Browse Products` & `My Orders`; Farmers see Farmer Portal CTA |
| 🔑 **Login** | `login.html` | Guests only | Email/password login (auto-redirects if already logged in) |
| 📝 **Register** | `register.html` | Guests only | Buyer or Farmer registration (auto-redirects if already logged in) |
| 📦 **Products** | `products.html` | Customers & Guests *(read-only for Farmers)* | Filter by search, category, farmer, and live region; shows seller name, regional warehouse, and gov rate |
| 🛒 **Cart & Checkout** | `cart.html` | **Customers only** | Delivery area/live location, warehouse transport quote, platform maintenance fee, and payment method selection |
| 📋 **My Orders** | `orders.html` | **Customers only** | 4-step tracking bar, payment status + inline Pay Now, and full cost transparency breakdown |
| 📊 **Farmer Dashboard** | `dashboard.html` | **Farmers only** | Stats, Add/Edit/Delete products, Private/Public toggle, regional gov price check, and incoming warehouse dispatch requests |
| 📈 **Mandi Prices** | `mandi-prices.html` | All users | Regional AGMARKNET rates (`₹/qtl` & `₹/kg`) filtered by live location, state, city, commodity, and condition |

---

## 💾 Data Model

```mermaid
erDiagram
    User ||--o{ Product : owns
    User ||--o{ Order : places
    User {
        int id PK
        string name
        string email
        string role "farmer | customer"
        string phone
        string avatar
    }

    Product ||--o{ Review : has
    Product {
        int id PK
        int farmer_id FK
        string name
        float price
        string unit "kg | litre | bundle | quintal | dozen"
        string category
        int stock
        string visibility "private | public"
        string region_state
        string region_city
        string region_area
        string condition_grade
        float gov_modal_price
        float rating
    }

    Order ||--o{ OrderItem : contains
    Order {
        string id PK "ORD-2026-XXXXX"
        int customer_id FK
        string status "pending | confirmed | shipped | out_for_delivery | delivered | cancelled"
        string payment_method "UPI | Card | NetBanking | COD"
        string payment_status "paid | pending_cod"
        float farmer_payout
        float transport_fee
        float platform_fee
        string delivery_state
        string delivery_city
        string delivery_area
        float total
    }

    OrderItem {
        int id PK
        string order_id FK
        int product_id FK
        int farmer_id FK
        string name
        int qty
        float price
    }
```

---

## 🔄 User Flows

### Customer Flow (Area Pricing → Payment → Tracking)
1. Open **Products** (`products.html`), click **`📍 Use Live Location`** (or select State/City/Area) to see the serving **Regional Agri-Warehouse** and **Official Gov Area Rate**.
2. Filter by **Farmer** (`#farmer-filter`), **Category**, or **Search** to see which farmer sells each item and at what price, then **Add to Cart**.
3. Open **Cart** (`cart.html`), confirm delivery area, review the transparent split (**100% Farmer Payout + Warehouse Transport + Minimal 2% Platform Fee**), pick **UPI / Card / Net Banking / COD**, and click **Pay & Place Order**.
4. Track progress in **My Orders** (`orders.html`): `1. Placed` → `2. Confirmed` → `3. Shipped` → `4. Out for Delivery` → `5. Delivered`.

### Farmer Flow (Gov Benchmark → Private/Public Inventory → Warehouse Dispatch)
1. Login as a **Farmer** (`dashboard.html`). Buying/cart options are disabled.
2. In **Add New Product**, detect live location (`📍 Live`) and choose crop **Quality/Condition** to view the official AGMARKNET regional rate before setting a price (or apply it in 1 click).
3. Save as **`Private (Visible to me only)`** or publish to **`Public`** anytime.
4. View new orders under **🔔 Order & Regional Warehouse Dispatch Requests**, click **`✅ Accept & Send to Warehouse`**, and update status through **`Dispatch from Warehouse`** → **`Delivered`**.

---

## 💻 Getting Started Locally

```bash
git clone https://github.com/ameydongre10/AgriTradeHub.git
cd AgriTradeHub/backend
npm install
npm test      # Runs 11 API integration tests (auth, privacy, farmer/customer roles, gov pricing, payments)
npm start     # Starts Express API on http://localhost:5000 (uses local JSON DB when DATABASE_URL is unset)
```

Then serve the root folder with any static server (for example `npx serve .` from the repo root); `js/api.js` automatically detects `localhost` / `127.0.0.1` and routes API requests to `http://localhost:5000/api`.

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| 👨‍🌾 Farmer 1 | `rajesh@farm.com` | `demo123` |
| 👨‍🌾 Farmer 2 | `anita@farm.com` | `demo123` |
| 👤 Customer | `priya@buyer.com` | `demo123` |

---

## 🔧 Environment Variables (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No | Server port (defaults to `5000`) |
| `JWT_SECRET` | Yes (prod) | Secret key for signing JWT auth tokens |
| `DATABASE_URL` | Yes (prod) | PostgreSQL connection string (Neon / Render Postgres). Falls back to `backend/data/db.json` locally when unset |
| `CORS_ORIGIN` | No | Comma-separated extra allowed frontend origins (all `*.vercel.app` and `localhost` origins are already allowed) |
| `DATA_GOV_API_KEY` | No | Optional free `data.gov.in` API key to fetch live daily AGMARKNET records instead of the built-in AGMARKNET reference dataset |

---

## 🌐 Deployment (Vercel + Render)

- **Backend API (Render):**
  - Web Service from `ameydongre10/AgriTradeHub` with **Root Directory:** `backend`, **Build:** `npm install`, **Start:** `npm start`, **Health Check Path:** `/api/health`.
  - Connected to PostgreSQL via `DATABASE_URL` (tables & initial seed data are created automatically on startup).
  - Live URL configured in `js/api.js`: `https://agritradehub-6pr2.onrender.com/api`.
- **Frontend (Vercel):**
  - Deployed from repo root (`./`), **Framework Preset:** `Other` (`vercel.json`).

---

<p align="center">
  Made with ❤️ for Indian Farmers<br/>
  <strong>Empowering Farmers, Enriching Lives</strong>
</p>

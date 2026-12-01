# 🍰 Pasticeri Seven – Online Ordering Website

Ordering website for **Pasticeri Seven (Sukth, Durrës)**. Customers can order sweets and **design their own cake**, and the owner gets an **admin dashboard** showing who ordered and how the business is growing.

**Stack:** Node.js + Express 5 · EJS templates · vanilla JavaScript · PostgreSQL · Chart.js
The customer-facing pages and the admin panel are in **Albanian**. Code comments are in English.

---

## Features

### For customers
| Page | What it does |
|---|---|
| `/` | Home page with a cake illustration, featured sweets and how ordering works |
| `/menu` | All products grouped by category, with a quantity picker and "Shto" (add) button |
| `/torta` | **Cake builder.** The customer picks size, tiers, shape, sponge, filling, frosting, color, decorations and a message. The cake is redrawn live as SVG, a cross-section shows the layers, and the price updates on every change |
| `/torta` – kids' themes | Superhero, princess, unicorn, dinosaur, football and space designs. The customer picks the theme colors, writes their favorite hero/character and the child's age |
| `/torta` – lettering | 6 fonts for the message, text color, and how it's made: piped cream, chocolate plaque, or an engraved wood/gold topper |
| `/galeria` | Photo gallery (uploaded photos + embedded Instagram posts) with a link to the shop's Instagram |
| `/shporta` | Cart (saved in the browser). Prices come from the server |
| `/porosit` | Checkout: name, phone, pickup or delivery, date and time, notes. Custom cakes need `CAKE_LEAD_DAYS` days' notice |
| `/porosia/:code` | Confirmation page with the order code |

### For the owner (`/admin`)
| Page | What it does |
|---|---|
| **Paneli** (dashboard) | Orders and revenue today vs yesterday, totals for the last 7/30/90 days vs the period before, a daily revenue chart, an orders-per-day chart, monthly growth, best sellers, new vs returning customers, custom-cake share and what needs preparing today and tomorrow |
| **Raporti ditor** (daily report) | The end-of-day page: everyone who ordered on a chosen date, what was sold, the total, and a printable prep list of orders due that day, with full cake details |
| **Porositë** (orders) | Search and filter by status or date, change status (E re → Konfirmuar → Në përgatitje → Gati → Përfunduar / Anuluar), call or WhatsApp the customer, **export to CSV/Excel** |
| **Produktet** (products) | Add or edit products, upload photos, hide or show items, add categories |
| **Opsionet e tortës** (cake options) | Change any cake-builder price or option without touching code |
| **Galeria** (gallery) | Upload many photos at once, or paste Instagram post links to embed them |
| **Klientët** (customers) | Every customer with number of orders, total spent and last order. Regulars get a ⭐ |

### Security
- The browser sends only product ids and quantities. **Every price is recalculated on the server** from the database, so prices can't be changed in DevTools.
- Admin passwords are hashed with bcrypt. Sessions are stored in PostgreSQL with httpOnly cookies.
- All SQL is parameterized.
- Order submissions are rate-limited.

---

## Run it locally

**Requirements:** Node.js 18 or newer, PostgreSQL 13 or newer.

```bash
# 1. Install
npm install

# 2. Create the database
createdb pasticeri_seven          # or create it in pgAdmin

# 3. Configure
cp .env.example .env              # then edit DATABASE_URL, SESSION_SECRET, ADMIN_PASSWORD, phone...

# 4. Create tables + menu + admin account
npm run db:init
npm run db:seed

#    (optional) add 90 days of fake orders to see the dashboard with data
npm run db:seed -- --demo

# 5. Start
npm run dev        # auto-restart while developing
# or
npm start
```

Open http://localhost:3000. The admin panel is at http://localhost:3000/admin and uses the username and password from `.env` (default `admin` / `Seven2026!`). **Change these before going live.**

To wipe everything and start again: `npm run db:reset` (this deletes all orders).

---

## Project structure

```
server.js              Express app, sessions, routes
db/
  schema.sql           Tables: products, categories, cake_options, customers, orders, order_items, admins
  index.js             PostgreSQL connection pool
  init.js / seed.js    Create tables / add menu, cake options, admin (+ demo orders)
lib/
  pricing.js           Server-side cart and cake price calculation (single source of truth)
  helpers.js           Money/date formatting, order statuses
routes/
  shop.js              Customer pages
  api.js               POST /api/cart/quote, POST /api/orders
  admin.js             Dashboard, report, orders, CSV, products, cake options, customers
views/                 EJS templates (views/admin/ = admin panel)
public/
  css/                 style.css (shop), admin.css (panel)
  js/cake-render.js    Draws the cake SVG (shared by builder, cart and admin)
  js/cake-builder.js   Builder logic and live price
  js/cart.js           Cart in localStorage
  js/checkout.js       Cart page and checkout
  uploads/             Product photos uploaded from admin
```

## Deploying (e.g. Render, Railway, a VPS)
1. Create a PostgreSQL database and set `DATABASE_URL`. On managed hosts you will probably also need `DATABASE_SSL=true`.
2. Set `NODE_ENV=production`, a long random `SESSION_SECRET`, and a strong `ADMIN_PASSWORD`.
3. Run `npm run db:init && npm run db:seed` once.
4. Start with `npm start`.

Note: on hosts with a temporary disk (such as Render's free tier), uploaded product photos are lost when the app redeploys. Use a persistent disk, or move uploads to Cloudinary/S3.

## Ideas for later
- SMS or WhatsApp notification to the shop when a new order arrives
- Let customers upload a reference photo with their cake design
- Online card payment (e.g. POK or Stripe)
- Several admin accounts with roles (owner / staff)

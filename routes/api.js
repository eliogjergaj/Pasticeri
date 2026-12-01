// JSON endpoints used by the browser (cart pricing + placing orders + character photo upload)
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const { pool } = require('../db');
const { quoteCart, deliveryFeeFor, PricingError } = require('../lib/pricing');
const { todayISO } = require('../lib/helpers');

const router = express.Router();

// Very small in-memory rate limit for order spam (max 8 orders / 10 min per IP)
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const list = (hits.get(req.ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 8) return res.status(429).json({ error: 'Shumë porosi në pak kohë. Provoni pas pak minutash.' });
  list.push(now);
  hits.set(req.ip, list);
  next();
}

// ---------- Character photo for the cake (kids upload their favourite hero / cartoon) ----------
const TOPPER_DIR = path.join(__dirname, '..', 'public', 'uploads', 'toppers');
fs.mkdirSync(TOPPER_DIR, { recursive: true });
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png' };
const topperUpload = multer({
  storage: multer.diskStorage({
    destination: TOPPER_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, Boolean(EXT[file.mimetype])), // JPEG / PNG only (the browser re-encodes the photo first)
});
const uploadHits = new Map();
function uploadLimit(req, res, next) { // max 20 photos / 10 min per IP
  const now = Date.now();
  const list = (uploadHits.get(req.ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 20) return res.status(429).json({ error: 'Shumë foto në pak kohë. Provoni pas pak minutash.' });
  list.push(now); uploadHits.set(req.ip, list); next();
}
router.post('/uploads/topper', uploadLimit, topperUpload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Zgjidhni një foto JPG ose PNG (deri 4 MB)' });
  res.status(201).json({ url: `/uploads/toppers/${req.file.filename}` });
});

// ---------- AI figure: customer describes it, Claude designs it, Blender builds it ----------
const figures = require('../lib/figures');
const sdkErr = require('@anthropic-ai/sdk');
const AnthropicErr = sdkErr.default || sdkErr.Anthropic;
const figHits = new Map();
let figDay = { day: '', count: 0 };
function figureLimit(req, res, next) { // per visitor: 5 / 10 min; whole shop: FIGURES_DAILY_LIMIT per day
  const now = Date.now(), today = new Date().toISOString().slice(0, 10);
  if (figDay.day !== today) figDay = { day: today, count: 0 };
  if (figDay.count >= Number(process.env.FIGURES_DAILY_LIMIT || 150)) return res.status(429).json({ error: 'Krijuesi i figurave është i zënë sot. Provoni nesër ose na shkruani në WhatsApp.' });
  const list = (figHits.get(req.ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 5) return res.status(429).json({ error: 'Ke krijuar shumë figura. Prit pak minuta dhe provo përsëri.' });
  list.push(now); figHits.set(req.ip, list); figDay.count++; next();
}
router.post('/figures', figureLimit, async (req, res) => {
  if (!figures.enabled()) return res.status(503).json({ error: 'Krijuesi i figurave me AI nuk është aktiv.' });
  const description = String(req.body.description || '').replace(/[<>\u0000-\u001f]/g, ' ').trim().slice(0, 200);
  if (description.length < 3) return res.status(400).json({ error: 'Përshkruaje figurën (p.sh. "dinozaur i gjelbër me kapelë feste")' });
  try {
    const fig = await figures.createFigure(description);
    if (fig.refused) return res.status(422).json({ error: fig.note });
    res.status(201).json(fig);
  } catch (err) {
    if (err instanceof AnthropicErr.AuthenticationError) return res.status(503).json({ error: 'AI nuk është konfiguruar (çelësi API).' });
    if (err instanceof AnthropicErr.RateLimitError) return res.status(429).json({ error: 'Shumë kërkesa te AI. Provo pas pak.' });
    if (err instanceof AnthropicErr.APIError) { console.error('Claude API', err.status, err.message); return res.status(502).json({ error: 'AI nuk u përgjigj. Provo përsëri.' }); }
    console.error(err);
    res.status(500).json({ error: 'Figura nuk u krijua. Provo një përshkrim tjetër.' });
  }
});

router.post('/cart/quote', async (req, res) => {
  try {
    const quote = await quoteCart(req.body.items);
    res.json(quote);
  } catch (err) {
    if (err instanceof PricingError) return res.status(400).json({ error: err.message });
    throw err;
  }
});

function newOrderCode() {
  const date = todayISO().slice(2).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `S7-${date}-${rand}`;
}

function validateCustomer(body, hasCake) {
  const errors = [];
  const name = String(body.name || '').trim();
  const phone = String(body.phone || '').replace(/[\s-]/g, '');
  const email = String(body.email || '').trim();
  const fulfillment = body.fulfillment === 'delivery' ? 'delivery' : 'pickup';
  const address = String(body.address || '').trim();
  const wantedDate = String(body.wantedDate || '');
  const wantedTime = String(body.wantedTime || '').slice(0, 10);
  const notes = String(body.notes || '').trim().slice(0, 500);

  if (name.length < 2 || name.length > 120) errors.push('Shkruani emrin tuaj');
  if (!/^\+?\d{8,15}$/.test(phone)) errors.push('Numri i telefonit nuk është i saktë');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push('Email-i nuk është i saktë');
  if (fulfillment === 'delivery' && address.length < 5) errors.push('Shkruani adresën për dërgesë');

  const leadDays = Number(process.env.CAKE_LEAD_DAYS || 2);
  const minDate = todayISO(hasCake ? leadDays : 0);
  const maxDate = todayISO(90);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(wantedDate) || wantedDate < minDate || wantedDate > maxDate) {
    errors.push(hasCake
      ? `Tortat e personalizuara porositen të paktën ${leadDays} ditë përpara`
      : 'Zgjidhni një datë të vlefshme');
  }

  return {
    errors,
    data: { name, phone, email: email || null, fulfillment, address: fulfillment === 'delivery' ? address : null,
            wantedDate, wantedTime: wantedTime || null, notes: notes || null },
  };
}

router.post('/orders', rateLimit, async (req, res) => {
  let quote;
  try {
    quote = await quoteCart(req.body.items);
  } catch (err) {
    if (err instanceof PricingError) return res.status(400).json({ error: err.message });
    throw err;
  }

  const { errors, data } = validateCustomer(req.body.customer || {}, quote.hasCake);
  if (errors.length) return res.status(400).json({ error: errors.join('. ') });

  const fee = deliveryFeeFor(quote.subtotal, data.fulfillment);
  const total = quote.subtotal + fee;
  const code = newOrderCode();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cust = await client.query(
      `INSERT INTO customers (name, phone, email) VALUES ($1,$2,$3)
       ON CONFLICT (phone) DO UPDATE SET name = EXCLUDED.name, email = COALESCE(EXCLUDED.email, customers.email)
       RETURNING id`,
      [data.name, data.phone, data.email]
    );
    const order = await client.query(
      `INSERT INTO orders (order_code, customer_id, customer_name, phone, email, fulfillment, address,
         wanted_date, wanted_time, notes, subtotal, delivery_fee, total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
      [code, cust.rows[0].id, data.name, data.phone, data.email, data.fulfillment, data.address,
       data.wantedDate, data.wantedTime, data.notes, quote.subtotal, fee, total]
    );
    for (const l of quote.lines) {
      await client.query(
        `INSERT INTO order_items (order_id, item_type, product_id, name, quantity, unit_price, line_total, cake_config)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [order.rows[0].id, l.type, l.productId || null, l.name, l.qty, l.unitPrice, l.lineTotal,
         l.config ? JSON.stringify(l.config) : null]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ ok: true, code, total });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

module.exports = router;

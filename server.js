require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);

const { pool } = require('./db');
const helpers = require('./lib/helpers');
const shopRoutes = require('./routes/shop');
const apiRoutes = require('./routes/api');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// uploaded files are only ever served as images (never sniffed as HTML/scripts)
app.use('/uploads', (req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d' }));
if (process.env.VERCEL) app.use('/uploads', express.static(require('./lib/uploads').UPLOAD_DIR)); // uploads live in /tmp on Vercel
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three'), { maxAge: '7d' })); // 3D cake viewer
app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'chart.js', 'dist')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: '200kb' }));

app.use(session({
  store: new PgSession({ pool, tableName: 'session', createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 12, // 12 hours
  },
}));

// asset('/css/style.css') -> '/css/style.css?v=<last modified>' so browsers always load the newest version
const fs = require('fs');
const assetVersions = new Map();
function asset(p) {
  let v = process.env.NODE_ENV === 'production' ? assetVersions.get(p) : undefined;
  if (v === undefined) {
    try { v = Math.floor(fs.statSync(path.join(__dirname, 'public', p)).mtimeMs).toString(36); } catch { v = ''; }
    assetVersions.set(p, v);
  }
  return v ? `${p}?v=${v}` : p;
}

// Variables available in every view
app.use((req, res, next) => {
  res.locals.h = helpers;
  res.locals.asset = asset;
  res.locals.shop = {
    name: process.env.SHOP_NAME || 'Pasticeri Seven',
    phone: process.env.SHOP_PHONE || '',
    address: process.env.SHOP_ADDRESS || 'Sukth, Durrës',
    deliveryFee: Number(process.env.DELIVERY_FEE || 200),
    freeDeliveryFrom: Number(process.env.FREE_DELIVERY_FROM || 3000),
    cakeLeadDays: Number(process.env.CAKE_LEAD_DAYS || 2),
    instagram: process.env.INSTAGRAM_URL || 'https://www.instagram.com/pasticeri_seven/',
    hours: process.env.SHOP_HOURS || '',
  };
  res.locals.path = req.path;
  res.locals.admin = req.session.adminId ? { username: req.session.adminName } : null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

app.use('/', shopRoutes);
app.use('/api', apiRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => res.status(404).render('404', { title: 'Faqja nuk u gjet' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (req.path.startsWith('/api')) return res.status(500).json({ error: 'Gabim në server' });
  res.status(500).render('404', { title: 'Gabim në server', message: 'Diçka shkoi keq. Provoni përsëri.' });
});

module.exports = app; // Vercel runs the exported app
if (!process.env.VERCEL) app.listen(PORT, () => console.log(`🍰 Pasticeri Seven running on http://localhost:${PORT}`));

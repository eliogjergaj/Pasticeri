// Admin panel: login, dashboard, daily report, orders, products, cake options, customers
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const db = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { STATUS, todayISO } = require('../lib/helpers');

const router = express.Router();
const LOCAL_DAY = "(o.created_at AT TIME ZONE 'Europe/Tirane')::date";
const NOT_CANCELLED = "o.status <> 'cancelled'";

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '..', 'public', 'uploads'),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
});

const flash = (req, type, text) => { req.session.flash = { type, text }; };

// ---------- Auth ----------
router.get('/login', (req, res) => {
  if (req.session.adminId) return res.redirect('/admin');
  res.render('admin/login', { title: 'Hyrje', error: null });
});

router.post('/login', async (req, res) => {
  const { username = '', password = '' } = req.body;
  const { rows } = await db.query('SELECT * FROM admins WHERE username = $1', [username.trim()]);
  const ok = rows.length && (await bcrypt.compare(password, rows[0].password_hash));
  if (!ok) return res.status(401).render('admin/login', { title: 'Hyrje', error: 'Emri ose fjalëkalimi është gabim' });
  const returnTo = req.session.returnTo || '/admin';
  req.session.regenerate((err) => {
    if (err) throw err;
    req.session.adminId = rows[0].id;
    req.session.adminName = rows[0].username;
    res.redirect(returnTo);
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/admin/login'));
});

router.use(requireAdmin);

// ---------- Dashboard ----------
router.get('/', async (req, res) => {
  const range = [7, 30, 90].includes(Number(req.query.range)) ? Number(req.query.range) : 30;
  const today = todayISO();

  const [kpi, series, top, mix, statusCounts, upcoming, customersMix, month] = await Promise.all([
    db.query(`
      SELECT
        COUNT(*) FILTER (WHERE ${LOCAL_DAY} = $1)                         AS today_orders,
        COALESCE(SUM(total) FILTER (WHERE ${LOCAL_DAY} = $1), 0)          AS today_revenue,
        COUNT(*) FILTER (WHERE ${LOCAL_DAY} = $1::date - 1)               AS yday_orders,
        COALESCE(SUM(total) FILTER (WHERE ${LOCAL_DAY} = $1::date - 1), 0) AS yday_revenue,
        COUNT(*) FILTER (WHERE ${LOCAL_DAY} > $1::date - $2::int)          AS range_orders,
        COALESCE(SUM(total) FILTER (WHERE ${LOCAL_DAY} > $1::date - $2::int), 0) AS range_revenue,
        COALESCE(SUM(total) FILTER (WHERE ${LOCAL_DAY} BETWEEN $1::date - 2*$2::int + 1 AND $1::date - $2::int), 0) AS prev_range_revenue,
        COUNT(*) FILTER (WHERE ${LOCAL_DAY} BETWEEN $1::date - 2*$2::int + 1 AND $1::date - $2::int) AS prev_range_orders
      FROM orders o WHERE ${NOT_CANCELLED}`, [today, range]),
    db.query(`
      SELECT d::date AS day,
             COUNT(o.id)::int AS orders,
             COALESCE(SUM(o.total), 0) AS revenue
      FROM generate_series($1::date - $2::int + 1, $1::date, '1 day') d
      LEFT JOIN orders o ON ${LOCAL_DAY} = d::date AND ${NOT_CANCELLED}
      GROUP BY d ORDER BY d`, [today, range]),
    db.query(`
      SELECT oi.name, SUM(oi.quantity)::int AS qty, SUM(oi.line_total) AS revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE ${NOT_CANCELLED} AND ${LOCAL_DAY} > $1::date - $2::int AND oi.item_type = 'product'
      GROUP BY oi.name ORDER BY revenue DESC LIMIT 6`, [today, range]),
    db.query(`
      SELECT oi.item_type, SUM(oi.line_total) AS revenue, SUM(oi.quantity)::int AS qty
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE ${NOT_CANCELLED} AND ${LOCAL_DAY} > $1::date - $2::int
      GROUP BY oi.item_type`, [today, range]),
    db.query(`SELECT status, COUNT(*)::int AS n FROM orders
              WHERE status IN ('new','confirmed','in_progress','ready') GROUP BY status`),
    db.query(`SELECT * FROM orders o WHERE status IN ('new','confirmed','in_progress','ready')
              AND wanted_date <= $1::date + 1 ORDER BY wanted_date, wanted_time NULLS LAST LIMIT 12`, [today]),
    db.query(`
      WITH firsts AS (SELECT customer_id, MIN(created_at) AS first_at FROM orders WHERE status <> 'cancelled' GROUP BY customer_id)
      SELECT
        COUNT(DISTINCT o.customer_id) FILTER (WHERE (f.first_at AT TIME ZONE 'Europe/Tirane')::date > $1::date - $2::int) AS new_customers,
        COUNT(DISTINCT o.customer_id) FILTER (WHERE (f.first_at AT TIME ZONE 'Europe/Tirane')::date <= $1::date - $2::int) AS returning_customers
      FROM orders o JOIN firsts f ON f.customer_id = o.customer_id
      WHERE ${NOT_CANCELLED} AND ${LOCAL_DAY} > $1::date - $2::int`, [today, range]),
    db.query(`
      SELECT to_char(date_trunc('month', ${LOCAL_DAY}), 'YYYY-MM') AS month,
             COUNT(*)::int AS orders, SUM(total) AS revenue
      FROM orders o WHERE ${NOT_CANCELLED} AND ${LOCAL_DAY} >= date_trunc('month', $1::date) - interval '5 months'
      GROUP BY 1 ORDER BY 1`, [today]),
  ]);

  res.render('admin/dashboard', {
    title: 'Paneli', range, today,
    kpi: kpi.rows[0], series: series.rows, top: top.rows, mix: mix.rows,
    statusCounts: Object.fromEntries(statusCounts.rows.map((r) => [r.status, r.n])),
    upcoming: upcoming.rows, customersMix: customersMix.rows[0], months: month.rows, STATUS,
  });
});

// ---------- End-of-day report ----------
router.get('/raport', async (req, res) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '') ? req.query.date : todayISO();
  const [orders, items, due] = await Promise.all([
    db.query(`SELECT * FROM orders o WHERE ${LOCAL_DAY} = $1 ORDER BY created_at`, [date]),
    db.query(`
      SELECT oi.name, oi.item_type, SUM(oi.quantity)::int AS qty, SUM(oi.line_total) AS revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE ${LOCAL_DAY} = $1 AND ${NOT_CANCELLED}
      GROUP BY oi.name, oi.item_type ORDER BY revenue DESC`, [date]),
    db.query(`SELECT o.*, (SELECT json_agg(json_build_object('name', name, 'qty', quantity, 'cfg', cake_config))
                           FROM order_items WHERE order_id = o.id) AS items
              FROM orders o WHERE wanted_date = $1 AND status <> 'cancelled'
              ORDER BY wanted_time NULLS LAST`, [date]),
  ]);
  const valid = orders.rows.filter((o) => o.status !== 'cancelled');
  const totals = {
    orders: valid.length,
    cancelled: orders.rows.length - valid.length,
    revenue: valid.reduce((s, o) => s + o.total, 0),
    delivery: valid.filter((o) => o.fulfillment === 'delivery').length,
    pickup: valid.filter((o) => o.fulfillment === 'pickup').length,
  };
  res.render('admin/report', { title: `Raporti ${date}`, date, orders: orders.rows, items: items.rows, due: due.rows, totals, STATUS });
});

// ---------- Orders ----------
function orderFilters(q) {
  const where = [];
  const params = [];
  if (q.status && STATUS[q.status]) { params.push(q.status); where.push(`o.status = $${params.length}`); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.from || '')) { params.push(q.from); where.push(`${LOCAL_DAY} >= $${params.length}`); }
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.to || '')) { params.push(q.to); where.push(`${LOCAL_DAY} <= $${params.length}`); }
  if (q.q) {
    params.push(`%${q.q.trim()}%`);
    where.push(`(o.customer_name ILIKE $${params.length} OR o.phone ILIKE $${params.length} OR o.order_code ILIKE $${params.length})`);
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

router.get('/porosite', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const perPage = 25;
  const { sql, params } = orderFilters(req.query);
  const [rows, count] = await Promise.all([
    db.query(`SELECT o.* FROM orders o ${sql} ORDER BY o.created_at DESC LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`, params),
    db.query(`SELECT COUNT(*)::int AS n, COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'),0) AS revenue FROM orders o ${sql}`, params),
  ]);
  res.render('admin/orders', {
    title: 'Porositë', orders: rows.rows, total: count.rows[0].n, revenue: count.rows[0].revenue,
    page, pages: Math.max(1, Math.ceil(count.rows[0].n / perPage)), q: req.query, STATUS,
  });
});

router.get('/porosite.csv', async (req, res) => {
  const { sql, params } = orderFilters(req.query);
  const { rows } = await db.query(`
    SELECT o.order_code, o.created_at, o.customer_name, o.phone, o.fulfillment, o.address, o.wanted_date,
           o.wanted_time, o.status, o.subtotal, o.delivery_fee, o.total,
           (SELECT string_agg(quantity || 'x ' || name, '; ') FROM order_items WHERE order_id = o.id) AS items
    FROM orders o ${sql} ORDER BY o.created_at DESC`, params);
  const cols = ['order_code', 'created_at', 'customer_name', 'phone', 'fulfillment', 'address', 'wanted_date', 'wanted_time', 'status', 'subtotal', 'delivery_fee', 'total', 'items'];
  const esc = (v) => {
    const s = v instanceof Date ? v.toISOString() : String(v ?? '');
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="porosite-${todayISO()}.csv"`);
  res.send(csv);
});

router.get('/porosite/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { rows } = await db.query('SELECT * FROM orders WHERE id = $1', [id]);
  if (!rows.length) return res.status(404).render('404', { title: 'Porosia nuk u gjet' });
  const [items, history] = await Promise.all([
    db.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [id]),
    db.query(`SELECT COUNT(*)::int AS n, COALESCE(SUM(total),0) AS spent FROM orders
              WHERE phone = $1 AND status <> 'cancelled'`, [rows[0].phone]),
  ]);
  res.render('admin/order', { title: rows[0].order_code, order: rows[0], items: items.rows, history: history.rows[0], STATUS });
});

router.post('/porosite/:id/status', async (req, res) => {
  const status = req.body.status;
  if (!STATUS[status]) return res.redirect(`/admin/porosite/${req.params.id}`);
  await db.query('UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2', [status, parseInt(req.params.id, 10)]);
  flash(req, 'ok', `Statusi u ndryshua në “${STATUS[status].label}”`);
  res.redirect(req.get('Referrer') || `/admin/porosite/${req.params.id}`);
});

// ---------- Products ----------
router.get('/produktet', async (req, res) => {
  const [products, categories] = await Promise.all([
    db.query(`SELECT p.*, c.name AS category_name, c.emoji,
                (SELECT COALESCE(SUM(quantity),0)::int FROM order_items WHERE product_id = p.id) AS sold
              FROM products p LEFT JOIN categories c ON c.id = p.category_id
              ORDER BY c.sort_order, p.name`),
    db.query('SELECT * FROM categories ORDER BY sort_order'),
  ]);
  res.render('admin/products', { title: 'Produktet', products: products.rows, categories: categories.rows });
});

router.get('/produktet/i-ri', async (req, res) => {
  const categories = await db.query('SELECT * FROM categories ORDER BY sort_order');
  res.render('admin/product-form', { title: 'Produkt i ri', product: {}, categories: categories.rows });
});

router.get('/produktet/:id', async (req, res) => {
  const [p, categories] = await Promise.all([
    db.query('SELECT * FROM products WHERE id = $1', [parseInt(req.params.id, 10)]),
    db.query('SELECT * FROM categories ORDER BY sort_order'),
  ]);
  if (!p.rows.length) return res.redirect('/admin/produktet');
  res.render('admin/product-form', { title: p.rows[0].name, product: p.rows[0], categories: categories.rows });
});

async function saveProduct(req, res) {
  const id = req.params.id ? parseInt(req.params.id, 10) : null;
  const name = String(req.body.name || '').trim();
  const price = Number(req.body.price);
  if (!name || !(price >= 0)) {
    flash(req, 'error', 'Emri dhe çmimi janë të detyrueshëm');
    return res.redirect(id ? `/admin/produktet/${id}` : '/admin/produktet/i-ri');
  }
  const fields = [
    parseInt(req.body.category_id, 10) || null, name, String(req.body.description || '').trim(),
    price, String(req.body.unit || 'copë').trim().slice(0, 30), req.body.is_active === 'on',
  ];
  const image = req.file ? `/uploads/${req.file.filename}` : null;
  if (id) {
    await db.query(
      `UPDATE products SET category_id=$1, name=$2, description=$3, price=$4, unit=$5, is_active=$6,
       image_url = COALESCE($7, image_url),
       image_credit = CASE WHEN $7::text IS NULL THEN image_credit ELSE NULL END WHERE id=$8`, [...fields, image, id]);
  } else {
    await db.query(
      `INSERT INTO products (category_id, name, description, price, unit, is_active, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`, [...fields, image]);
  }
  flash(req, 'ok', 'Produkti u ruajt');
  res.redirect('/admin/produktet');
}
router.post('/produktet', upload.single('image'), saveProduct);
router.post('/produktet/:id', upload.single('image'), saveProduct);

router.post('/produktet/:id/toggle', async (req, res) => {
  await db.query('UPDATE products SET is_active = NOT is_active WHERE id = $1', [parseInt(req.params.id, 10)]);
  res.redirect('/admin/produktet');
});

router.post('/kategorite', async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name) {
    const slug = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    await db.query(
      `INSERT INTO categories (name, slug, emoji, sort_order) VALUES ($1,$2,$3,(SELECT COALESCE(MAX(sort_order),0)+1 FROM categories))
       ON CONFLICT (slug) DO NOTHING`, [name, slug || `kat-${Date.now()}`, String(req.body.emoji || '🍰').slice(0, 8)]);
    flash(req, 'ok', 'Kategoria u shtua');
  }
  res.redirect('/admin/produktet');
});

// ---------- Cake builder options ----------
const CAKE_CATS = {
  size: 'Madhësia', tiers: 'Katet', shape: 'Forma', sponge: 'Biskota (pandispanja)',
  filling: 'Mbushja', frosting: 'Veshja', decoration: 'Dekorimet',
  theme: 'Temat për fëmijë', font: 'Fontet e mbishkrimit', writing: 'Si shkruhet mbishkrimi',
  photo: 'Foto e personazhit (ngarkuar nga klienti)',
  figure: 'Figurë 3D me AI (sipas përshkrimit)',
};
const THEME_ICONS = ['none', 'hero', 'princess', 'unicorn', 'dino', 'football', 'space'];
const FONT_KEYS = ['fraunces', 'greatvibes', 'pacifico', 'bangers', 'baloo', 'cinzel'];
const HEX = /^#[0-9a-f]{6}$/i;

router.get('/torta', async (req, res) => {
  const { rows } = await db.query('SELECT * FROM cake_options ORDER BY category, sort_order, id');
  const grouped = Object.fromEntries(Object.keys(CAKE_CATS).map((k) => [k, rows.filter((r) => r.category === k)]));
  res.render('admin/cake-options', { title: 'Opsionet e tortës', grouped, CAKE_CATS });
});

router.post('/torta', async (req, res) => {
  const { category, name, price } = req.body;
  if (CAKE_CATS[category] && String(name || '').trim()) {
    const meta = {};
    if (HEX.test(req.body.color || '')) meta.color = req.body.color;
    if (category === 'photo') meta.style = req.body.photoStyle === 'edible' ? 'edible' : 'wrap';
    if (category === 'theme') meta.icon = THEME_ICONS.includes(req.body.icon) ? req.body.icon : 'hero';
    if (category === 'font') meta.font = FONT_KEYS.includes(req.body.font) ? req.body.font : 'fraunces';
    if (category === 'writing') {
      const [style, material] = String(req.body.writing || 'piped').split(':');
      meta.style = ['piped', 'plaque', 'engraved'].includes(style) ? style : 'piped';
      if (meta.style === 'engraved') meta.material = material === 'gold' ? 'gold' : 'wood';
    }
    if (category === 'frosting') {
      const finish = ['ganache', 'naked', 'seminaked', 'mirror'].includes(req.body.finish) ? req.body.finish : '';
      if (finish) meta.finish = finish;
      meta.colorable = !(finish === 'naked' || finish === 'seminaked' || finish === 'ganache');
      if (!meta.colorable) meta.color = finish === 'ganache' ? '#4a2c1d' : '#f8eedd';
    }
    if (category === 'decoration') meta.icon = req.body.icon || 'sprinkles';
    if (category === 'size') {
      meta.servings = parseInt(req.body.servings, 10) || null;
      meta.bento = req.body.bento === 'on';
      meta.scale = meta.bento ? 0.56 : Math.min(1.3, Math.max(0.8, 0.75 + (meta.servings || 12) * 0.02));
    }
    if (category === 'tiers') meta.tiers = Math.min(3, Math.max(1, parseInt(req.body.tiers, 10) || 1));
    if (category === 'shape') meta.shape = ['round', 'square', 'rect', 'heart', 'number'].includes(req.body.shape) ? req.body.shape : 'round';
    await db.query(
      `INSERT INTO cake_options (category, name, price, meta, sort_order)
       VALUES ($1,$2,$3,$4,(SELECT COALESCE(MAX(sort_order),0)+1 FROM cake_options))`,
      [category, name.trim(), Number(price) || 0, JSON.stringify(meta)]);
    flash(req, 'ok', 'Opsioni u shtua');
  }
  res.redirect('/admin/torta');
});

router.post('/torta/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  await db.query('UPDATE cake_options SET name = $1, price = $2, is_active = $3 WHERE id = $4',
    [String(req.body.name || '').trim(), Number(req.body.price) || 0, req.body.is_active === 'on', id]);
  flash(req, 'ok', 'U ruajt');
  res.redirect('/admin/torta');
});

// ---------- Gallery (photos + Instagram posts) ----------
const fs = require('fs');
const INSTA_POST = /^https?:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(p|reel)\/([A-Za-z0-9_-]+)/i;

router.get('/galeria', async (req, res) => {
  const { rows } = await db.query('SELECT * FROM gallery_items ORDER BY sort_order DESC, id DESC');
  res.render('admin/gallery', { title: 'Galeria', items: rows });
});

router.post('/galeria', upload.array('photos', 20), async (req, res) => {
  const caption = String(req.body.caption || '').trim().slice(0, 200) || null;
  const files = req.files || [];
  for (const f of files) {
    await db.query(
      `INSERT INTO gallery_items (image_url, caption, sort_order)
       VALUES ($1, $2, (SELECT COALESCE(MAX(sort_order),0)+1 FROM gallery_items))`,
      [`/uploads/${f.filename}`, caption]);
  }
  flash(req, files.length ? 'ok' : 'error', files.length ? `U shtuan ${files.length} foto` : 'Zgjidhni foto JPG, PNG ose WEBP (deri 3 MB secila)');
  res.redirect('/admin/galeria');
});

router.post('/galeria/instagram', async (req, res) => {
  const links = String(req.body.urls || '').split(/\s+/).filter(Boolean);
  let added = 0;
  for (const link of links.slice(0, 30)) {
    const m = link.match(INSTA_POST);
    if (!m) continue;
    const url = `https://www.instagram.com/${m[1].toLowerCase()}/${m[2]}/`;
    const dup = await db.query('SELECT 1 FROM gallery_items WHERE instagram_url = $1', [url]);
    if (dup.rows.length) continue;
    await db.query(
      `INSERT INTO gallery_items (instagram_url, sort_order)
       VALUES ($1, (SELECT COALESCE(MAX(sort_order),0)+1 FROM gallery_items))`, [url]);
    added++;
  }
  flash(req, added ? 'ok' : 'error', added ? `U shtuan ${added} postime nga Instagram` : 'Asnjë link i vlefshëm (p.sh. https://www.instagram.com/p/ABC123/)');
  res.redirect('/admin/galeria');
});

router.post('/galeria/:id/caption', async (req, res) => {
  await db.query('UPDATE gallery_items SET caption = $1 WHERE id = $2',
    [String(req.body.caption || '').trim().slice(0, 200) || null, parseInt(req.params.id, 10)]);
  flash(req, 'ok', 'U ruajt');
  res.redirect('/admin/galeria');
});

router.post('/galeria/:id/delete', async (req, res) => {
  const { rows } = await db.query('DELETE FROM gallery_items WHERE id = $1 RETURNING image_url', [parseInt(req.params.id, 10)]);
  const img = rows[0]?.image_url;
  if (img && img.startsWith('/uploads/')) {
    fs.unlink(path.join(__dirname, '..', 'public', 'uploads', path.basename(img)), () => {});
  }
  flash(req, 'ok', 'U fshi');
  res.redirect('/admin/galeria');
});

// ---------- Customers ----------
router.get('/klientet', async (req, res) => {
  const { rows } = await db.query(`
    SELECT c.*, COUNT(o.id)::int AS orders, COALESCE(SUM(o.total),0) AS spent, MAX(o.created_at) AS last_order
    FROM customers c LEFT JOIN orders o ON o.customer_id = c.id AND o.status <> 'cancelled'
    GROUP BY c.id ORDER BY spent DESC LIMIT 200`);
  res.render('admin/customers', { title: 'Klientët', customers: rows });
});

module.exports = router;

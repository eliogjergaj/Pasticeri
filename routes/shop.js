// Customer-facing pages
const express = require('express');
const db = require('../db');
const { getActiveCakeOptions } = require('../lib/pricing');
const { todayISO } = require('../lib/helpers');

const router = express.Router();

async function loadMenu() {
  const [cats, prods] = await Promise.all([
    db.query('SELECT * FROM categories ORDER BY sort_order, id'),
    db.query('SELECT * FROM products WHERE is_active = TRUE ORDER BY category_id, name'),
  ]);
  return cats.rows.map((c) => ({ ...c, products: prods.rows.filter((p) => p.category_id === c.id) }))
    .filter((c) => c.products.length);
}

router.get('/', async (req, res) => {
  const [menu, photos, posts] = await Promise.all([
    loadMenu(),
    db.query('SELECT * FROM gallery_items WHERE image_url IS NOT NULL ORDER BY sort_order DESC, id DESC LIMIT 8'),
    db.query('SELECT * FROM gallery_items WHERE image_url IS NULL AND instagram_url IS NOT NULL ORDER BY sort_order DESC, id DESC LIMIT 3'),
  ]);
  const featured = menu.flatMap((c) => c.products.slice(0, 2).map((p) => ({ ...p, emoji: c.emoji }))).slice(0, 8);
  res.render('index', { title: 'Ëmbëlsira të freskëta në Sukth', featured, photos: photos.rows, posts: posts.rows });
});

router.get('/kreditet', async (req, res) => {
  const { rows } = await db.query(
    "SELECT name, image_url, image_credit FROM products WHERE image_credit IS NOT NULL AND image_credit <> '' ORDER BY name");
  res.render('credits', { title: 'Burimi i fotove', items: rows });
});

router.get('/galeria', async (req, res) => {
  const { rows } = await db.query('SELECT * FROM gallery_items ORDER BY sort_order DESC, id DESC');
  res.render('gallery', {
    title: 'Galeria',
    photos: rows.filter((r) => r.image_url),
    posts: rows.filter((r) => !r.image_url && r.instagram_url),
  });
});

router.get('/menu', async (req, res) => {
  const menu = await loadMenu();
  res.render('menu', { title: 'Menuja', menu });
});

router.get('/torta', async (req, res) => {
  const [options, inspo] = await Promise.all([
    getActiveCakeOptions(),
    db.query('SELECT image_url, caption FROM gallery_items WHERE image_url IS NOT NULL ORDER BY sort_order DESC, id DESC LIMIT 6'),
  ]);
  const grouped = {};
  options.forEach((o) => (grouped[o.category] ||= []).push(o));
  const aiFigures = require('../lib/figures').enabled() && (grouped.figure || []).length > 0;
  res.render('cake-builder', { title: 'Krijo tortën tënde', options: grouped, inspo: inspo.rows, aiFigures });
});

router.get('/shporta', (req, res) => {
  res.render('cart', { title: 'Shporta' });
});

router.get('/porosit', (req, res) => {
  res.render('checkout', {
    title: 'Përfundo porosinë',
    minDate: todayISO(),
    cakeMinDate: todayISO(res.locals.shop.cakeLeadDays),
  });
});

router.get('/porosia/:code', async (req, res) => {
  const { rows } = await db.query('SELECT * FROM orders WHERE order_code = $1', [req.params.code]);
  if (!rows.length) return res.status(404).render('404', { title: 'Porosia nuk u gjet' });
  const items = await db.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [rows[0].id]);
  res.render('order-success', { title: 'Faleminderit!', order: rows[0], items: items.rows });
});

module.exports = router;

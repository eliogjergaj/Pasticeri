// Seeds the menu, cake-builder options and the first admin account.
//   npm run db:seed            -> menu + cake options + admin (only if empty)
//   npm run db:seed -- --demo  -> also creates ~90 days of fake orders to try the dashboard
const bcrypt = require('bcryptjs');
const { pool } = require('./index');

const categories = [
  { name: 'Ëmbëlsira tradicionale', slug: 'tradicionale', emoji: '🍯', sort: 1 },
  { name: 'Pasta & copë torte',     slug: 'pasta',        emoji: '🍰', sort: 2 },
  { name: 'Biskota & kurabie',      slug: 'biskota',      emoji: '🍪', sort: 3 },
  { name: 'Për festa',              slug: 'festa',        emoji: '🎉', sort: 4 },
];

const products = [
  ['tradicionale', 'Bakllava me arra', 'Petë e hollë, arra dhe shurup i lehtë – si në shtëpi.', 150, 'copë'],
  ['tradicionale', 'Kadaif', 'Kadaif krokant me arra dhe shurup.', 150, 'copë'],
  ['tradicionale', 'Trilece', 'Pandispanjë e njomur me tre lloje qumështi dhe karamel.', 200, 'copë'],
  ['tradicionale', 'Sheqerpare', 'E butë, me shurup limoni dhe një arrë sipër.', 100, 'copë'],
  ['tradicionale', 'Revani', 'Revani klasik me shurup portokalli.', 120, 'copë'],
  ['tradicionale', 'Tullumba', 'Të freskëta çdo mëngjes.', 80, 'copë'],
  ['pasta', 'Tiramisu', 'Mascarpone, kafe espresso dhe kakao.', 250, 'copë'],
  ['pasta', 'Cheesecake me fruta pylli', 'Bazë biskote, krem djathi dhe salcë frutash.', 300, 'copë'],
  ['pasta', 'Ekler', 'Me krem vanilje ose çokollate.', 120, 'copë'],
  ['pasta', 'Profiterol', 'Topa brumi me krem dhe salcë çokollate.', 250, 'copë'],
  ['pasta', 'Torte napolitane', 'Shtresa petësh krokante me krem vanilje.', 200, 'copë'],
  ['pasta', 'Supë angleze', 'Krem vanilje, çokollatë dhe pandispanjë.', 200, 'copë'],
  ['biskota', 'Ballokume', 'Ballokume tradicionale Elbasani.', 1200, 'kg'],
  ['biskota', 'Kurabie', 'Kurabie me gjalpë që shkrihen në gojë.', 1100, 'kg'],
  ['biskota', 'Makarona franceze', 'Ngjyra dhe shije të ndryshme.', 100, 'copë'],
  ['biskota', 'Biskota me çokollatë', 'Me copëza çokollate të zezë.', 1000, 'kg'],
  ['festa', 'Kuti mini pasta (24 copë)', 'Përzgjedhje e pastave tona në madhësi mini.', 2400, 'kuti'],
  ['festa', 'Tavë bakllava (40 copë)', 'Për dasma, fejesa dhe festa familjare.', 5500, 'tavë'],
  ['festa', 'Kuti makarona (12 copë)', 'Dhuratë e bukur për çdo rast.', 1100, 'kuti'],
];

// [category, name, price, meta]
const cakeOptions = [
  ['size', '6–8 persona',   2500, { servings: 8,  scale: 0.82 }],
  ['size', '10–12 persona', 3500, { servings: 12, scale: 1 }],
  ['size', '15–20 persona', 5000, { servings: 20, scale: 1.12 }],
  ['size', '25–30 persona', 7000, { servings: 30, scale: 1.25 }],

  ['tiers', '1 kat',  0,    { tiers: 1 }],
  ['tiers', '2 kate', 2000, { tiers: 2 }],
  ['tiers', '3 kate', 4000, { tiers: 3 }],

  ['shape', 'E rrumbullakët', 0,   { shape: 'round' }],
  ['shape', 'Katrore',        300, { shape: 'square' }],
  ['shape', 'Drejtkëndore',   500, { shape: 'rect' }],

  ['sponge', 'Vanilje',            0,   { color: '#f3dcae' }],
  ['sponge', 'Çokollatë',          300, { color: '#5b3a29' }],
  ['sponge', 'Red velvet',         500, { color: '#a3242f' }],
  ['sponge', 'Karrotë & arra',     400, { color: '#c98a4b' }],
  ['sponge', 'Limon',              200, { color: '#f4e38a' }],

  ['filling', 'Krem vanilje',     0,   { color: '#fff3d6' }],
  ['filling', 'Krem çokollate',   200, { color: '#6d4330' }],
  ['filling', 'Nutella',          400, { color: '#7a4a2e' }],
  ['filling', 'Luleshtrydhe',     300, { color: '#e65a72' }],
  ['filling', 'Fruta pylli',      400, { color: '#7d2a5a' }],
  ['filling', 'Pistakio',         600, { color: '#a9c46c' }],
  ['filling', 'Karamel',          300, { color: '#d49a4a' }],

  ['frosting', 'Krem gjalpi',            0,    { colorable: true }],
  ['frosting', 'Shantili',               0,    { colorable: true }],
  ['frosting', 'Ganache çokollate',      500,  { colorable: false, color: '#4a2c1d' }],
  ['frosting', 'Fondant (sipërfaqe e lëmuar)', 1000, { colorable: true }],

  ['decoration', 'Luleshtrydhe të freskëta', 400, { icon: 'strawberry' }],
  ['decoration', 'Spërkatje me ngjyra',      150, { icon: 'sprinkles' }],
  ['decoration', 'Rrjedhje çokollate',       300, { icon: 'drip' }],
  ['decoration', 'Makarona',                 600, { icon: 'macaron' }],
  ['decoration', 'Lule nga kremi',           400, { icon: 'flowers' }],
  ['decoration', 'Fletë ari',                800, { icon: 'gold' }],
  ['decoration', 'Qirinj',                   100, { icon: 'candles' }],
  ['decoration', 'Topper "Gëzuar"',          500, { icon: 'topper' }],
];

// Added later – inserted into existing databases too (only categories that are still empty)
const cakeExtras = [
  // Kids' themes: the customer picks the colors and writes which hero/character they love
  ['theme', 'Pa temë',          0,    { icon: 'none' }],
  ['theme', 'Superhero',        1200, { icon: 'hero',     color: '#d62839', kids: true }],
  ['theme', 'Princeshë',        1000, { icon: 'princess', color: '#f48fb1', kids: true }],
  ['theme', 'Njëbrirësh',       1200, { icon: 'unicorn',  color: '#c9a7eb', kids: true }],
  ['theme', 'Dinozaur',         1000, { icon: 'dino',     color: '#5cb85c', kids: true }],
  ['theme', 'Futboll',          900,  { icon: 'football', color: '#2e7d32', kids: true }],
  ['theme', 'Hapësirë & raketë', 1000, { icon: 'space',   color: '#3f51b5', kids: true }],

  // Lettering fonts for the message
  ['font', 'Klasike',        0, { font: 'fraunces' }],
  ['font', 'Dore (elegante)', 0, { font: 'greatvibes' }],
  ['font', 'Gazmore',        0, { font: 'pacifico' }],
  ['font', 'Komike (heroi)', 0, { font: 'bangers' }],
  ['font', 'Për fëmijë',     0, { font: 'baloo' }],
  ['font', 'Mbretërore',     0, { font: 'cinzel' }],

  // How the message is made
  ['writing', 'Me krem mbi tortë',         0,   { style: 'piped' }],
  ['writing', 'Pllakë çokollate e shkruar', 300, { style: 'plaque' }],
  ['writing', 'Topper i gdhendur (dru)',    800, { style: 'engraved', material: 'wood' }],
  ['writing', 'Topper i gdhendur (ari)',    900, { style: 'engraved', material: 'gold' }],
];

const firstNames = ['Arta','Elira','Klajdi','Erion','Sara','Dea','Ana','Ermal','Besa','Endri','Jonida','Luan','Mira','Orges','Kejsi','Gentian','Alba','Redon','Fjolla','Ilir','Xhesika','Andi','Megi','Dritan','Rea'];
const lastNames  = ['Hoxha','Kola','Shehu','Leka','Dervishi','Muça','Gjoka','Basha','Hysa','Prifti','Rama','Dika','Çela','Meta','Koçi','Lami'];

const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (arr) => arr[rand(0, arr.length - 1)];

async function seedCatalog(client) {
  const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM categories');
  if (rows[0].n > 0) {
    console.log('ℹ️  Menu already exists – skipping catalog seed');
    return;
  }
  const catIds = {};
  for (const c of categories) {
    const r = await client.query(
      'INSERT INTO categories (name, slug, emoji, sort_order) VALUES ($1,$2,$3,$4) RETURNING id',
      [c.name, c.slug, c.emoji, c.sort]
    );
    catIds[c.slug] = r.rows[0].id;
  }
  for (const [cat, name, desc, price, unit] of products) {
    await client.query(
      'INSERT INTO products (category_id, name, description, price, unit) VALUES ($1,$2,$3,$4,$5)',
      [catIds[cat], name, desc, price, unit]
    );
  }
  let i = 0;
  for (const [category, name, price, meta] of cakeOptions) {
    await client.query(
      'INSERT INTO cake_options (category, name, price, meta, sort_order) VALUES ($1,$2,$3,$4,$5)',
      [category, name, price, JSON.stringify(meta), i++]
    );
  }
  console.log(`✅ Added ${categories.length} categories, ${products.length} products, ${cakeOptions.length} cake options`);
}

// Menu photos (public/img/products, free-license photos credited on /kreditet).
// Only fills products that have no photo yet, so photos uploaded from the admin are never replaced.
async function seedProductPhotos(client) {
  const photos = require('./product-photos.json');
  let n = 0;
  for (const [name, { image, credit }] of Object.entries(photos)) {
    const r = await client.query(
      'UPDATE products SET image_url = $1, image_credit = $2 WHERE name = $3 AND image_url IS NULL',
      [image, JSON.stringify(credit), name]);
    n += r.rowCount;
  }
  if (n) console.log(`✅ Added photos to ${n} products`);
}

// Shop's own cake photos + Instagram posts. Only when the gallery is empty (fresh install).
async function seedGallery(client) {
  const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM gallery_items');
  if (rows[0].n > 0) return;
  const items = require('./gallery.json');
  let i = 0;
  for (const it of items) {
    await client.query('INSERT INTO gallery_items (image_url, instagram_url, caption, sort_order) VALUES ($1,$2,$3,$4)',
      [it.image_url, it.instagram_url, it.caption, ++i]);
  }
  console.log(`✅ Added ${items.length} gallery items`);
}

// Popular styles added later. Each has a unique meta.key, so it is inserted once and
// never duplicated (the owner can rename it, change the price or hide it in the admin).
const cakeAdditions = [
  ['size',       'Bento (1–2 persona, në kuti)', 1200, { key: 'size-bento', servings: 2, scale: 0.56, bento: true }],
  ['shape',      'Zemër',                        500,  { key: 'shape-heart', shape: 'heart' }],
  ['shape',      'Numër / shkronjë',             800,  { key: 'shape-number', shape: 'number' }],
  ['frosting',   'Naked (shtresat duken)',       0,    { key: 'frost-naked', finish: 'naked', colorable: false, color: '#f8eedd' }],
  ['frosting',   'Semi-naked',                   0,    { key: 'frost-seminaked', finish: 'seminaked', colorable: false, color: '#f8eedd' }],
  ['frosting',   'Mirror glaze (me shkëlqim)',   900,  { key: 'frost-mirror', finish: 'mirror', colorable: true }],
  ['decoration', 'Vintage Lambeth (dekor me krem)', 700, { key: 'deco-lambeth', icon: 'lambeth' }],
  // fruit & sweets toppings (shown as real 3D models in the cake studio)
  ['decoration', 'Fruta pylli (mjedra & boronica)', 500, { key: 'deco-berries', icon: 'berries' }],
  ['decoration', 'Qershi',                         400, { key: 'deco-cherries', icon: 'cherries' }],
  ['decoration', 'Feta kivi',                      300, { key: 'deco-kiwi', icon: 'kiwi' }],
  ['decoration', 'Bonbone çokollate',              600, { key: 'deco-truffles', icon: 'truffles' }],
  ['decoration', 'Beze (meringa)',                 400, { key: 'deco-meringue', icon: 'meringue' }],
  ['decoration', 'Biskota çokollate me krem',      400, { key: 'deco-cookies', icon: 'cookies' }],
  // the customer's own picture of their favourite character
  ['photo', 'Personazhi mbi gjithë tortën (print i ngrënshëm)', 1500, { key: 'photo-wrap', style: 'wrap' }],
  ['photo', 'Personazhi vetëm sipër tortës',                     700, { key: 'photo-top', style: 'edible' }],
  // a figure the customer describes; Claude designs it, Blender builds the 3D model, the baker makes it in sugar paste
  ['figure', 'Figurë 3D me sheqer (krijuar me AI)', 1200, { key: 'figure-ai' }],
];

async function seedCakeAdditions(client) {
  let added = 0;
  for (const [category, name, price, meta] of cakeAdditions) {
    const r = await client.query(
      `INSERT INTO cake_options (category, name, price, meta, sort_order)
       SELECT $1::varchar, $2, $3, $4::jsonb, (SELECT COALESCE(MAX(sort_order),0)+1 FROM cake_options WHERE category = $1::varchar)
       WHERE NOT EXISTS (SELECT 1 FROM cake_options WHERE meta->>'key' = $5)`,
      [category, name, price, JSON.stringify(meta), meta.key]);
    added += r.rowCount;
  }
  if (added) console.log(`✅ Added ${added} new cake-builder options`);
}

// Safe to run on an existing shop: only fills categories that have no options yet
async function seedCakeExtras(client) {
  const { rows } = await client.query('SELECT DISTINCT category FROM cake_options');
  const have = new Set(rows.map((r) => r.category));
  const max = (await client.query('SELECT COALESCE(MAX(sort_order),0)::int AS m FROM cake_options')).rows[0].m;
  let i = max + 1, added = 0;
  for (const [category, name, price, meta] of cakeExtras) {
    if (have.has(category)) continue;
    await client.query(
      'INSERT INTO cake_options (category, name, price, meta, sort_order) VALUES ($1,$2,$3,$4,$5)',
      [category, name, price, JSON.stringify(meta), i++]
    );
    added++;
  }
  if (added) console.log(`✅ Added ${added} theme / font / lettering options`);
}

async function seedAdmin(client) {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'Seven2026!';
  const hash = await bcrypt.hash(password, 10);
  await client.query(
    `INSERT INTO admins (username, password_hash) VALUES ($1,$2)
     ON CONFLICT (username) DO NOTHING`,
    [username, hash]
  );
  console.log(`✅ Admin account ready → username: ${username}`);
}

async function seedDemoOrders(client) {
  const prods = (await client.query('SELECT id, name, price FROM products')).rows;
  const opts = (await client.query('SELECT * FROM cake_options')).rows;
  const byCat = (c) => opts.filter((o) => o.category === c);

  // Make a pool of repeat customers
  const customers = [];
  for (let i = 0; i < 45; i++) {
    const name = `${pick(firstNames)} ${pick(lastNames)}`;
    const phone = `06${pick(['7', '8', '9'])}${rand(1000000, 9999999)}`;
    const r = await client.query(
      `INSERT INTO customers (name, phone) VALUES ($1,$2)
       ON CONFLICT (phone) DO UPDATE SET name = EXCLUDED.name RETURNING id, name, phone`,
      [name, phone]
    );
    customers.push(r.rows[0]);
  }

  let count = 0;
  for (let daysAgo = 90; daysAgo >= 0; daysAgo--) {
    // Gentle growth over time + busier weekends
    const day = new Date();
    day.setDate(day.getDate() - daysAgo);
    const weekend = [0, 6].includes(day.getDay());
    const base = 2 + Math.round((90 - daysAgo) / 22);
    const n = rand(Math.max(1, base - 2), base + (weekend ? 4 : 1));

    for (let k = 0; k < n; k++) {
      const c = pick(customers);
      const created = new Date(day);
      created.setHours(rand(8, 21), rand(0, 59), 0, 0);
      if (created > new Date()) created.setTime(Date.now() - rand(1, 120) * 60000);

      const items = [];
      const lines = rand(1, 3);
      for (let l = 0; l < lines; l++) {
        const p = pick(prods);
        const qty = rand(1, 8);
        items.push({ type: 'product', product_id: p.id, name: p.name, qty, unit: p.price });
      }
      if (Math.random() < 0.3) {
        const parts = ['size', 'tiers', 'shape', 'sponge', 'filling', 'frosting'].map((cat) => pick(byCat(cat).slice(0, cat === 'tiers' ? 2 : undefined)));
        const decos = byCat('decoration').filter(() => Math.random() < 0.3);
        const price = [...parts, ...decos].reduce((s, o) => s + o.price, 0);
        items.push({
          type: 'custom_cake', name: `Tortë e personalizuar – ${parts[3].name}`, qty: 1, unit: price,
          config: { size: parts[0].name, tiers: parts[1].name, shape: parts[2].name, sponge: parts[3].name,
                    filling: parts[4].name, frosting: parts[5].name, decorations: decos.map((d) => d.name),
                    color: pick(['#ffffff', '#f7c6d0', '#bfe0f5', '#d9c8f0', '#c9ecd9']), message: pick(['Gëzuar!', 'Urime 18', 'Te dua mami', '']) },
        });
      }
      const subtotal = items.reduce((s, i) => s + i.unit * i.qty, 0);
      const delivery = Math.random() < 0.4;
      const fee = delivery && subtotal < 3000 ? 200 : 0;
      let status = daysAgo > 1 ? (Math.random() < 0.06 ? 'cancelled' : 'completed') : pick(['new', 'confirmed', 'in_progress', 'ready']);
      const wanted = new Date(created);
      wanted.setDate(wanted.getDate() + rand(0, 3));
      const code = `S7-${created.toISOString().slice(2, 10).replace(/-/g, '')}-${rand(100, 999)}${k}`;

      const o = await client.query(
        `INSERT INTO orders (order_code, customer_id, customer_name, phone, fulfillment, address,
           wanted_date, wanted_time, status, subtotal, delivery_fee, total, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING id`,
        [code, c.id, c.name, c.phone, delivery ? 'delivery' : 'pickup', delivery ? 'Sukth, Rr. Kryesore' : null,
         wanted.toISOString().slice(0, 10), `${rand(9, 20)}:00`, status, subtotal, fee, subtotal + fee, created]
      );
      for (const it of items) {
        await client.query(
          `INSERT INTO order_items (order_id, item_type, product_id, name, quantity, unit_price, line_total, cake_config)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [o.rows[0].id, it.type, it.product_id || null, it.name, it.qty, it.unit, it.unit * it.qty,
           it.config ? JSON.stringify(it.config) : null]
        );
      }
      count++;
    }
  }
  console.log(`✅ Created ${count} demo orders over the last 90 days`);
}

(async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await seedCatalog(client);
    await seedCakeExtras(client);
    await seedCakeAdditions(client);
    await seedProductPhotos(client);
    await seedGallery(client);
    await seedAdmin(client);
    if (process.argv.includes('--demo')) await seedDemoOrders(client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
})();

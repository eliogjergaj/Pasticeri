// All prices are calculated on the server from the database.
// The browser only sends ids + quantities, so nobody can change a price in DevTools.
const fs = require('fs');
const path = require('path');
const db = require('../db');

// Photos uploaded through /api/uploads/topper
const TOPPER_DIR = path.join(__dirname, '..', 'public', 'uploads', 'toppers');
const PHOTO_URL = /^\/uploads\/toppers\/\d+-[a-f0-9]{12}\.(jpg|png)$/;

const REQUIRED_CAKE_PARTS = ['size', 'tiers', 'shape', 'sponge', 'filling', 'frosting'];
// Optional: older carts don't have these, so a missing id falls back to the first active option
const OPTIONAL_CAKE_PARTS = ['theme', 'font', 'writing'];
const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
const HEX = /^#[0-9a-f]{6}$/i;
const MAX_QTY = 50;

class PricingError extends Error {}

function cleanQty(q) {
  const n = parseInt(q, 10);
  if (!Number.isInteger(n) || n < 1 || n > MAX_QTY) throw new PricingError('Sasi e pavlefshme');
  return n;
}

async function getActiveCakeOptions() {
  const { rows } = await db.query(
    'SELECT * FROM cake_options WHERE is_active = TRUE ORDER BY category, sort_order, id'
  );
  return rows;
}

// Turns a cake design from the browser into a priced, human-readable config
function priceCake(design, optionsById) {
  if (!design || typeof design !== 'object') throw new PricingError('Dizajni i tortës mungon');

  const parts = {};
  let price = 0;
  for (const part of REQUIRED_CAKE_PARTS) {
    const opt = optionsById.get(parseInt(design[`${part}Id`], 10));
    if (!opt || opt.category !== part) throw new PricingError(`Zgjidhni: ${part}`);
    parts[part] = opt;
    price += opt.price;
  }

  for (const part of OPTIONAL_CAKE_PARTS) {
    const raw = design[`${part}Id`];
    let opt = null;
    if (raw !== undefined && raw !== null && raw !== '') {
      opt = optionsById.get(parseInt(raw, 10));
      if (!opt || opt.category !== part) throw new PricingError(`Zgjidhni: ${part}`);
    } else {
      opt = [...optionsById.values()].find((o) => o.category === part) || null;
    }
    parts[part] = opt;
    // lettering style only costs something when there is text to write
    if (opt && !((part === 'writing' || part === 'font') && !clean(design.message, 40))) price += opt.price;
  }

  // AI-designed 3D figure (made earlier through /api/figures)
  let figure = null;
  if (design.figureId) {
    const fig = require('./figures').getFigure(String(design.figureId));
    if (!fig) throw new PricingError('Figura 3D nuk u gjet. Krijoje përsëri.');
    const opt = [...optionsById.values()].find((o) => o.category === 'figure');
    if (!opt) throw new PricingError('Figurat 3D nuk ofrohen për momentin');
    price += opt.price;
    figure = { id: fig.id, name: fig.name, description: fig.description, png: fig.png, glb: fig.glb, option: opt.name };
  }

  const decoIds = Array.isArray(design.decorationIds) ? [...new Set(design.decorationIds.map(Number))] : [];
  const decorations = decoIds.map((id) => {
    const opt = optionsById.get(id);
    if (!opt || opt.category !== 'decoration') throw new PricingError('Dekorim i pavlefshëm');
    price += opt.price;
    return opt;
  });

  const color = parts.frosting.meta.colorable === false
    ? parts.frosting.meta.color
    : (HEX.test(design.color || '') ? design.color : '#ffffff');
  const message = clean(design.message, 40);

  // Number/letter cakes and bento cakes are always a single tier
  const shapeKind = parts.shape.meta.shape || 'round';
  const bento = !!parts.size.meta.bento;
  if ((shapeKind === 'number' || bento) && (parts.tiers.meta.tiers || 1) > 1) {
    throw new PricingError(bento ? 'Torta bento bëhet vetëm me 1 kat' : 'Torta me numër bëhet vetëm me 1 kat');
  }
  if (bento && (shapeKind === 'number' || shapeKind === 'rect')) throw new PricingError('Torta bento bëhet e rrumbullakët, katrore ose zemër');
  let shapeText = '';
  if (shapeKind === 'number') {
    shapeText = String(design.shapeText || '').toUpperCase().replace(/[^0-9A-ZËÇ]/g, '').slice(0, 2);
    if (!shapeText) throw new PricingError('Shkruani numrin ose shkronjën e tortës');
  }

  // Favourite character photo (uploaded by the customer) as a topper on a stick or an edible print
  let photo = null;
  const photoUrl = String(design.photoUrl || '');
  if (photoUrl) {
    if (shapeKind === 'number') throw new PricingError('Fotoja e personazhit vendoset te tortat e rrumbullakëta, katrore ose zemër');
    if (!PHOTO_URL.test(photoUrl) || !fs.existsSync(path.join(TOPPER_DIR, path.basename(photoUrl)))) {
      throw new PricingError('Fotoja e personazhit nuk u gjet. Ngarkojeni përsëri.');
    }
    const opt = design.photoId
      ? optionsById.get(parseInt(design.photoId, 10))
      : [...optionsById.values()].find((o) => o.category === 'photo');
    if (!opt || opt.category !== 'photo') throw new PricingError('Zgjidhni si vendoset fotoja në tortë');
    price += opt.price;
    photo = {
      url: photoUrl,
      style: opt.meta.style === 'edible' ? 'edible' : 'wrap', // wrap = printed all over the cake
      option: opt.name,
      name: clean(design.photoName, 40),
    };
  }

  const themeIcon = parts.theme?.meta.icon || 'none';
  const hasTheme = themeIcon !== 'none';
  const themeColor = hasTheme ? (HEX.test(design.themeColor || '') ? design.themeColor : parts.theme.meta.color || '#d62839') : null;
  const themeNote = hasTheme ? clean(design.themeNote, 60) : '';
  const ageNum = parseInt(design.age, 10);
  const age = Number.isInteger(ageNum) && ageNum >= 1 && ageNum <= 99 ? ageNum : null;
  const textColor = HEX.test(design.textColor || '') ? design.textColor : null;

  const config = {
    ids: {
      ...Object.fromEntries(REQUIRED_CAKE_PARTS.map((p) => [`${p}Id`, parts[p].id])),
      ...Object.fromEntries(OPTIONAL_CAKE_PARTS.filter((p) => parts[p]).map((p) => [`${p}Id`, parts[p].id])),
      decorationIds: decorations.map((d) => d.id),
    },
    size: parts.size.name,
    servings: parts.size.meta.servings || null,
    tiers: parts.tiers.name,
    shape: parts.shape.name,
    shapeText: shapeText || null,
    photo,
    figure,
    sponge: parts.sponge.name,
    filling: parts.filling.name,
    frosting: parts.frosting.name,
    color,
    decorations: decorations.map((d) => d.name),
    message,
    theme: hasTheme ? parts.theme.name : null,
    themeColor,
    themeNote,
    age,
    font: message && parts.font ? parts.font.name : null,
    writing: message && parts.writing ? parts.writing.name : null,
    textColor: message ? textColor : null,
    // what the browser needs to redraw this cake (cart, admin order page)
    preview: {
      shape: shapeKind,
      shapeText: shapeText || null,
      photoUrl: photo ? photo.url : null,
      photoStyle: photo ? photo.style : null,
      figureGlb: figure ? figure.glb : null,
      figurePng: figure ? figure.png : null,
      bento,
      tiers: parts.tiers.meta.tiers || 1,
      scale: parts.size.meta.scale || 1,
      frostingType: parts.frosting.meta.finish || (/ganache/i.test(parts.frosting.name) ? 'ganache' : ''),
      spongeColor: parts.sponge.meta.color || null,
      spongeName: parts.sponge.name,
      fillingName: parts.filling.name,
      frostingName: parts.frosting.name,
      fillingColor: parts.filling.meta.color || null,
      decorations: decorations.map((d) => d.meta.icon).filter(Boolean),
      theme: themeIcon,
      themeColor,
      age,
      font: parts.font?.meta.font || 'fraunces',
      writing: parts.writing?.meta.style || 'piped',
      material: parts.writing?.meta.material || null,
      textColor,
    },
  };

  const details = [
    `${config.size} · ${config.tiers} · ${config.shape}${shapeText ? ` "${shapeText}"` : ''}`,
    `Biskota: ${config.sponge} · Mbushja: ${config.filling}`,
    `Veshja: ${config.frosting}`,
  ];
  if (hasTheme) {
    let t = `Tema: ${config.theme}`;
    if (themeNote) t += ` – ${themeNote}`;
    if (age) t += ` · Mosha ${age}`;
    details.push(t);
  }
  if (figure) details.push(`Figurë 3D: ${figure.name || 'e personalizuar'} – "${figure.description}"`);
  if (photo) details.push(`Foto e personazhit${photo.name ? ` (${photo.name})` : ''}: ${photo.option}`);
  if (config.decorations.length) details.push(`Dekorime: ${config.decorations.join(', ')}`);
  if (message) {
    details.push(`Mbishkrim: "${message}"`);
    details.push(`Shkrimi: ${config.writing || 'Me krem'} · Fonti: ${config.font || 'Klasike'}`);
  }

  return { price, config, details, name: `Tortë e personalizuar (${config.sponge})` };
}

// items: [{type:'product', productId, qty} | {type:'cake', design:{...}, qty}]
async function quoteCart(items) {
  if (!Array.isArray(items) || items.length === 0) throw new PricingError('Shporta është bosh');
  if (items.length > 40) throw new PricingError('Shumë artikuj në shportë');

  const productIds = items.filter((i) => i.type === 'product').map((i) => parseInt(i.productId, 10));
  const products = new Map();
  if (productIds.length) {
    const { rows } = await db.query(
      'SELECT id, name, price, unit, image_url FROM products WHERE is_active = TRUE AND id = ANY($1::int[])',
      [productIds]
    );
    rows.forEach((p) => products.set(p.id, p));
  }

  const hasCake = items.some((i) => i.type === 'cake');
  const optionsById = new Map();
  if (hasCake) (await getActiveCakeOptions()).forEach((o) => optionsById.set(o.id, o));

  const lines = items.map((item, index) => {
    const qty = cleanQty(item.qty);
    if (item.type === 'product') {
      const p = products.get(parseInt(item.productId, 10));
      if (!p) throw new PricingError('Një produkt nuk është më i disponueshëm');
      return {
        index, type: 'product', productId: p.id, name: p.name, unit: p.unit, image: p.image_url || null,
        qty, unitPrice: p.price, lineTotal: p.price * qty, details: [],
      };
    }
    if (item.type === 'cake') {
      const cake = priceCake(item.design, optionsById);
      return {
        index, type: 'custom_cake', name: cake.name, unit: 'tortë', qty,
        unitPrice: cake.price, lineTotal: cake.price * qty, details: cake.details, config: cake.config,
      };
    }
    throw new PricingError('Artikull i panjohur');
  });

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  return { lines, subtotal, hasCake };
}

function deliveryFeeFor(subtotal, fulfillment) {
  if (fulfillment !== 'delivery') return 0;
  const fee = Number(process.env.DELIVERY_FEE || 200);
  const freeFrom = Number(process.env.FREE_DELIVERY_FROM || 3000);
  return subtotal >= freeFrom ? 0 : fee;
}

module.exports = { quoteCart, deliveryFeeFor, getActiveCakeOptions, PricingError };

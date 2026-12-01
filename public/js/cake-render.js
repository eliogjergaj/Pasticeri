/* Draws a cake as SVG from a design. Used by the builder, the cart and the admin order page.
   design = { shape:'round'|'square'|'rect', tiers:1-3, scale:0.8-1.3, frostingColor:'#hex',
              frostingType:'ganache'|..., decorations:['drip','sprinkles',...], message:'',
              theme:'none'|'hero'|'princess'|'unicorn'|'dino'|'football'|'space', themeColor:'#hex', age:5,
              font:'fraunces'|'greatvibes'|'pacifico'|'bangers'|'baloo'|'cinzel',
              writing:'piped'|'plaque'|'engraved', material:'wood'|'gold', textColor:'#hex' } */
(function (global) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function shade(hex, pct) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = pct < 0 ? 0 : 255, p = Math.abs(pct);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  function rng(seed) { // deterministic so sprinkles don't jump on every re-render
    let s = seed >>> 0;
    return () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // Heart outline (top view, flattened for perspective) centred on cx,cy; w wide, 2*ry deep
  function heartPts(cx, cy, w, ry, n = 72) {
    const raw = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      raw.push([16 * Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]);
    }
    const ys = raw.map((p) => p[1]), minY = Math.min(...ys), maxY = Math.max(...ys);
    return raw.map(([x, y]) => [cx + (x / 32) * w, cy - ry + ((y - minY) / (maxY - minY)) * 2 * ry]);
  }
  const ptsPath = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L') + ' Z';

  // Points along the FRONT edge of a tier's top surface, left to right (plus yOff)
  function frontEdge(t, n, yOff = 0) {
    const out = [];
    if (t.shape === 'heart') {
      const pts = heartPts(t.x + t.w / 2, t.y, t.w, t.ry, 96);
      // indices 24..72 run from the right-most point, through the tip, to the left-most point
      for (let k = 0; k <= n; k++) { const p = pts[Math.round(72 - (k / n) * 48) % 96]; out.push([p[0], p[1] + yOff]); }
      return out;
    }
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      if (t.shape === 'round') { const a = Math.PI * (1 - f); out.push([t.x + t.w / 2 + Math.cos(a) * t.w / 2, t.y + Math.sin(a) * t.ry + yOff]); }
      else out.push([t.x + f * t.w, t.y + yOff]);
    }
    return out;
  }

  function layout(d) {
    const tiers = d.shape === 'number' || d.bento ? 1 : clamp(d.tiers || 1, 1, 3);
    const scale = clamp(d.scale || 1, 0.5, 1.35);
    const shape = d.shape || 'round';
    const baseW = 210 * scale * (shape === 'rect' ? 1.3 : 1);
    const baseH = (tiers === 1 ? 112 : tiers === 2 ? 90 : 74) * (d.bento ? 0.72 : 1);
    const cx = 240, groundY = 322;
    const list = [];
    for (let i = 0; i < tiers; i++) {
      const w = baseW * Math.pow(shape === 'rect' && i > 0 ? 0.62 : 0.72, i);
      const h = baseH * Math.pow(0.88, i);
      const t = { i, w, h, shape: i > 0 && shape === 'rect' ? 'square' : shape };
      if (t.shape === 'round' || t.shape === 'heart') {
        t.ry = w * (t.shape === 'heart' ? 0.24 : 0.13);
        t.x = cx - w / 2;
        t.y = i === 0 ? groundY - h : list[i - 1].y + list[i - 1].ry * 0.35 - h;
      } else {
        t.dx = w * (t.shape === 'rect' ? 0.12 : 0.2);
        t.dy = w * (t.shape === 'rect' ? 0.1 : 0.16);
        if (i === 0) { t.x = cx - (w + t.dx) / 2; t.y = groundY - h; }
        else {
          const p = list[i - 1];
          t.x = p.x + (p.w - w) / 2 + (p.dx - t.dx) / 2;
          t.y = p.y - (p.dy - t.dy) / 2 - h;
        }
      }
      list.push(t);
    }
    return { tiers: list, cx, groundY, shape };
  }

  // how far the middle of the front edge sits below t.y (round/heart tops bulge towards the viewer)
  const frontDrop = (t, k) => (t.shape === 'round' ? t.ry * k : t.shape === 'heart' ? t.ry * (0.7 + k) : 0);

  // centre of the top surface of a tier + its half-width/half-depth
  function topOf(t) {
    if (t.shape === 'round') return { x: t.x + t.w / 2, y: t.y, rx: t.w / 2, ry: t.ry };
    if (t.shape === 'heart') return { x: t.x + t.w / 2, y: t.y + t.ry * 0.1, rx: t.w * 0.36, ry: t.ry * 0.7 };
    return { x: t.x + t.w / 2 + t.dx / 2, y: t.y - t.dy / 2, rx: t.w / 2, ry: t.dy / 2 };
  }

  // The tier's top surface on its own (used for drips and for redrawing over side effects)
  function topSurface(t, fill) {
    if (t.shape === 'round') return `<ellipse cx="${t.x + t.w / 2}" cy="${t.y}" rx="${t.w / 2}" ry="${t.ry}" fill="${fill}"/>`;
    if (t.shape === 'heart') return `<path d="${ptsPath(heartPts(t.x + t.w / 2, t.y, t.w, t.ry))}" fill="${fill}"/>`;
    return `<polygon points="${t.x},${t.y} ${t.x + t.w},${t.y} ${t.x + t.w + t.dx},${t.y - t.dy} ${t.x + t.dx},${t.y - t.dy}" fill="${fill}"/>`;
  }

  // Polygon covering the visible side between two depths (0 = top edge, t.h = bottom)
  function sideBand(t, y0, y1) {
    const n = t.shape === 'heart' ? 32 : 24;
    const a = frontEdge(t, n, y0), b = frontEdge(t, n, y1);
    if (t.shape !== 'round' && t.shape !== 'heart') { // square/rect: add the right-hand face
      a.push([t.x + t.w + t.dx, t.y - t.dy + y0]); b.push([t.x + t.w + t.dx, t.y - t.dy + y1]);
    }
    return ptsPath([...a, ...b.reverse()]);
  }

  function tierSVG(t, c, id, over = '') {
    const light = shade(c, 0.25), dark = shade(c, -0.12), darker = shade(c, -0.22);
    if (t.shape === 'round') {
      const cx = t.x + t.w / 2, rx = t.w / 2;
      return `<g>
        <ellipse cx="${cx}" cy="${t.y + t.h}" rx="${rx}" ry="${t.ry}" fill="${dark}"/>
        <rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" fill="url(#${id}b)"/>
        ${over}<ellipse cx="${cx}" cy="${t.y}" rx="${rx}" ry="${t.ry}" fill="${light}"/>
      </g>`;
    }
    if (t.shape === 'heart') {
      const cx = t.x + t.w / 2;
      const top = heartPts(cx, t.y, t.w, t.ry, 96), bot = top.map(([x, y]) => [x, y + t.h]);
      const R = top[24], L = top[72], tip = top[48];
      const sweep = [L, [L[0], L[1] + t.h], [tip[0], tip[1] + t.h], [R[0], R[1] + t.h], R, tip];
      return `<g>
        <path d="${ptsPath(bot)}" fill="${dark}"/>
        <path d="${ptsPath(sweep)}" fill="url(#${id}b)"/>
        ${over}<path d="${ptsPath(top)}" fill="${light}"/>
      </g>`;
    }
    const { x, y, w, h, dx, dy } = t;
    return `<g>
      <polygon points="${x + w},${y} ${x + w + dx},${y - dy} ${x + w + dx},${y + h - dy} ${x + w},${y + h}" fill="${darker}"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}f)"/>
      ${over}<polygon points="${x},${y} ${x + w},${y} ${x + w + dx},${y - dy} ${x + dx},${y - dy}" fill="${light}"/>
    </g>`;
  }

  // Naked / semi-naked: the sponge and filling layers show on the side
  function nakedSides(t, d, id, semi) {
    const sp = d.spongeColor || '#e9c48f', fi = d.fillingColor || '#fff3d6';
    const layers = [[sp, 0.3], [fi, 0.09], [sp, 0.26], [fi, 0.09], [sp, 0.26]];
    let y = 0, out = '';
    layers.forEach(([col, part]) => { const y1 = y + part * t.h; out += `<path d="${sideBand(t, y, y1)}" fill="${col}"/>`; y = y1; });
    out += `<path d="${sideBand(t, 0, t.h)}" fill="url(#${id}s)"/>`; // roundness shading
    if (semi) out += `<path d="${sideBand(t, 0, t.h)}" fill="#fffaf0" opacity=".55"/>`;
    return out;
  }

  // Mirror glaze: glossy reflections
  function glaze(t, c) {
    const hi = shade(c, 0.7);
    if (t.shape === 'round' || t.shape === 'heart') {
      return `<rect x="${t.x + t.w * 0.14}" y="${t.y + 8}" width="${t.w * 0.07}" height="${t.h - 10}" rx="4" fill="${hi}" opacity=".45"/>
        <rect x="${t.x + t.w * 0.25}" y="${t.y + 12}" width="${t.w * 0.025}" height="${t.h - 18}" rx="3" fill="${hi}" opacity=".35"/>
        <ellipse cx="${t.x + t.w * 0.4}" cy="${t.y - t.ry * 0.25}" rx="${t.w * 0.18}" ry="${Math.max(3, t.ry * 0.2)}" fill="${hi}" opacity=".4"/>`;
    }
    return `<rect x="${t.x + t.w * 0.12}" y="${t.y + 6}" width="${t.w * 0.06}" height="${t.h - 10}" rx="3" fill="${hi}" opacity=".45"/>
      <polygon points="${t.x + t.w * 0.3},${t.y - 2} ${t.x + t.w * 0.55},${t.y - 2} ${t.x + t.w * 0.6 + t.dx * 0.3},${t.y - t.dy * 0.6} ${t.x + t.w * 0.35 + t.dx * 0.3},${t.y - t.dy * 0.6}" fill="${hi}" opacity=".35"/>`;
  }

  // Lambeth / vintage: ruffled top edge, hanging swags, rosettes and cherries
  function lambeth(t, c) {
    const pipe = luminance(c) > 0.82 ? shade(c, -0.06) : shade(c, 0.5), edge = shade(pipe, -0.2);
    let out = '';
    const shells = frontEdge(t, Math.max(8, Math.round(t.w / 9)), 1);
    shells.forEach(([x, y]) => { out += `<circle cx="${x}" cy="${y}" r="5.2" fill="${pipe}" stroke="${edge}" stroke-width=".8"/>`; });
    const segs = Math.max(3, Math.round(t.w / 42));
    const joins = frontEdge(t, segs, t.h * 0.2);
    for (let k = 0; k < segs; k++) {
      const [x0, y0] = joins[k], [x1, y1] = joins[k + 1];
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + t.h * 0.3;
      out += `<path d="M${x0},${y0} Q${mx},${my} ${x1},${y1}" stroke="${edge}" stroke-width="6.5" fill="none" stroke-linecap="round"/>
        <path d="M${x0},${y0} Q${mx},${my} ${x1},${y1}" stroke="${pipe}" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-dasharray="1 5.5"/>`;
    }
    joins.forEach(([x, y]) => {
      out += `<circle cx="${x}" cy="${y}" r="5" fill="${pipe}" stroke="${edge}"/>
        <path d="M${x},${y + 4} q2,6 0,10" stroke="#5a7d2a" stroke-width="1.3" fill="none"/>
        <circle cx="${x}" cy="${y + 16}" r="4.2" fill="#d1162f"/><circle cx="${x - 1.4}" cy="${y + 14.6}" r="1.2" fill="#fff" opacity=".8"/>`;
    });
    frontEdge(t, Math.max(8, Math.round(t.w / 11)), t.h - 2).forEach(([x, y]) => {
      out += `<path d="M${x - 6},${y} q6,-10 12,0" fill="${pipe}" stroke="${edge}" stroke-width=".8"/>`;
    });
    return out;
  }

  // bead border along the bottom front edge of a tier
  function beads(t, c) {
    const col = shade(c, -0.08), hi = shade(c, 0.35);
    let out = '';
    frontEdge(t, Math.round(t.w / 13), t.h).forEach(([x, y]) => {
      out += `<circle cx="${x}" cy="${y - 3}" r="6" fill="${col}"/><circle cx="${x - 2}" cy="${y - 5}" r="2" fill="${hi}" opacity=".7"/>`;
    });
    return out;
  }

  function drip(t, r) {
    const choc = '#4a2c1d';
    let path = '';
    const pts = frontEdge(t, Math.round(t.w / 16));
    path = `M${pts[0][0]},${pts[0][1] - 4}`;
    pts.forEach(([x, y], k) => {
      if (k === 0) return;
      const [px, py] = pts[k - 1];
      const len = 10 + r() * t.h * 0.45;
      const mx = (px + x) / 2;
      path += ` L${px + 2},${py + 6} Q${mx - 5},${py + len} ${mx},${py + len + 4} Q${mx + 5},${py + len} ${x - 2},${y + 6}`;
    });
    path += ` L${pts[pts.length - 1][0]},${pts[pts.length - 1][1] - 4} Z`;
    const top = topSurface(t, choc);
    return `${top}<path d="${path}" fill="${choc}"/><ellipse cx="${t.x + t.w * 0.3}" cy="${t.y - 2}" rx="${t.w * 0.12}" ry="3" fill="#fff" opacity=".18"/>`;
  }

  function sprinkles(t, r) {
    const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#5e60ce', '#ff8c42', '#ffffff'];
    let out = '';
    const n = Math.round(t.w * t.h / 260);
    for (let k = 0; k < n; k++) {
      const x = t.x + 6 + r() * (t.w - 12), y = t.y + 10 + r() * (t.h - 22);
      out += `<rect x="${x}" y="${y}" width="7" height="2.6" rx="1.3" fill="${cols[k % cols.length]}" transform="rotate(${r() * 180} ${x} ${y})"/>`;
    }
    return out;
  }

  function goldLeaf(t, r) {
    let out = '';
    for (let k = 0; k < 4; k++) {
      const x = t.x + 10 + r() * (t.w - 30), y = t.y + 8 + r() * (t.h - 24);
      const s = 8 + r() * 10;
      out += `<polygon points="${x},${y} ${x + s},${y - 3} ${x + s * 1.4},${y + s * .5} ${x + s * .6},${y + s} ${x - 2},${y + s * .6}" fill="#d9b44a" opacity=".95"/>
              <polygon points="${x + 2},${y + 2} ${x + s * .7},${y} ${x + s * .5},${y + s * .4}" fill="#f6e08f"/>`;
    }
    return out;
  }

  function flowers(t, c) {
    const cols = ['#f48fb1', '#f06292', '#ffffff'];
    let out = '';
    const n = 3;
    for (let k = 0; k < n; k++) {
      const f = (k + 1) / (n + 1);
      const x = t.x + f * t.w, y = t.y + t.h - 14;
      const col = cols[k % cols.length] === c ? '#f8bbd0' : cols[k % cols.length];
      out += `<g><path d="M${x - 14},${y + 4} q-6,-10 4,-12" stroke="#7cb342" stroke-width="3" fill="none"/>
        <ellipse cx="${x - 15}" cy="${y - 2}" rx="7" ry="3.5" fill="#8bc34a" transform="rotate(-30 ${x - 15} ${y - 2})"/>
        <circle cx="${x}" cy="${y}" r="11" fill="${col}"/><circle cx="${x}" cy="${y}" r="7" fill="${shade(col, -0.12)}"/>
        <path d="M${x - 4},${y} a4,4 0 1,1 4,4 a2,2 0 1,1 -2,-2" stroke="${shade(col, -0.3)}" stroke-width="1.4" fill="none"/></g>`;
    }
    return out;
  }

  function topItems(t, decos, r) {
    const top = topOf(t);
    let out = '';
    const spots = (n) => Array.from({ length: n }, (_, k) => {
      const a = Math.PI + (Math.PI * (k + 0.5)) / n; // back half
      return [top.x + Math.cos(a) * top.rx * 0.6, top.y + Math.sin(a) * top.ry * 0.5];
    });
    const front = (n) => Array.from({ length: n }, (_, k) => {
      const a = (Math.PI * (k + 0.5)) / n;
      return [top.x - Math.cos(a) * top.rx * 0.62, top.y + Math.sin(a) * top.ry * 0.45];
    });
    if (decos.includes('candles')) {
      const cols = ['#ff7aa2', '#7ec8e3', '#ffd166'];
      spots(3).forEach(([x, y], k) => {
        out += `<rect x="${x - 3.5}" y="${y - 42}" width="7" height="42" rx="2" fill="${cols[k]}"/>
          <path d="M${x - 3.5},${y - 34} l7,-5 M${x - 3.5},${y - 22} l7,-5 M${x - 3.5},${y - 10} l7,-5" stroke="#fff" stroke-width="2"/>
          <line x1="${x}" y1="${y - 42}" x2="${x}" y2="${y - 47}" stroke="#333" stroke-width="1.2"/>
          <path d="M${x},${y - 62} q7,9 0,15 q-7,-6 0,-15z" fill="#ffb703" class="flame"/><path d="M${x},${y - 55} q3,4 0,7 q-3,-3 0,-7z" fill="#fff3b0"/>`;
      });
    }
    if (decos.includes('macaron')) {
      const cols = ['#f8bbd0', '#c5e1a5', '#b3e5fc', '#e1bee7'];
      (decos.includes('candles') ? front(3) : spots(4)).forEach(([x, y], k) => {
        const c = cols[k % cols.length];
        out += `<g><ellipse cx="${x}" cy="${y - 6}" rx="13" ry="6" fill="${shade(c, -0.1)}"/><rect x="${x - 12}" y="${y - 12}" width="24" height="4" fill="#fff8e1"/>
          <ellipse cx="${x}" cy="${y - 14}" rx="13" ry="6" fill="${c}"/><ellipse cx="${x - 4}" cy="${y - 16}" rx="4" ry="1.6" fill="#fff" opacity=".5"/></g>`;
      });
    }
    if (decos.includes('strawberry')) {
      front(decos.includes('macaron') && !decos.includes('candles') ? 3 : 4).forEach(([x, y], k) => {
        const yy = y - 4 + (k % 2) * 3;
        out += `<g><path d="M${x - 9},${yy - 10} Q${x - 10},${yy + 4} ${x},${yy + 9} Q${x + 10},${yy + 4} ${x + 9},${yy - 10} Q${x},${yy - 15} ${x - 9},${yy - 10}z" fill="#e53950"/>
          <path d="M${x - 7},${yy - 11} l4,-5 l3,4 l3,-5 l3,5 l4,-3 l-3,5z" fill="#4caf50"/>
          <circle cx="${x - 3}" cy="${yy - 3}" r=".9" fill="#ffe082"/><circle cx="${x + 3}" cy="${yy}" r=".9" fill="#ffe082"/><circle cx="${x}" cy="${yy + 4}" r=".9" fill="#ffe082"/></g>`;
      });
    }
    if (decos.includes('topper')) {
      const x = top.x, y = top.y - (decos.includes('candles') ? 4 : 0);
      out += `<line x1="${x - 34}" y1="${y}" x2="${x - 30}" y2="${y - 70}" stroke="#c9a227" stroke-width="2.4"/>
        <line x1="${x + 34}" y1="${y}" x2="${x + 30}" y2="${y - 70}" stroke="#c9a227" stroke-width="2.4"/>
        <text x="${x}" y="${y - 70}" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-style="italic" font-weight="700" font-size="30"
          fill="#d4a62a" stroke="#8a6a12" stroke-width=".6">Gëzuar!</text>`;
    }
    return out;
  }

  // Lettering fonts (loaded from Google Fonts in the page header). k = how wide the font runs.
  const FONTS = {
    fraunces:   { family: 'Fraunces, Georgia, serif', style: 'italic', weight: 600, k: 1 },
    greatvibes: { family: "'Great Vibes', cursive", style: 'normal', weight: 400, k: 0.85 },
    pacifico:   { family: 'Pacifico, cursive', style: 'normal', weight: 400, k: 1.15 },
    bangers:    { family: 'Bangers, Impact, sans-serif', style: 'normal', weight: 400, k: 0.95 },
    baloo:      { family: "'Baloo 2', 'DM Sans', sans-serif", style: 'normal', weight: 800, k: 1.05 },
    cinzel:     { family: 'Cinzel, Georgia, serif', style: 'normal', weight: 700, k: 1.25 },
  };
  const fontOf = (key) => FONTS[key] || FONTS.fraunces;
  const textAttrs = (f, size) => `font-family="${f.family}" font-style="${f.style}" font-weight="${f.weight}" font-size="${size}"`;
  const fit = (width, text, f, min, max) => clamp(Math.floor((width * 1.6) / (Math.max(text.length, 6) * f.k)), min, max);

  // Message on the front of the cake: piped cream or a chocolate plaque
  function message(t, text, c, raised, d) {
    if (!text || d.writing === 'engraved') return '';
    const f = fontOf(d.font);
    const cx = t.x + t.w / 2;
    const y = t.y + t.h * (raised ? 0.45 : 0.58) + frontDrop(t, 0.3);
    if (d.writing === 'plaque') {
      const pw = Math.min(t.w * 0.78, 40 + text.length * 11), ph = 34;
      const size = fit(pw - 14, text, f, 10, 22);
      return `<g><rect x="${cx - pw / 2 + 2}" y="${y - ph / 2 - 4}" width="${pw}" height="${ph}" rx="7" fill="#000" opacity=".15"/>
        <rect x="${cx - pw / 2}" y="${y - ph / 2 - 6}" width="${pw}" height="${ph}" rx="7" fill="#4a2c1d" stroke="#2e1a10"/>
        <rect x="${cx - pw / 2 + 4}" y="${y - ph / 2 - 3}" width="${pw - 8}" height="4" rx="2" fill="#fff" opacity=".12"/>
        <text x="${cx}" y="${y - 6 + size * 0.35}" text-anchor="middle" ${textAttrs(f, size)} fill="${d.textColor || '#fff3e0'}">${esc(text)}</text></g>`;
    }
    const size = fit(t.w, text, f, 12, 28);
    const col = d.textColor || (luminance(c) > 0.55 ? '#7b2d43' : '#fff7ef');
    return `<text x="${cx}" y="${y}" text-anchor="middle" ${textAttrs(f, size)} fill="${col}"
      stroke="${shade(col, -0.25)}" stroke-width=".4">${esc(text)}</text>`;
  }

  // Engraved topper standing on top of the cake (wood or gold)
  function engraved(top, text, d, lift) {
    if (!text) return '';
    const f = fontOf(d.font);
    const gold = d.material === 'gold';
    const fill = gold ? '#d4a62a' : '#a0672e', edge = gold ? '#8a6a12' : '#5c3a17';
    const size = fit(190, text, f, 14, 34);
    const ty = top.y - 72 - (lift || 0);
    const half = Math.min(80, text.length * size * 0.22 + 12);
    return `<g><line x1="${top.x - half}" y1="${top.y}" x2="${top.x - half + 4}" y2="${ty + 4}" stroke="${edge}" stroke-width="2.4"/>
      <line x1="${top.x + half}" y1="${top.y}" x2="${top.x + half - 4}" y2="${ty + 4}" stroke="${edge}" stroke-width="2.4"/>
      <text x="${top.x}" y="${ty}" text-anchor="middle" ${textAttrs(f, size)} fill="${fill}" stroke="${edge}" stroke-width="1.6" paint-order="stroke">${esc(text)}</text></g>`;
  }

  // ---------- Kids' themes ----------
  // Toppers are drawn around (0,0) = the spot where they stand, growing upwards.
  const GOLD = '#f2c230', GOLD_DARK = '#a87d12';
  const TOPPERS = {
    hero(col, age) {
      const inner = age
        ? `<text x="0" y="-48" text-anchor="middle" font-family="Bangers, Impact, sans-serif" font-size="${age > 9 ? 26 : 32}" fill="${GOLD}" stroke="${shade(col, -0.45)}" stroke-width="1.5" paint-order="stroke">${age}</text>`
        : `<polygon points="5,-84 -11,-58 -1,-58 -6,-38 12,-64 2,-64 7,-84" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="1"/>`;
      return `<line x1="0" y1="0" x2="0" y2="-30" stroke="#b9b2a8" stroke-width="2.6"/>
        <path d="M0,-96 L32,-85 Q32,-48 0,-28 Q-32,-48 -32,-85 Z" fill="${shade(col, -0.25)}"/>
        <path d="M0,-90 L26,-81 Q26,-51 0,-34 Q-26,-51 -26,-81 Z" fill="${col}"/>
        <path d="M-20,-80 L0,-86 L4,-80 Q-12,-74 -18,-60 Z" fill="#fff" opacity=".25"/>${inner}`;
    },
    princess(col) {
      return `<path d="M-28,-12 L-30,-46 L-14,-28 L0,-56 L14,-28 L30,-46 L28,-12 Z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="1.5"/>
        <rect x="-29" y="-16" width="58" height="10" rx="3" fill="${shade(GOLD, -0.1)}" stroke="${GOLD_DARK}"/>
        <circle cx="-30" cy="-47" r="4.5" fill="${col}"/><circle cx="0" cy="-57" r="5" fill="${col}"/><circle cx="30" cy="-47" r="4.5" fill="${col}"/>
        <circle cx="0" cy="-11" r="4" fill="${col}" stroke="#fff"/><circle cx="-16" cy="-11" r="2.5" fill="#fff"/><circle cx="16" cy="-11" r="2.5" fill="#fff"/>`;
    },
    unicorn(col) {
      const mane = [[-24, -8, col], [-30, -22, shade(col, 0.35)], [-22, -34, '#f8bbd0'], [-10, -40, col], [20, -6, '#f8bbd0'], [26, -18, shade(col, 0.35)]]
        .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/><circle cx="${x}" cy="${y}" r="3.5" fill="${shade(c, -0.15)}"/>`).join('');
      return `${mane}
        <path d="M-14,-24 L-22,-46 L-4,-30 Z" fill="#fff" stroke="#e8dccd"/><path d="M-14,-28 L-19,-41 L-8,-31 Z" fill="#f8bbd0"/>
        <path d="M14,-24 L22,-46 L4,-30 Z" fill="#fff" stroke="#e8dccd"/><path d="M14,-28 L19,-41 L8,-31 Z" fill="#f8bbd0"/>
        <path d="M-8,-20 L0,-86 L8,-20 Z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="1.2"/>
        <path d="M-6,-32 L6,-38 M-5,-46 L5,-52 M-3,-60 L3,-65 M-2,-72 L2,-76" stroke="${GOLD_DARK}" stroke-width="1.4"/>`;
    },
    dino(col) {
      const dark = shade(col, -0.3), belly = shade(col, 0.45);
      return `<path d="M-18,-20 Q-44,-22 -54,-4 Q-38,-12 -16,-10 Z" fill="${col}"/>
        ${[[-14, -36], [-4, -41], [6, -41], [15, -35]].map(([x, y]) => `<polygon points="${x - 5},${y + 4} ${x},${y - 7} ${x + 5},${y + 4}" fill="${dark}"/>`).join('')}
        <ellipse cx="0" cy="-22" rx="24" ry="16" fill="${col}"/><ellipse cx="4" cy="-17" rx="14" ry="9" fill="${belly}"/>
        <rect x="14" y="-50" width="12" height="24" rx="6" fill="${col}"/><ellipse cx="26" cy="-52" rx="14" ry="10" fill="${col}"/>
        <circle cx="30" cy="-55" r="3.4" fill="#fff"/><circle cx="31" cy="-55" r="1.8" fill="#222"/>
        <path d="M30,-47 q5,2 9,-1" stroke="${dark}" stroke-width="1.4" fill="none"/>
        <rect x="-14" y="-10" width="8" height="10" rx="3" fill="${dark}"/><rect x="8" y="-10" width="8" height="10" rx="3" fill="${dark}"/>`;
    },
    football() {
      return `<ellipse cx="0" cy="-1" rx="18" ry="4" fill="#000" opacity=".15"/>
        <circle cx="0" cy="-22" r="21" fill="#fff" stroke="#333" stroke-width="1.5"/>
        <polygon points="0,-31 8.5,-25 5.3,-15 -5.3,-15 -8.5,-25" fill="#222"/>
        <path d="M0,-31 L0,-42 M8.5,-25 L19,-28 M5.3,-15 L12,-6 M-5.3,-15 L-12,-6 M-8.5,-25 L-19,-28" stroke="#333" stroke-width="1.3"/>
        <path d="M-6,-42 L6,-42 L9,-38 M-19,-28 L-20,-17 M19,-28 L20,-17 M12,-6 L4,-1 M-12,-6 L-4,-1" stroke="#333" stroke-width="1.3" fill="none"/>`;
    },
    space(col) {
      return `<path d="M-6,-24 Q0,-4 6,-24 Z" fill="#ff8c42"/><path d="M-3,-24 Q0,-12 3,-24 Z" fill="#ffd23f"/>
        <path d="M-12,-34 L-22,-22 L-12,-26 Z" fill="${col}"/><path d="M12,-34 L22,-22 L12,-26 Z" fill="${col}"/>
        <path d="M0,-92 Q15,-72 12,-26 L-12,-26 Q-15,-72 0,-92 Z" fill="#eef1f6" stroke="#9aa3b5" stroke-width="1.3"/>
        <path d="M0,-92 Q9,-82 11,-72 L-11,-72 Q-9,-82 0,-92 Z" fill="${col}"/>
        <circle cx="0" cy="-54" r="7" fill="${shade(col, 0.5)}" stroke="#9aa3b5" stroke-width="2"/><circle cx="-2" cy="-56" r="2" fill="#fff"/>`;
    },
  };

  // Theme art on the side of the cake
  function themeSide(t, d, col, r, isTop, frontFree) {
    const th = d.theme, bottom = t.y + t.h;
    let out = '';
    if (th === 'hero' && t.i === 0) { // city skyline along the bottom
      const sky = shade(col, -0.35);
      let x = t.x + 4;
      while (x < t.x + t.w - 10) {
        const w = 10 + r() * 14, h = t.h * (0.12 + r() * 0.16);
        out += `<rect x="${x}" y="${bottom - h - 4}" width="${w}" height="${h + 4}" fill="${sky}" opacity=".85"/>`;
        for (let wy = bottom - h + 2; wy < bottom - 6; wy += 7) out += `<rect x="${x + 3}" y="${wy}" width="3" height="3" fill="${GOLD}" opacity=".8"/>`;
        x += w + 2;
      }
    }
    if (th === 'hero' && isTop && frontFree) { // mask on the top tier
      const cx = t.x + t.w / 2, y = t.y + t.h * 0.48 + frontDrop(t, 0.25), s = clamp(t.w / 150, 0.6, 1);
      out += `<g transform="translate(${cx} ${y}) scale(${s})"><path d="M-44,-4 Q-40,-18 -18,-14 Q0,-10 18,-14 Q40,-18 44,-4 Q40,14 18,10 Q4,8 0,2 Q-4,8 -18,10 Q-40,14 -44,-4 Z" fill="${col}" stroke="${shade(col, -0.35)}" stroke-width="1.5"/>
        <ellipse cx="-20" cy="-2" rx="11" ry="6" fill="#fff"/><ellipse cx="20" cy="-2" rx="11" ry="6" fill="#fff"/></g>`;
    }
    if (th === 'unicorn' && isTop && frontFree) { // sleepy eyes
      const cx = t.x + t.w / 2, y = t.y + t.h * 0.5 + frontDrop(t, 0.25), dx = clamp(t.w * 0.13, 12, 26);
      [-1, 1].forEach((sgn) => {
        const x = cx + sgn * dx;
        out += `<path d="M${x - 10},${y} Q${x},${y + 9} ${x + 10},${y}" stroke="#2d2d2d" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          <path d="M${x - 7},${y + 4} l-3,5 M${x},${y + 6} l0,6 M${x + 7},${y + 4} l3,5" stroke="#2d2d2d" stroke-width="1.6" stroke-linecap="round"/>`;
      });
      out += `<ellipse cx="${cx - dx * 2}" cy="${y + 12}" rx="7" ry="4" fill="#f8bbd0" opacity=".8"/><ellipse cx="${cx + dx * 2}" cy="${y + 12}" rx="7" ry="4" fill="#f8bbd0" opacity=".8"/>`;
    }
    if (th === 'princess') { // pearl string under the top edge
      frontEdge(t, Math.round(t.w / 11), 7).forEach(([x, y]) => {
        out += `<circle cx="${x}" cy="${y}" r="3.2" fill="#fffaf2" stroke="${shade(col, -0.1)}" stroke-width=".8"/>`;
      });
    }
    if (th === 'dino' && t.i === 0) { // footprints
      for (let k = 0; k < 4; k++) {
        const x = t.x + t.w * (0.14 + k * 0.24), y = bottom - 14 - (k % 2) * 8;
        out += `<g fill="${shade(col, -0.2)}" opacity=".75"><ellipse cx="${x}" cy="${y}" rx="5" ry="6"/><circle cx="${x - 5}" cy="${y - 8}" r="2.2"/><circle cx="${x}" cy="${y - 10}" r="2.2"/><circle cx="${x + 5}" cy="${y - 8}" r="2.2"/></g>`;
      }
    }
    if (th === 'football' && t.i === 0) { // grass
      let p = `M${t.x},${bottom}`;
      for (let x = t.x; x <= t.x + t.w; x += 6) p += ` L${x + 3},${bottom - 12 - r() * 8} L${x + 6},${bottom - 6}`;
      out += `<path d="${p} L${t.x + t.w},${bottom} Z" fill="${col}"/>`;
    }
    if (th === 'space') { // stars
      const n = Math.round(t.w / 30);
      for (let k = 0; k < n; k++) {
        const x = t.x + 10 + r() * (t.w - 20), y = t.y + 12 + r() * (t.h - 26), s = 3 + r() * 3;
        out += `<path d="M${x},${y - s} L${x + s * .3},${y - s * .3} L${x + s},${y} L${x + s * .3},${y + s * .3} L${x},${y + s} L${x - s * .3},${y + s * .3} L${x - s},${y} L${x - s * .3},${y - s * .3} Z" fill="${k % 3 ? GOLD : '#fff'}"/>`;
      }
    }
    return out;
  }

  function themeTop(t, d, col, offset) {
    const draw = TOPPERS[d.theme];
    if (!draw) return '';
    const top = topOf(t);
    const s = offset ? 0.72 : clamp(t.w / 160, 0.75, 1.05);
    const x = top.x + (offset ? -top.rx * 0.5 : 0), y = top.y + (offset ? top.ry * 0.2 : 0);
    let out = `<g transform="translate(${x} ${y}) scale(${s})">${draw(col, d.age)}</g>`;
    if (d.age && d.theme !== 'hero') { // number badge for the age
      const bx = top.x + top.rx * 0.5, by = top.y + top.ry * 0.25;
      out += `<g><line x1="${bx}" y1="${by}" x2="${bx}" y2="${by - 26}" stroke="#b9b2a8" stroke-width="2"/>
        <text x="${bx}" y="${by - 24}" text-anchor="middle" font-family="'Baloo 2', 'DM Sans', sans-serif" font-weight="800" font-size="36"
          fill="${col}" stroke="#fff" stroke-width="3" paint-order="stroke">${d.age}</text></g>`;
    }
    return out;
  }

  // Bento: small cake sitting in an open kraft lunchbox
  function bentoBox(L) {
    const t = L.tiers[0], cx = L.cx, gy = L.groundY;
    const bw = t.w + 120, kraft = '#c99a5e', kraftD = '#a67a43', kraftL = '#e2bd86';
    return `<ellipse cx="${cx + 8}" cy="${gy + 30}" rx="${bw / 2 + 20}" ry="14" fill="#3b2418" opacity=".12"/>
      <polygon points="${cx - bw / 2 + 14},${gy - 6} ${cx + bw / 2 - 14},${gy - 6} ${cx + bw / 2 + 4},${gy - 178} ${cx - bw / 2 - 4},${gy - 178}" fill="${kraftL}" stroke="${kraftD}" stroke-width="2"/>
      <polygon points="${cx - bw / 2 + 26},${gy - 18} ${cx + bw / 2 - 26},${gy - 18} ${cx + bw / 2 - 12},${gy - 166} ${cx - bw / 2 + 12},${gy - 166}" fill="none" stroke="${kraftD}" stroke-width="1" stroke-dasharray="4 4" opacity=".6"/>
      <polygon points="${cx - bw / 2},${gy - 10} ${cx + bw / 2},${gy - 10} ${cx + bw / 2 - 14},${gy + 6} ${cx - bw / 2 + 14},${gy + 6}" fill="${kraftD}"/>
      <polygon points="${cx - bw / 2 + 14},${gy + 6} ${cx + bw / 2 - 14},${gy + 6} ${cx + bw / 2 - 18},${gy + 26} ${cx - bw / 2 + 18},${gy + 26}" fill="${kraft}"/>
      <ellipse cx="${cx}" cy="${gy + 2}" rx="${t.w / 2 + 12}" ry="${(t.w / 2 + 12) * 0.16}" fill="#fff" opacity=".9"/>`;
  }

  // Number / letter cake: two sponge layers cut into a digit, topped with piped cream kisses
  function renderNumber(d, id, c) {
    const raw = String(d.shapeText || '1').toUpperCase().replace(/[^0-9A-ZËÇ]/g, '').slice(0, 2) || '1';
    const decos = d.decorations || [];
    const r = rng(77);
    const sp = d.spongeColor || '#e3b57a', spD = shade(sp, -0.22);
    const fs = raw.length === 1 ? 330 : 270;
    const font = "'Baloo 2', 'Arial Black', sans-serif";
    const base = 300, H = 50, squash = 0.6;    // text baseline (unsquashed space) and layer thickness
    const ty = 306 - (base + H) * squash;      // bottom of the cake rests on the board at y≈306
    // where the top of the digit ends up on screen (for placing toppings)
    const capH = fs * 0.7, gw = fs * 0.56 * raw.length;
    const area = { x0: 240 - gw / 2, x1: 240 + gw / 2, y0: ty + (base - capH) * squash, y1: ty + base * squash };
    const at = (fx, fy) => [area.x0 + fx * (area.x1 - area.x0), area.y0 + fy * (area.y1 - area.y0)];
    const txt = (y, extra) => `<text x="0" y="${y}" text-anchor="middle" font-family="${font}" font-weight="800" font-size="${fs}" letter-spacing="-8" ${extra}>${esc(raw)}</text>`;
    let side = '';
    for (let k = H; k > 0; k -= 3) side += txt(base + k, `fill="${k > H * 0.45 && k < H * 0.62 ? c : (k > H * 0.5 ? spD : shade(sp, -0.12))}"`);
    let s = `<svg viewBox="0 0 480 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pamja e tortës me numër">
      <defs>
        <pattern id="${id}k" width="17" height="17" patternUnits="userSpaceOnUse">
          <rect width="17" height="17" fill="${sp}"/><circle cx="8.5" cy="8.5" r="7.6" fill="${c}"/><circle cx="8.5" cy="8.5" r="7.6" fill="none" stroke="${shade(c, -0.15)}" stroke-width="1"/>
          <circle cx="6.5" cy="6.5" r="2.4" fill="${shade(c, 0.6)}" opacity=".8"/></pattern>
        <clipPath id="${id}c"><g transform="translate(240 ${ty}) scale(1 ${squash})">${txt(base, '')}</g></clipPath>
      </defs>
      <ellipse cx="250" cy="334" rx="215" ry="17" fill="#3b2418" opacity=".1"/>
      <polygon points="40,318 440,318 462,342 18,342" fill="#d9d3cb"/><polygon points="40,312 440,312 440,318 40,318" fill="#efebe5"/>
      <g transform="translate(240 ${ty}) scale(1 ${squash})">${side}${txt(base, `fill="url(#${id}k)" stroke="${shade(c, -0.12)}" stroke-width="2"`)}</g>`;
    // toppings on the cream (kept inside the digit outline)
    let top = '';
    const rx = () => area.x0 + r() * (area.x1 - area.x0), ry = () => area.y0 + r() * (area.y1 - area.y0);
    if (decos.includes('sprinkles')) {
      const cols = ['#ff5d8f', '#ffd23f', '#3bceac', '#5e60ce', '#ff8c42'];
      for (let k = 0; k < 90; k++) { const x = rx(), y = ry(); top += `<rect x="${x}" y="${y}" width="7" height="2.6" rx="1.3" fill="${cols[k % 5]}" transform="rotate(${r() * 180} ${x} ${y})"/>`; }
    }
    if (decos.includes('gold')) for (let k = 0; k < 10; k++) { const x = rx(), y = ry(); top += `<polygon points="${x},${y} ${x + 12},${y - 3} ${x + 16},${y + 6} ${x + 6},${y + 11}" fill="#d9b44a"/>`; }
    if (top) s += `<g clip-path="url(#${id}c)">${top}</g>`;
    // fruit / macarons / flowers placed along the digit
    const spots = raw.length === 2
      ? [at(0.2, 0.3), at(0.25, 0.8), at(0.72, 0.25), at(0.78, 0.75), at(0.5, 0.5)]
      : [at(0.42, 0.2), at(0.6, 0.55), at(0.45, 0.85), at(0.7, 0.15), at(0.35, 0.5)];
    spots.forEach(([x, y], k) => {
      if (decos.includes('strawberry') && k % 2 === 0) s += `<g><path d="M${x - 9},${y - 10} Q${x - 10},${y + 4} ${x},${y + 9} Q${x + 10},${y + 4} ${x + 9},${y - 10} Q${x},${y - 15} ${x - 9},${y - 10}z" fill="#e53950"/><path d="M${x - 7},${y - 11} l4,-5 l3,4 l3,-5 l3,5 l4,-3 l-3,5z" fill="#4caf50"/></g>`;
      if (decos.includes('macaron') && k % 2 === 1) { const mc = ['#f8bbd0', '#c5e1a5', '#b3e5fc'][k % 3]; s += `<g><ellipse cx="${x}" cy="${y - 6}" rx="13" ry="6" fill="${shade(mc, -0.1)}"/><rect x="${x - 12}" y="${y - 12}" width="24" height="4" fill="#fff8e1"/><ellipse cx="${x}" cy="${y - 14}" rx="13" ry="6" fill="${mc}"/></g>`; }
      if (decos.includes('flowers') && k >= 3) s += `<g><circle cx="${x}" cy="${y}" r="11" fill="#f48fb1"/><circle cx="${x}" cy="${y}" r="5" fill="#fff59d"/></g>`;
    });
    if (decos.includes('candles')) [at(0.4, 0.12), at(0.62, 0.12)].forEach(([x, y]) => { s += `<rect x="${x - 3.5}" y="${y - 40}" width="7" height="40" rx="2" fill="#7ec8e3"/><path d="M${x},${y - 58} q7,9 0,15 q-7,-6 0,-15z" fill="#ffb703"/>`; });
    if (d.message) {
      const f = fontOf(d.font), size = fit(300, d.message, f, 12, 24);
      s += `<text x="240" y="337" text-anchor="middle" ${textAttrs(f, size)} fill="${d.textColor || '#7b2d43'}">${esc(d.message)}</text>`;
    }
    return s + '</svg>';
  }

  // Character print covering the cake (or only its top): same shapes as the tier, filled with the photo
  const PHOTO_OK = /^(\/uploads\/toppers\/[\w.-]+|data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+)$/;
  function photoTierSVG(t, id, wrap) {
    const fill = `url(#${id}p)`, shadeFill = `url(#${id}s)`;
    if (!wrap) return topSurface(t, fill);
    if (t.shape === 'round') {
      const cx = t.x + t.w / 2;
      return `<rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" fill="${fill}"/>
        <ellipse cx="${cx}" cy="${t.y + t.h}" rx="${t.w / 2}" ry="${t.ry}" fill="${fill}"/>
        <rect x="${t.x}" y="${t.y}" width="${t.w}" height="${t.h}" fill="${shadeFill}"/>${topSurface(t, fill)}`;
    }
    if (t.shape === 'heart') return `<path d="${sideBand(t, 0, t.h)}" fill="${fill}"/><path d="${sideBand(t, 0, t.h)}" fill="${shadeFill}"/>${topSurface(t, fill)}`;
    const { x, y, w, h, dx, dy } = t;
    return `<polygon points="${x + w},${y} ${x + w + dx},${y - dy} ${x + w + dx},${y + h - dy} ${x + w},${y + h}" fill="${fill}"/>
      <polygon points="${x + w},${y} ${x + w + dx},${y - dy} ${x + w + dx},${y + h - dy} ${x + w},${y + h}" fill="#000" opacity=".18"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>${topSurface(t, fill)}`;
  }

  // Extra fruit & sweets toppings (simple 2D versions of the 3D models)
  function extraTops(t, decos, r) {
    const top = topOf(t);
    const spots = (n, k0 = 0) => Array.from({ length: n }, (_, k) => {
      const a = Math.PI * ((k + 0.5 + k0) / n);
      return [top.x - Math.cos(a) * top.rx * 0.7, top.y + Math.sin(a) * top.ry * 0.55 - 2];
    });
    let out = '';
    if (decos.includes('berries')) spots(5, 0.3).forEach(([x, y], k) => {
      out += k % 2 ? `<circle cx="${x}" cy="${y - 5}" r="6" fill="#3b4a8c"/><circle cx="${x - 2}" cy="${y - 7}" r="1.6" fill="#8ea0d8"/>`
        : `<g fill="#c2185b">${[[0, 0], [-4, -3], [4, -3], [0, -6], [-3, -9], [3, -9], [0, -12]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="3"/>`).join('')}</g>`;
    });
    if (decos.includes('cherries')) spots(4, 0.6).forEach(([x, y]) => {
      out += `<path d="M${x},${y - 12} q3,-10 9,-14" stroke="#5d7d2c" stroke-width="1.5" fill="none"/><circle cx="${x}" cy="${y - 6}" r="7" fill="#9e0b1f"/><circle cx="${x - 2.5}" cy="${y - 9}" r="2" fill="#fff" opacity=".7"/>`;
    });
    if (decos.includes('kiwi')) spots(3, 0.2).forEach(([x, y]) => {
      out += `<ellipse cx="${x}" cy="${y - 10}" rx="11" ry="12" fill="#6b4f2a"/><ellipse cx="${x}" cy="${y - 10}" rx="9.5" ry="10.5" fill="#7cb32e"/><ellipse cx="${x}" cy="${y - 10}" rx="4" ry="4.5" fill="#f4f7d8"/>`;
    });
    if (decos.includes('truffles')) spots(4, 0.1).forEach(([x, y], k) => {
      out += `<circle cx="${x}" cy="${y - 6}" r="7.5" fill="${k % 2 ? '#3a1f12' : '#5a3320'}"/><circle cx="${x - 2.5}" cy="${y - 9}" r="2" fill="#fff" opacity="${k % 2 ? 0.45 : 0.15}"/>`;
    });
    if (decos.includes('meringue')) spots(5, 0.5).forEach(([x, y]) => {
      out += `<path d="M${x - 8},${y} Q${x - 7},${y - 9} ${x},${y - 18} Q${x + 7},${y - 9} ${x + 8},${y} Z" fill="#fffaf3" stroke="#eadfcf"/><path d="M${x - 4},${y - 4} q4,-5 0,-10 M${x + 3},${y - 3} q-3,-5 0,-10" stroke="#eadfcf" fill="none"/>`;
    });
    if (decos.includes('cookies')) spots(2, 0.5).forEach(([x, y]) => {
      out += `<g transform="rotate(-12 ${x} ${y - 10})"><rect x="${x - 10}" y="${y - 22}" width="20" height="6" rx="3" fill="#2a1810"/><rect x="${x - 9}" y="${y - 16}" width="18" height="4" fill="#fbf6ee"/><rect x="${x - 10}" y="${y - 12}" width="20" height="6" rx="3" fill="#2a1810"/></g>`;
    });
    return out;
  }

  let uid = 0;
  function renderCake(input) {
    const ageN = parseInt(input.age, 10);
    const d = {
      ...input,
      textColor: /^#[0-9a-f]{6}$/i.test(input.textColor || '') ? input.textColor : null,
      age: ageN >= 1 && ageN <= 99 ? ageN : null,
    };
    const id = 'ck' + (++uid) + Math.random().toString(36).slice(2, 6);
    const c = /^#[0-9a-f]{6}$/i.test(d.frostingColor || '') ? d.frostingColor : '#ffffff';
    if (d.shape === 'number') return renderNumber(d, id, c);
    const L = layout(d);
    const decos = d.decorations || [];
    const r = rng(42 + (d.tiers || 1) * 7);
    const plateW = L.tiers[0].w + (L.tiers[0].dx || 0) + 70;
    const finish = d.frostingType || '';

    let s = `<svg viewBox="0 0 480 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Pamja e tortës">
      <defs>
        <linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="${shade(c, -0.14)}"/><stop offset=".35" stop-color="${shade(c, 0.12)}"/><stop offset=".7" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.18)}"/></linearGradient>
        <linearGradient id="${id}f" x1="0" x2="1"><stop offset="0" stop-color="${shade(c, -0.06)}"/><stop offset=".5" stop-color="${shade(c, 0.08)}"/><stop offset="1" stop-color="${shade(c, -0.04)}"/></linearGradient>
        ${PHOTO_OK.test(d.photoUrl || '') ? `<pattern id="${id}p" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="${esc(d.photoUrl)}" width="1" height="1" preserveAspectRatio="xMidYMid slice"/></pattern>` : ''}
        <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".35" stop-color="#fff" stop-opacity=".12"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>
      </defs>`;
    if (d.bento) s += bentoBox(L);
    else s += `<ellipse cx="${L.cx + 10}" cy="${L.groundY + 22}" rx="${plateW / 2 + 10}" ry="14" fill="#3b2418" opacity=".1"/>
      <ellipse cx="${L.cx + (L.tiers[0].dx || 0) / 2}" cy="${L.groundY + 8}" rx="${plateW / 2}" ry="${plateW * 0.1}" fill="#e7dccd"/>
      <ellipse cx="${L.cx + (L.tiers[0].dx || 0) / 2}" cy="${L.groundY + 4}" rx="${plateW / 2}" ry="${plateW * 0.1}" fill="#fbf7f1" stroke="#e0d2bf"/>`;

    const hasTheme = d.theme && d.theme !== 'none' && TOPPERS[d.theme];
    const themeCol = /^#[0-9a-f]{6}$/i.test(d.themeColor || '') ? d.themeColor : '#d62839';
    const topTier = L.tiers[L.tiers.length - 1];
    const text = d.message || '';
    // a 1-tier cake with writing on the front has no room for a mask / face
    const frontFree = L.tiers.length > 1 || !text || d.writing === 'engraved';

    L.tiers.forEach((t) => {
      const naked = finish === 'naked' || finish === 'seminaked';
      s += tierSVG(t, c, id, naked ? nakedSides(t, d, id, finish === 'seminaked') : '');
      if (PHOTO_OK.test(d.photoUrl || '')) s += photoTierSVG(t, id, d.photoStyle !== 'edible');
      if (finish === 'ganache') s += `<rect x="${t.x + t.w * 0.18}" y="${t.y + 6}" width="${t.w * 0.06}" height="${t.h - 14}" fill="#fff" opacity=".12" rx="3"/>`;
      if (finish === 'mirror') s += glaze(t, c);
      if (decos.includes('drip')) s += drip(t, r);
      if (decos.includes('sprinkles') && !naked) s += sprinkles(t, r);
      if (decos.includes('gold')) s += goldLeaf(t, r);
      if (hasTheme) s += themeSide(t, d, themeCol, r, t === topTier, frontFree);
      if (decos.includes('lambeth')) s += lambeth(t, c);
      else if (!naked && finish !== 'mirror') s += beads(t, c);
      if (decos.includes('flowers')) s += flowers(t, c);
    });
    s += message(L.tiers[0], text, c, decos.includes('flowers'), d);
    s += topItems(topTier, decos, r);
    s += extraTops(topTier, decos, r);
    if (/^\/uploads\/figures\/[a-f0-9]{16}\.png$/.test(d.figurePng || '')) { // AI figure picture standing on top
      const tp = topOf(topTier), fw = Math.max(70, tp.rx * 1.25);
      s += `<image href="${esc(d.figurePng)}" x="${tp.x - fw / 2}" y="${tp.y - fw * 0.92}" width="${fw}" height="${fw}" preserveAspectRatio="xMidYMax meet"/>`;
    }
    const engravedText = d.writing === 'engraved' && text;
    if (hasTheme) s += themeTop(topTier, d, themeCol, engravedText || decos.includes('topper'));
    if (engravedText) s += engraved(topOf(topTier), text, d, decos.includes('topper') ? 40 : 0);
    return s + '</svg>';
  }

  // Small "slice" (cross-section) showing sponge + filling layers
  function renderSlice(d) {
    const sp = d.spongeColor || '#f3dcae', fi = d.fillingColor || '#fff3d6';
    const c = /^#[0-9a-f]{6}$/i.test(d.frostingColor || '') ? d.frostingColor : '#ffffff';
    const x = 30, w = 110, side = 6;
    let y = 22, out = '';
    const layers = [sp, fi, sp, fi, sp];
    layers.forEach((col) => {
      const h = col === sp ? 20 : 8;
      out += `<rect x="${x + side}" y="${y}" width="${w - side * 2}" height="${h}" fill="${col}"/>`;
      if (col === sp) for (let j = 0; j < 7; j++) out += `<circle cx="${x + 14 + j * 14}" cy="${y + 6 + (j % 3) * 4}" r="1.5" fill="${shade(col, -0.18)}"/>`;
      y += h;
    });
    return `<svg viewBox="0 0 170 130" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Prerja e tortës">
      <ellipse cx="85" cy="${y + 10}" rx="72" ry="9" fill="#e7dccd"/>
      <rect x="${x}" y="14" width="${w}" height="${y - 10}" rx="6" fill="${c}" stroke="${shade(c, -0.12)}"/>
      ${out}
    </svg>`;
  }

  global.CakeRender = { renderCake, renderSlice, shade, FONTS };
})(window);

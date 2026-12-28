/* מצייר פלייר על canvas. התמונה מגיעה מבחוץ; כל הטקסט, המחיר והלוגו מצוירים כאן, ולכן תמיד מדויקים.
   FLYER.draw(canvas, { tpl: 'bold'|'lux'|'cream'|'me', size: 'post'|'story', img, d, look })
   look: { logo: 'auto' או 'top-right' וכו', logo_size, hook_size, accent: '#rrggbb', photo_y: 0 עד 100 } */
window.FLYER = (function () {
  var F = '"Google Sans",Arial,sans-serif', W = 1080, c, L = {};
  var P = {
    plane: 'M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z',
    bag: 'M20 6h-4V4c0-1.11-.890-2-2-2h-4c-1.11 0-2 .890-2 2v2H4c-1.11 0-1.99.890-1.99 2L2 19c0 1.11.890 2 2 2h16c1.11 0 2-.890 2-2V8c0-1.11-.890-2-2-2zm-6 0h-4V4h4v2z',
    hotel: 'M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z',
    car: 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.660 0-1.21.420-1.42 1.01L3 12v8c0 .550.45 1 1 1h1c.550 0 1-.450 1-1v-1h12v1c0 .550.45 1 1 1h1c.550 0 1-.450 1-1v-8l-2.08-5.99zM6.5 16c-.830 0-1.5-.670-1.5-1.5S5.67 13 6.5 13s1.5.670 1.5 1.5S7.33 16 6.5 16zm11 0c-.830 0-1.5-.670-1.5-1.5s.670-1.5 1.5-1.5 1.5.670 1.5 1.5-.670 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z',
    pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
    food: 'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z',
    star: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.610L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z'
  };
  function font(s, w) { c.font = (w || 400) + ' ' + s + 'px ' + F; }
  function lines(t, max) {
    var out = [], l = '';
    String(t).split(/\s+/).forEach(function (w) { var n = l ? l + ' ' + w : w; if (l && c.measureText(n).width > max) { out.push(l); l = w; } else l = n; });
    if (l) out.push(l); return out;
  }
  /* הגודל הכי גדול שנכנס לרוחב ולמספר השורות, עם שורות מאוזנות */
  function fit(t, max, n, big, small, w) {
    for (var s = big; ; s -= 2) {
      font(s, w); var l = lines(t, max), ok = l.length <= n && l.every(function (x) { return c.measureText(x).width <= max; });
      if (ok || s <= small) {
        if (l.length > 1) for (var m = max * .97; m > max * .45; m -= max * .03) { var k = lines(t, m); if (k.length > l.length || k.some(function (x) { return c.measureText(x).width > max; })) break; l = k; }
        return { s: s, l: l, w: w };
      }
    }
  }
  /* o.y הוא ראש הבלוק. מחזיר את תחתית הבלוק */
  function put(f, x, y, color, align, lh) {
    font(f.s, f.w); c.fillStyle = color; c.textAlign = align || 'center'; c.textBaseline = 'alphabetic'; lh = f.s * (lh || 1.12);
    f.l.forEach(function (t, i) { c.fillText(t, x, y + f.s * .82 + i * lh); }); return y + high(f, lh / f.s);
  }
  function high(f, lh) { return f.s + (f.l.length - 1) * f.s * (lh || 1.12); }
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function grad(x0, y0, x1, y1, st) { var g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function cover(im, x, y, w, h, fy) {
    if (L.photo_y != null) fy = L.photo_y / 100;
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
    c.drawImage(im, (iw - sw) / 2, (ih - sh) * (fy == null ? .5 : fy), sw, sh, x, y, w, h);
  }
  function icon(n, x, y, s, color) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.fillStyle = color; c.fill(new Path2D(P[n] || P.check)); c.restore(); }
  function brush(x, y, w, h, color) {
    var n = 26, i, r = function (k) { var v = Math.sin(k * 127.1) * 43758.5; return v - Math.floor(v); };
    c.fillStyle = color; c.beginPath(); c.moveTo(x, y + h * .3);
    for (i = 0; i <= n; i++) c.lineTo(x + w * i / n, y + r(i) * h * .07 - Math.sin(i / n * Math.PI) * h * .05);
    for (i = 0; i <= 5; i++) c.lineTo(x + w + (i % 2 ? 2 : -8) + r(i + 40) * 9, y + h * (.12 + i * .15));
    for (i = n; i >= 0; i--) c.lineTo(x + w * i / n, y + h - r(i + 70) * h * .07 + Math.sin(i / n * Math.PI) * h * .05);
    for (i = 5; i >= 0; i--) c.lineTo(x + (i % 2 ? -2 : 8) - r(i + 90) * 9, y + h * (.12 + i * .15));
    c.closePath(); c.fill();
  }
  /* הלוגו, ממורכז ב-x, רוחב w */
  function logo(x, y, w, ink, pink) {
    c.save(); c.translate(x - w / 2, y); c.scale(w / 216, w / 216); c.direction = 'ltr'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; font(35, 700); c.fillStyle = ink;
    [['meital’is', 8, 54], ['travel', 46, 80]].forEach(function (a) { c.save(); c.translate(a[1], a[2]); c.rotate(-6 * Math.PI / 180); c.fillText(a[0], 0, 0); c.restore(); });
    c.strokeStyle = pink; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D('M37 66C14 74 12 92 48 96c44 5 88-6 112-26-9-6-12-14-6-17 5-2 8 3 8 6 2-5 8-6 9 0 0 5-6 9-9 12l13-13'));
    c.translate(192, 34); c.rotate(48 * Math.PI / 180); c.scale(1.55, 1.55); c.translate(-12, -12); c.fillStyle = pink; c.fill(new Path2D(P.plane)); c.restore();
  }
  /* איפה הלוגו: למעלה או למטה, ומרכז ה-x שלו. כל עיצוב שומר לו מקום, ולכן הוא לא עולה על טקסט */
  function spot(def, w) {
    w *= L.logo_size || 1; var a = (L.logo && L.logo !== 'auto' ? L.logo : def).split('-');
    return { top: a[0] === 'top', side: a[1], w: w, h: w * 104 / 216, x: a[1] === 'right' ? W - 64 - w / 2 : a[1] === 'left' ? 64 + w / 2 : W / 2 };
  }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(h, to, k) { var a = rgb(h), b = rgb(to); return '#' + a.map(function (v, i) { return ('0' + Math.round(v + (b[i] - v) * k).toString(16)).slice(-2); }).join(''); }
  function lum(h) { var a = rgb(h).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; }
  /* צבע ההדגשה שנבחר, כהה מספיק לטקסט לבן או בהיר מספיק לרקע כהה */
  function dark(def) { var h = L.accent; if (!h) return def; while (1.05 / (lum(h) + .05) < 4.5) h = mix(h, '#000000', .08); return h; }
  function light(def) { var h = L.accent; if (!h) return def; while (lum(h) < .27) h = mix(h, '#ffffff', .08); return h; }
  function hook(d, w, n, big, small, wt) { var k = L.hook_size || 1; return fit(d.hook, w, n, Math.round(big * k), Math.round(small * k), wt); }
  function shade(on) { c.shadowColor = on ? 'rgba(10,8,30,.55)' : 'transparent'; c.shadowBlur = on ? 22 : 0; c.shadowOffsetY = on ? 3 : 0; }
  function meta(d) { return [d.date, d.sub].filter(Boolean); }

  /* 1. בולט: כמו הפלייר של תאילנד */
  function bold(H, im, d) {
    var navy = '#0f1440', pink = dark('#e5127d'), hot = light('#ff4fa3'), big = H > 1500, pad = 70, iw = W - pad * 2;
    var items = d.items.slice(0, big ? 5 : 4).map(function (t) { return fit(t.text, iw, 1, big ? 42 : 37, 24, 500); }), ih = big ? 62 : 51;
    var price = d.price ? fit(d.price, 520, 1, big ? 150 : 122, 60, 700) : null, pn = d.price_note ? fit(d.price_note, iw, 1, 36, 24, 500) : null;
    var cta = fit(d.cta, 700, 1, 46, 28, 700), ch = 138, g = spot('bottom-center', big ? 190 : 150), lh = g.top ? -8 : g.h, bot = big ? 90 : 34;
    var need = items.length * ih + (price ? price.s + 26 : 0) + (pn ? pn.s + 14 : 0) + 30 + ch + 18 + lh + 34 + bot, top = H - need, ph = top + (big ? 150 : 110);
    c.fillStyle = navy; c.fillRect(0, 0, W, H); var sky = big ? 150 : 0; if (sky) c.drawImage(im, 0, 0, im.naturalWidth || im.width, 6, 0, 0, W, sky + 2); cover(im, 0, sky, W, ph - sky, 0);
    c.fillStyle = grad(0, 0, 0, ph * .62, [[0, 'rgba(15,16,58,.86)'], [.55, 'rgba(15,16,58,.42)'], [1, 'rgba(15,16,58,0)']]); c.fillRect(0, 0, W, ph * .62);
    c.fillStyle = grad(0, ph - 300, 0, ph + 1, [[0, 'rgba(15,20,64,0)'], [.62, 'rgba(15,20,64,.86)'], [1, navy]]); c.fillRect(0, ph - 300, W, 302);
    var y = big ? 150 : 56; if (g.top) { y -= big ? 60 : 24; logo(g.x, y, g.w, '#fff', hot); y += g.h + 18; }
    var h = hook(d, iw + 40, 2, big ? 118 : 98, 50, 700); shade(true); y = put(h, W / 2, y, '#fff', 'center', 1.1) + (big ? 36 : 26); shade(false);
    if (d.places) { var p = fit(d.places, iw - 90, 1, 54, 28, 700); font(p.s, 700); var pw = c.measureText(p.l[0]).width + 110; brush((W - pw) / 2, y, pw, p.s + 40, pink); put(p, W / 2, y + 20, '#fff'); y += p.s + 40 + 22; }
    shade(true); meta(d).forEach(function (t, i) { y = put(fit(t, iw, 1, i ? 36 : 48, 26, i ? 500 : 700), W / 2, y, '#fff') + 14; }); shade(false);
    y = top; items.forEach(function (f) { put(f, W / 2, y, '#fff'); y += ih; });
    if (price) {
      y += 14; put(price, W / 2, y, hot); font(price.s, 700); var a = c.measureText(price.l[0]).width / 2 + 44, ly = y + price.s * .52;
      c.strokeStyle = hot; c.lineWidth = 3; c.beginPath(); c.moveTo(pad + 40, ly); c.lineTo(W / 2 - a, ly); c.moveTo(W / 2 + a, ly); c.lineTo(W - pad - 40, ly); c.stroke(); y += price.s + 12;
    }
    if (pn) y = put(pn, W / 2, y, '#fff') + 14;
    y += 30; c.fillStyle = grad(150, 0, W - 150, 0, L.accent ? [[0, mix(pink, '#000000', .15)], [1, pink]] : [[0, '#c40a66'], [1, '#e8198a']]); rr(150, y, W - 300, ch, 44); c.fill();
    put(cta, W / 2, y + 22, '#fff'); put({ s: 44, w: 700, l: [d.phone] }, W / 2, y + 78, '#fff'); y += ch + 18;
    if (!g.top) logo(g.x, y, g.w, '#fff', hot); y += lh + 8; put({ s: 20, w: 400, l: [d.fine] }, W / 2, y, 'rgba(255,255,255,.75)');
  }

  /* 2. יוקרתי: תמונה מלאה, מעט מילים, הרבה אוויר */
  function lux(H, im, d) {
    var big = H > 1500, R = W - 96, iw = W - 192, cream = '#fff6ea', soft = L.accent ? mix(L.accent, '#ffffff', .7) : '#f6c9d6', wine = dark('#6d1a3c'), g = spot('top-center', big ? 270 : 230), lh = g.top ? 0 : g.h + 14;
    var h = hook(d, iw, 2, big ? 112 : 94, 50, 500), m = fit(meta(d).join('  |  '), iw, 1, 38, 24, 500), pl = d.places ? fit(d.places, iw, 1, 42, 26, 600) : null;
    var it = d.items.slice(0, 4).map(function (t) { return fit(t.text, iw / 2 - 74, 2, 31, 22, 400); }), rows = Math.ceil(it.length / 2), rh = 80;
    var foot = 150, need = (pl ? pl.s + 20 : 0) + high(h, 1.1) + 26 + m.s + 34 + rows * rh + 24 + foot + lh + 34, y = H - need - (big ? 120 : 74);
    cover(im, 0, 0, W, H, .3);
    c.fillStyle = grad(0, 0, 0, 330, [[0, 'rgba(30,10,20,.6)'], [1, 'rgba(30,10,20,0)']]); c.fillRect(0, 0, W, 330);
    var g0 = Math.max(0, y - 330); c.fillStyle = grad(0, g0, 0, H, [[0, 'rgba(38,12,24,0)'], [Math.min(.6, 330 / (H - g0)), 'rgba(38,12,24,.8)'], [1, 'rgba(28,8,18,.97)']]); c.fillRect(0, g0, W, H - g0);
    c.strokeStyle = 'rgba(255,246,234,.55)'; c.lineWidth = 2; rr(36, 36, W - 72, H - 72, 26); c.stroke();
    if (g.top) logo(g.x, big ? 110 : 66, g.w, '#fff', light('#ffb3cf'));
    if (pl) y = put(pl, R, y, soft, 'right') + 20;
    y = put(h, R, y, '#fff', 'right', 1.1) + 26; y = put(m, R, y, cream, 'right') + 34;
    c.fillStyle = 'rgba(255,246,234,.35)'; c.fillRect(96, y - 14, iw, 2); y += 12;
    it.forEach(function (f, i) { var x = i % 2 ? 96 + iw / 2 - 20 : R, yy = y + Math.floor(i / 2) * rh; icon(d.items[i].icon, x - 38, yy + 4, 36, soft); put(f, x - 56, yy + (f.l.length > 1 ? 0 : 6), cream, 'right', 1.15); });
    y += rows * rh + 24;
    var left = 96, cw = d.price ? 400 : iw;
    if (d.price) { put(fit(d.price, iw - 440, 1, 104, 50, 600), R, y, '#fff', 'right'); if (d.price_note) put(fit(d.price_note, iw - 440, 1, 32, 20, 400), R, y + 108, cream, 'right'); }
    c.fillStyle = cream; rr(left, y + 2, cw, 122, 61); c.fill(); put(fit(d.cta, cw - 60, 1, 36, 20, 700), left + cw / 2, y + 26, wine); put({ s: 36, w: 600, l: [d.phone] }, left + cw / 2, y + 70, wine);
    put({ s: 20, w: 400, l: [d.fine] }, W / 2, y + foot + lh + 2, 'rgba(255,246,234,.78)'); if (lh) logo(g.x, y + foot - 6, g.w, '#fff', light('#ffb3cf'));
  }

  /* 3. קרם: כמו האתר, קשת וצבעי ורוד עתיק */
  function cream(H, im, d) {
    var big = H > 1500, ink = '#3b2329', rose = dark('#a33f62'), iw = W - 150;
    var h = hook(d, iw, 2, big ? 96 : 76, 44, 700), pl = d.places ? fit(d.places, iw - 60, 1, 40, 26, 600) : null, m = fit(meta(d).join('  |  '), iw, 1, 38, 24, 500);
    var it = d.items.slice(0, 4).map(function (t) { return fit(t.text, iw / 2 - 92, 2, 31, 22, 500); }), rows = Math.ceil(it.length / 2), rh = big ? 98 : 84, s = spot('top-center', big ? 250 : 190), lh = s.top ? s.h + 14 : 20, low = s.top ? 0 : s.h + 12, bot = big ? 90 : 34;
    var need = (pl ? pl.s + 14 : 0) + high(h, 1.1) + 18 + m.s + 28 + rows * rh + 10 + 124 + 16 + 24 + low + bot, at = (big ? 90 : 26) + lh, ay = H - need, ah = ay - at - 26, aw = Math.min(900, big ? 900 : 860);
    c.fillStyle = '#fffaf2'; c.fillRect(0, 0, W, H); var g = c.createRadialGradient(0, H * .2, 0, 0, H * .2, 800); g.addColorStop(0, '#f6dfe1'); g.addColorStop(1, 'rgba(246,223,225,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(W, H * .85, 0, W, H * .85, 700); g.addColorStop(0, '#f8e6df'); g.addColorStop(1, 'rgba(248,230,223,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (s.top) logo(s.x, big ? 90 : 26, s.w, ink, L.accent ? rose : '#b24a6e');
    var x = (W - aw) / 2, r = Math.min(aw / 2, ah * .8);
    c.fillStyle = '#ecc5cd'; c.beginPath(); c.ellipse(W / 2 - 22, at + ah * .5, aw / 2 + 38, ah * .485, -.05, 0, 7); c.fill();
    c.save(); c.beginPath(); c.moveTo(x, at + ah - 40); c.lineTo(x, at + r); c.ellipse(x + aw / 2, at + r, aw / 2, r, 0, Math.PI, 0); c.lineTo(x + aw, at + ah - 40); c.arcTo(x + aw, at + ah, x + aw - 40, at + ah, 40); c.lineTo(x + 40, at + ah); c.arcTo(x, at + ah, x, at + ah - 40, 40); c.closePath();
    c.lineWidth = 22; c.strokeStyle = '#fff'; c.stroke(); c.clip(); cover(im, x, at, aw, ah, .3); c.restore();
    if (d.price) {
      var cr = big ? 160 : 132, cx = x + 96, cy = at + ah - cr * 1.02; c.fillStyle = grad(cx - cr, cy, cx + cr, cy, L.accent ? [[0, mix(rose, '#000000', .15)], [1, rose]] : [[0, '#8f3354'], [1, '#b5507a']]); c.beginPath(); c.arc(cx, cy, cr, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 8; c.stroke();
      var pf = fit(d.price, cr * 1.72, 1, 76, 34, 700), nf = d.price_note ? fit(d.price_note, cr * 1.5, 2, 28, 18, 500) : null, th = pf.s + (nf ? high(nf) + 8 : 0); put(pf, cx, cy - th / 2, '#fff'); if (nf) put(nf, cx, cy - th / 2 + pf.s + 8, '#fff');
    }
    var y = ay; if (pl) y = put(pl, W / 2, y, rose) + 14; y = put(h, W / 2, y, ink, 'center', 1.1) + 18; y = put(m, W / 2, y, '#65505a') + 28;
    it.forEach(function (f, i) { var rx = i % 2 ? 75 + iw / 2 - 10 : W - 75, yy = y + Math.floor(i / 2) * rh; c.fillStyle = '#f3dcdf'; c.beginPath(); c.arc(rx - 32, yy + 32, 32, 0, 7); c.fill(); icon(d.items[i].icon, rx - 50, yy + 14, 36, rose); put(f, rx - 80, yy + 32 - high(f, 1.15) / 2, ink, 'right', 1.15); });
    y += rows * rh + 10; c.fillStyle = grad(130, 0, W - 130, 0, L.accent ? [[0, mix(rose, '#000000', .15)], [1, rose]] : [[0, '#9a3a5b'], [1, '#b5507a']]); rr(130, y, W - 260, 124, 62); c.fill();
    put(fit(d.cta, 700, 1, 42, 26, 700), W / 2, y + 20, '#fff'); put({ s: 38, w: 600, l: [d.phone] }, W / 2, y + 71, '#fff'); put({ s: 20, w: 400, l: [d.fine] }, W / 2, y + 140 + low, '#65505a'); if (low) logo(s.x, y + 134, s.w, ink, L.accent ? rose : '#b24a6e');
  }

  /* 4. איתי: מיטל בצד שמאל של התמונה והטקסט בבועה לבנה מימין, כמו בפליירים שהיא מופיעה בהם */
  function me(H, im, d) {
    var big = H > 1500, navy = '#14143c', pink = dark('#e5127d'), g = spot('top-left', big ? 330 : 270), cw = big ? 560 : 540, cx = W - 44 - cw, iw = cw - 84, mid = cx + cw / 2;
    var price = d.price ? fit(d.price, 420, 1, big ? 128 : 108, 54, 700) : null, pn = d.price_note ? fit(d.price_note, 420, 1, 32, 20, 500) : null;
    var band = 222 + (big ? 70 : 0) + (g.top ? 0 : g.h + 10), by = H - band, ph = Math.min(by + 40, W * 1.25), py = by + 40 - ph;
    if (py > 0) c.drawImage(im, 0, 0, im.naturalWidth || im.width, 6, 0, 0, W, py + 2); cover(im, 0, py, W, ph, big ? 0 : .1);
    c.fillStyle = grad(0, by - 170, 0, by + 30, [[0, 'rgba(20,20,60,0)'], [1, 'rgba(20,20,60,.6)']]); c.fillRect(0, by - 170, W, 200);
    var top = big ? 120 : 44; if (g.top) { c.save(); c.shadowColor = 'rgba(255,255,255,.95)'; c.shadowBlur = 26; logo(g.x, top, g.w, navy, pink); logo(g.x, top, g.w, navy, pink); c.restore(); }
    var h = hook(d, iw, 4, big ? 78 : 70, 36, 700), pl = d.places ? fit(d.places, iw - 40, 1, 40, 24, 700) : null, mt = meta(d).map(function (t, i) { return fit(t, iw, 1, i ? 30 : 38, 20, i ? 500 : 700); });
    var it = d.items.slice(0, 5).map(function (t) { return fit(t.text, iw - 62, 2, 32, 22, 500); });
    var hi = function () { return 44 + high(h, 1.1) + 20 + (pl ? pl.s + 48 : 0) + mt.reduce(function (a, f) { return a + f.s + 12; }, 0) + 18 + it.reduce(function (a, f) { return a + Math.max(44, high(f, 1.12)) + 16; }, 0) + 24; };
    var y0 = g.top && g.side !== 'left' ? top + g.h + 24 : big ? (g.top ? top + g.h + 40 : 130) : 52, room = by - 40 - y0; while (hi() > room && it.length > 2) it.pop(); while (hi() > room && h.s > 34) h = fit(d.hook, iw, 4, h.s - 4, 30, 700);
    var ch = hi(); if (big) y0 += Math.max(0, Math.min(90, (room - ch) / 2));
    c.save(); c.shadowColor = 'rgba(20,20,60,.35)'; c.shadowBlur = 40; c.shadowOffsetY = 14; c.fillStyle = 'rgba(255,255,255,.96)'; rr(cx, y0, cw, ch, 46); c.fill(); c.restore();
    c.strokeStyle = pink; c.lineWidth = 6; rr(cx, y0, cw, ch, 46); c.stroke();
    var y = put(h, mid, y0 + 44, navy, 'center', 1.1) + 20;
    if (pl) { font(pl.s, 700); var pw = Math.min(cw - 30, c.measureText(pl.l[0]).width + 70); brush(mid - pw / 2, y, pw, pl.s + 30, pink); put(pl, mid, y + 15, '#fff'); y += pl.s + 48; }
    mt.forEach(function (f) { y = put(f, mid, y, navy) + 12; }); y += 18;
    it.forEach(function (f, i) { var rh = Math.max(44, high(f, 1.12)); icon(d.items[i].icon, cx + cw - 42 - 38, y + rh / 2 - 19, 38, pink); put(f, cx + cw - 42 - 54, y + (rh - high(f, 1.12)) / 2, navy, 'right', 1.12); y += rh + 16; });
    c.fillStyle = navy; c.beginPath(); c.moveTo(0, by + 26); c.quadraticCurveTo(W / 2, by - 26, W, by + 26); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
    var bx = price ? 44 : 190, bw = price ? 540 : 700, yy = by + 34; c.fillStyle = grad(bx, 0, bx + bw, 0, [[0, mix(pink, '#000000', .15)], [1, pink]]); rr(bx, yy, bw, 112, 56); c.fill();
    put(fit(d.cta, bw - 70, 1, 38, 22, 700), bx + bw / 2, yy + 17, '#fff'); put({ s: 38, w: 700, l: [d.phone] }, bx + bw / 2, yy + 61, '#fff');
    if (price) { var th = price.s + (pn ? pn.s + 4 : 0), ty = yy + 58 - th / 2; put(price, W - 44 - 220, ty, light('#ff4fa3')); if (pn) put(pn, W - 44 - 220, ty + price.s + 4, '#fff'); }
    if (!g.top) logo(g.x, yy + 122, g.w, '#fff', light('#ff4fa3'));
    put({ s: 19, w: 400, l: [d.fine] }, W / 2, H - (big ? 100 : 32), 'rgba(255,255,255,.8)');
  }

  var T = { bold: bold, lux: lux, cream: cream, me: me };
  return {
    names: { bold: 'בולט', lux: 'יוקרתי', cream: 'קרם', me: 'איתי' },
    draw: async function (cv, o) {
      await Promise.all(['400 40px "Google Sans"', '500 40px "Google Sans"', '700 40px "Google Sans"'].map(function (f) { return document.fonts.load(f, 'אבג abc 123 ₪'); }));
      var H = o.size === 'story' ? 1920 : 1350; cv.width = W; cv.height = H; c = cv.getContext('2d'); c.direction = 'rtl'; L = o.look || {};
      (T[o.tpl] || bold)(H, o.img, o.d);
    }
  };
})();

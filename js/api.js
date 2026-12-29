/* גישה לדילים. דף הנחיתה קורא ישירות מ-Supabase; דף הניהול משתמש בספרייה המלאה.
   בלי הגדרות Supabase, ורק על המחשב המקומי, פועל מצב הדגמה ששומר בדפדפן. */
window.MT = (function () {
  var C = window.MT_CONFIG, live = !!(C.supabaseUrl && C.supabaseKey);
  var local = /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)$/.test(location.hostname) || location.protocol === 'file:';
  var demo = !live && local;
  var url = C.supabaseUrl.replace(/\/+$/, '');
  var MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  var SEED = [
    { id: 'demo-1', title: 'תאילנד: פוקט, קוסמוי ובנגקוק', badge: '', start_date: '2027-03-08', end_date: '2027-03-22', price: 9000, currency: 'ILS', price_note: 'לאדם בהרכב זוגי', description: 'מחליפים את מרץ בארץ בחופים של תאילנד.\nאפשר להזמין דרכי גם העברות ואטרקציות.', includes: ['טיסות עם קונקשן קצר וכבודה מלאה', '3 מלונות כולל ארוחת בוקר', 'טיסות פנים כולל כבודה'], image_url: 'img/deals/thailand-march-2027.webp', is_active: true, expires_on: '2027-03-07', sort_order: 1 },
    { id: 'demo-2', title: 'קפדוקיה ואיסטנבול: טיול נשים', badge: 'עד 12 נשים', start_date: '2027-05-23', end_date: '2027-05-30', price: null, currency: 'ILS', price_note: '', description: 'טיול נשים עם מיטל וציפי: 8 ימים, 7 לילות.\nנבקר באתרי צילום של סדרות טורקיות, ואולי אפילו נפגוש את השחקנים!', includes: ['טיסות עם קונקשן וטיסות פנים', 'כבודה כלולה', 'מלונות וארוחות בוקר', 'העברות ונהגים צמודים', 'מדריך מקומי בקפדוקיה'], image_url: 'img/deals/turkey-may-2027.webp', is_active: true, expires_on: '2027-05-22', sort_order: 2 }
  ];
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date()); }
  function demoAll() { try { return JSON.parse(localStorage.getItem('mt_demo')) || SEED.slice(); } catch (e) { return SEED.slice(); } }
  function visible(d) { return d.is_active && (!d.expires_on || d.expires_on >= today()); }
  function sort(a, b) { return a.sort_order - b.sort_order; }
  return {
    live: live, demo: demo, url: url, today: today, visible: visible,
    demoAll: demoAll, demoSave: function (l) { localStorage.setItem('mt_demo', JSON.stringify(l)); },
    list: async function () {
      if (demo) return demoAll().filter(visible).sort(sort);
      if (!live) return [];
      var r = await fetch(url + '/rest/v1/deals?select=*&is_active=eq.true&or=(expires_on.is.null,expires_on.gte.' + today() + ')&order=sort_order.asc,created_at.desc', { headers: { apikey: C.supabaseKey } });
      if (!r.ok) throw new Error('deals ' + r.status);
      return r.json();
    },
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); },
    img: function (u, base) { return /^https:\/\//.test(u || '') || /^data:image\//.test(u || '') ? u : /^img\//.test(u || '') ? (base || '') + u : ''; },
    vid: function (u, base) { return /^https:\/\//.test(u || '') ? u : /^video\//.test(u || '') ? (base || '') + u : ''; },
    /* הנגן הרשמי של אינסטגרם, לפי הקישור בלבד */
    ig: function (u) { var m = /^https:\/\/www\.instagram\.com\/(?:[A-Za-z0-9._]+\/)?(reel|p|tv)\/([A-Za-z0-9_-]+)\//.exec(u || ''); return m ? 'https://www.instagram.com/' + m[1] + '/' + m[2] + '/embed/' : ''; },
    igFrame: function (u) { return '<iframe src="' + MT.ig(u) + '" loading="lazy" title="סרטון מאינסטגרם" inert></iframe>'; },
    reels: async function () {
      if (!live) return null;
      var r = await fetch(url + '/rest/v1/reels?select=url,caption,image_url,video_url&is_active=eq.true&order=sort_order.asc,created_at.desc', { headers: { apikey: C.supabaseKey } });
      return r.ok ? r.json() : null;
    },
    price: function (d) { return d.price == null ? '' : ({ ILS: '₪', USD: '$', EUR: '€' }[d.currency] || '') + Number(d.price).toLocaleString('he-IL'); },
    dates: function (d) {
      function f(s) { var a = s.split('-').map(Number); return { y: a[0], m: a[1], d: a[2] }; }
      if (!d.start_date) return '';
      var a = f(d.start_date), b = d.end_date && d.end_date !== d.start_date ? f(d.end_date) : null, L = function (x) { return 'ב' + MONTHS[x.m - 1]; };
      if (!b) return a.d + ' ' + L(a) + ' ' + a.y;
      if (a.y === b.y && a.m === b.m) return a.d + ' עד ' + b.d + ' ' + L(a) + ' ' + a.y;
      return a.d + ' ' + L(a) + (a.y !== b.y ? ' ' + a.y : '') + ' עד ' + b.d + ' ' + L(b) + ' ' + b.y;
    },
    wa: function (text) { return 'https://wa.me/' + C.whatsapp + '?text=' + encodeURIComponent(text); }
  };
})();

(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = MT.esc;

  $$('[data-wa]').forEach(function (a) { a.href = MT.wa(a.dataset.wa); });
  MT_quiz($('#lead-quiz'));

  /* ---- דילים ---- */
  var list = $('#deal-list'), modal = $('#deal-modal'), deals = [];
  function pic(d, eager) { var u = MT.img(d.image_url); return u ? '<img class="deal__img" src="' + esc(u) + '" alt="" ' + (eager ? '' : 'loading="lazy"') + '>' : '<span class="deal__img noimg" aria-hidden="true"><svg><use href="#i-plane"/></svg></span>'; }
  function price(d) { return d.price == null ? '<span class="price" style="font-size:1.2rem">מחיר אישי בוואטסאפ</span>' : '<span class="price"><bdi>' + MT.price(d) + '</bdi>' + (d.price_note ? '<small>' + esc(d.price_note) + '</small>' : '') + '</span>'; }
  function msg(t) { list.innerHTML = '<div class="deals__msg"><p>' + t + '</p><a class="btn" href="#lead">ספרו לי לאן בא לכם</a></div>'; }
  MT.list().then(function (l) {
    deals = l;
    if (!l.length) return msg('הדילים הבאים בדרך. בינתיים אפשר לבנות חופשה בדיוק לפי מה שמתאים לכם.');
    list.innerHTML = l.map(function (d, i) {
      return '<button type="button" class="deal" data-i="' + i + '" aria-haspopup="dialog">' + pic(d) + '<span class="deal__body">' + (d.badge ? '<span class="tag">' + esc(d.badge) + '</span>' : '') + '<b>' + esc(d.title) + '</b><span>' + MT.dates(d) + '</span><span class="deal__foot">' + price(d) + '<span class="more">לפרטים <svg aria-hidden="true"><use href="#i-arrow"/></svg></span></span></span></button>';
    }).join('');
  }).catch(function () { msg('לא הצלחנו לטעון את הדילים כרגע. אפשר לרענן את הדף, או לשאול אותי ישירות.'); })
    .finally(function () { list.setAttribute('aria-busy', 'false'); arrows(list); dispatchEvent(new Event('mt:deals')); });

  function open(m) { m.showModal(); m.scrollTop = 0; document.body.style.overflow = 'hidden'; if (window.MT_lenis) MT_lenis.stop(); }
  [modal, $('#img-modal')].forEach(function (m) {
    m.setAttribute('data-lenis-prevent', '');
    m.addEventListener('close', function () { document.body.style.overflow = ''; if (window.MT_lenis) MT_lenis.start(); });
    m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('.modal__x')) m.close(); });
  });
  var X = '<button type="button" class="modal__x" aria-label="סגירה">×</button>';
  list.addEventListener('click', function (e) {
    var b = e.target.closest('.deal'); if (!b) return; var d = deals[b.dataset.i];
    modal.innerHTML = X + '<div class="dm">' + pic(d, true) + '<div class="dm__in">' + (d.badge ? '<span class="tag">' + esc(d.badge) + '</span>' : '') + '<h2 id="deal-title">' + esc(d.title) + '</h2><p class="dm__date">' + MT.dates(d) + '</p>' + (d.description ? '<p class="dm__desc">' + esc(d.description) + '</p>' : '') +
      (d.includes && d.includes.length ? '<h3>מה כלול</h3><ul class="ticks">' + d.includes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + price(d) +
      '<div class="dm__cta"><button type="button" class="btn" data-close-deal>סוגרים עכשיו<span class="btn__arrow" aria-hidden="true"><svg><use href="#i-arrow"/></svg></span></button></div></div></div>';
    $('[data-close-deal]', modal).onclick = function () {
      modal.innerHTML = X + '<div class="dm dm--quiz"><div class="dm__in"><p class="dm__date">עוד רגע בוואטסאפ עם מיטל</p><h2 id="deal-title">' + esc(d.title) + '</h2><div></div></div></div>';
      MT_quiz($('.dm__in > div', modal), d); modal.scrollTop = 0; $('legend', modal).focus();
    };
    open(modal);
  });

  /* ---- הודעות מוגדלות ---- */
  $$('.note').forEach(function (n) {
    var im = $('img', n); if (im.getAttribute('height') / im.getAttribute('width') > 1.35) im.dataset.tall = '';
    n.onclick = function () { var m = $('#img-modal'); m.innerHTML = X; var c = im.cloneNode(); c.loading = 'eager'; m.append(c); open(m); };
  });

  /* ---- סרטון ---- */
  var hv = $('.hero__video');
  hv.onclick = function () {
    var v = document.createElement('video'); v.src = hv.dataset.video; v.controls = true; v.autoplay = true; v.playsInline = true; v.setAttribute('aria-label', 'סרטון היכרות עם מיטל, עם כתוביות בעברית');
    hv.parentNode.classList.add('is-playing'); $('.hero__note').hidden = true; hv.replaceWith(v); v.focus();
  };

  /* ---- פסי גלילה ---- */
  function arrows(strip) {
    var box = strip._ar;
    if (!box) {
      box = strip._ar = document.createElement('div'); box.className = 'arrows';
      box.innerHTML = '<button type="button" aria-label="הקודם"><svg aria-hidden="true"><use href="#i-arrow"/></svg></button><button type="button" aria-label="הבא"><svg aria-hidden="true"><use href="#i-arrow"/></svg></button>';
      strip.after(box);
      var go = function (dir) { var w = strip.firstElementChild.offsetWidth + 20; strip.scrollBy({ left: dir * w, behavior: window.MT_calm() ? 'auto' : 'smooth' }); };
      box.children[0].onclick = function () { go(1); }; box.children[1].onclick = function () { go(-1); };
    }
    box.hidden = strip.scrollWidth <= strip.clientWidth + 4;
    strip.style.justifyContent = box.hidden ? 'center' : '';
  }
  $$('.strip').forEach(function (s) { if (s !== list) arrows(s); });
  addEventListener('resize', function () { $$('.strip').forEach(arrows); });

  /* ---- סרטונים: מה שבחדר הבקרה מחליף את מה שכתוב בדף. אם אין חיבור, נשאר מה שבדף ---- */
  MT.reels().then(async function (l) {
    var s = $('.strip--reels'); if (!l) return;
    /* נוסף מקישור: אם כבר הוכן לו קטע קצר (video/reels) מציגים אותו, ואם לא, את הנגן של אינסטגרם */
    await Promise.all(l.map(async function (d) {
      if (!/\/embed\/$/.test(d.video_url)) return; var c = d.video_url.split('/')[4], v = 'video/reels/' + c + '.mp4';
      var r = await fetch(v, { method: 'HEAD' }).catch(function () {}); if (r && r.ok) { d.video_url = v; d.image_url = 'img/reels/' + c + '.webp'; }
    }));
    var now = $$('.reel', s).map(function (a) { return [a.href, $('.reel__cap', a).firstChild.nodeValue, $('video', a).getAttribute('src')].join('|'); }).join();
    if (l.map(function (d) { return [d.url, d.caption, d.video_url].join('|'); }).join() === now) return;
    s.closest('.reels').hidden = !l.length;
    s.innerHTML = l.map(function (d) {
      var im = esc(MT.img(d.image_url)), v = esc(MT.vid(d.video_url)), ig = /\/embed\/$/.test(d.video_url) && MT.ig(d.url);
      return '<a class="reel' + (ig ? ' reel--ig' : '') + '" href="' + (/^https:\/\/www\.instagram\.com\//.test(d.url) ? esc(d.url) : '#') + '" target="_blank" rel="noopener">' + (ig ? MT.igFrame(d.url) : v ? '<video src="' + v + '" poster="' + im + '" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>' : '<img src="' + im + '" alt="" loading="lazy">') + '<span class="reel__cap">' + esc(d.caption) + '<span class="sr"> (נפתח באינסטגרם)</span></span></a>';
    }).join('');
    if (l.length) arrows(s); dispatchEvent(new Event('mt:reels'));
  }).catch(function () {});

  $$('[data-coverflow]').forEach(function (s) {
    var tick = false;
    function draw() {
      tick = false; var r = s.getBoundingClientRect(), mid = r.left + r.width / 2, flat = window.MT_calm();
      [].map.call(s.children, function (c) { var b = c.getBoundingClientRect(); return b.left + b.width / 2; }).forEach(function (x, i) {
        var c = s.children[i], k = Math.max(-2, Math.min(2, (x - mid) / c.offsetWidth));
        c.style.setProperty('--s', flat ? 1 : 1 - Math.abs(k) * .09); c.style.setProperty('--r', flat ? '0deg' : k * 3.5 + 'deg'); c.style.setProperty('--o', flat ? 1 : 1 - Math.abs(k) * .22);
      });
    }
    var q = function () { if (!tick) { tick = true; requestAnimationFrame(draw); } };
    s.addEventListener('scroll', q, { passive: true }); addEventListener('resize', q); draw();
    s.scrollLeft = -(s.children[1].offsetWidth * 2); q();
  });
})();

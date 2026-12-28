/* כל התנועה באתר (GSAP + ScrollTrigger + Lenis). הכול יושב בהקשר אחד,
   ולכן "עצירת תנועה" בתפריט הנגישות, או הגדרת המכשיר, מכבות אותו לגמרי. */
(function () {
  var root = document.documentElement, $ = function (s, r) { return (r || document).querySelector(s); }, all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var mm = matchMedia('(prefers-reduced-motion: reduce)'), desk = matchMedia('(min-width: 980px)'), mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var ctx = null, lenis = null, raf = null;

  /* סרטוני רילס: מתנגנים רק כשרואים אותם, ורק כשתנועה מותרת */
  var seen = new Set(), vio = new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); }); videos(); }, { threshold: .35 });
  function videos() { all('.reel video').forEach(function (v) { if (ctx && seen.has(v)) v.play().catch(function () {}); else v.pause(); }); }
  function watch() { vio.disconnect(); seen.clear(); all('.reel video').forEach(function (v) { v.muted = true; vio.observe(v); }); }
  watch(); addEventListener('mt:reels', function () { watch(); if (ctx) ScrollTrigger.refresh(); });

  /* הכותרת העליונה יורדת מהדרך בגלילה למטה וחוזרת בגלילה למעלה */
  var hdr = $('.hdr'), last = scrollY, bar = $('.progress');
  addEventListener('scroll', function () {
    var y = scrollY; if (Math.abs(y - last) > 6) { hdr.classList.toggle('is-hidden', y > last && y > 240); last = y; }
    bar.style.setProperty('--pg', (y / Math.max(1, root.scrollHeight - innerHeight)).toFixed(4));
  }, { passive: true });

  function split(el) {
    if (el._w) return el._w; var out = [];
    (function walk(n) {
      [].slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 1) return walk(c); if (c.nodeType !== 3) return;
        var f = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(function (t) { if (!t.trim()) { if (t) f.append(' '); return; } var s = document.createElement('span'); s.className = 'w'; s.textContent = t; f.append(s); out.push(s); });
        c.replaceWith(f);
      });
    })(el);
    return el._w = out;
  }

  function deals() {
    var c = all('.deal'); if (!c.length || !ctx) return; $('#deal-list').classList.remove('is-in');
    ctx.add(function () { gsap.from(c, { y: 110, rotation: function (i) { return i % 2 ? 9 : -9; }, opacity: 0, duration: 1.1, ease: 'back.out(1.3)', stagger: .13, clearProps: 'all', onComplete: function () { $('#deal-list').classList.add('is-in'); }, scrollTrigger: { trigger: '.strip--deals', start: 'top 82%', once: true } }); });
  }

  function build() {
    var D = desk.matches, up = 'power3.out';
    /* פתיחה */
    gsap.timeline({ defaults: { ease: up } })
      .from(split($('.hero__title')), { yPercent: 80, rotation: 4, opacity: 0, duration: .95, stagger: .055 })
      .from('.hero__text > *:not(h1)', { y: 28, opacity: 0, duration: .8, stagger: .09 }, '-=.75')
      .from('.hero__media', D ? { xPercent: -24, opacity: 0, duration: 1.4 } : { y: 60, opacity: 0, duration: 1.1 }, .15)
      .from('.float', { scale: 0, opacity: 0, duration: .9, ease: 'back.out(1.8)', stagger: .15 }, 1)
      .fromTo('.hero .play', { scale: 0 }, { scale: 1, duration: .8, ease: 'back.out(2.2)' }, 1.1);
    var hs = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 };
    gsap.fromTo('.hero__video img', { scale: 1.1 }, { scale: 1, ease: 'none', scrollTrigger: hs });
    all('[data-depth]').forEach(function (e) { gsap.to(e, { y: +e.dataset.depth * (D ? 1 : .5), ease: 'none', scrollTrigger: hs }); });
    if (D) gsap.to('.hero__title', { y: -46, ease: 'none', scrollTrigger: hs });

    /* מילים עולות, בלוקים נכנסים, רשימות בזו אחר זו */
    all('[data-words]:not(.hero__title)').forEach(function (e) { gsap.from(split(e), { yPercent: 75, rotation: 3, opacity: 0, duration: .85, ease: up, stagger: .055, scrollTrigger: { trigger: e, start: 'top 86%', once: true } }); });
    all('.head .eyebrow, .about__text .eyebrow').forEach(function (e) { gsap.from(e, { x: 40, opacity: 0, duration: .8, ease: up, scrollTrigger: { trigger: e, start: 'top 90%', once: true } }); });
    all('[data-reveal]').forEach(function (e) { gsap.from(e, { y: 44, opacity: 0, duration: 1, ease: up, scrollTrigger: { trigger: e, start: 'top 88%', once: true } }); });
    all('[data-stagger], .fit__no ul, .fit__yes ul').forEach(function (e) { gsap.from(e.children, { x: 36, opacity: 0, duration: .75, ease: up, stagger: .08, scrollTrigger: { trigger: e, start: 'top 84%', once: true } }); });
    gsap.from('.faq', { y: 30, opacity: 0, duration: .7, ease: up, stagger: .07, scrollTrigger: { trigger: '.faq', start: 'top 88%', once: true } });
    all('[data-fill]').forEach(function (e) { gsap.fromTo(split(e), { opacity: .16 }, { opacity: 1, ease: 'none', stagger: .5, scrollTrigger: { trigger: e, start: 'top 84%', end: e.matches('.statement__text') ? 'center 46%' : 'top 46%', scrub: .4 } }); });

    /* קיר התמונות: שתי שורות שזזות בכיוונים הפוכים, ומאיצות עם הגלילה */
    var rows = all('.wall__row').map(function (r) {
      var kids = [].slice.call(r.children); for (var i = 0; i < 2; i++) kids.forEach(function (k) { var c = k.cloneNode(); c.dataset.copy = ''; r.append(c); });
      return { el: r, dir: +r.dataset.wall, x: 0 };
    }), on = false, boost = 0;
    var wall = $('.wall__in'), slow = 1, want = 1, enter = function () { want = .15; }, leave = function () { want = 1; };
    if (mouse) { wall.addEventListener('mouseenter', enter); wall.addEventListener('mouseleave', leave); }
    ScrollTrigger.create({ trigger: '.wall', start: 'top bottom', end: 'bottom top', onToggle: function (s) { on = s.isActive; }, onUpdate: function (s) { boost = Math.min(420, Math.abs(s.getVelocity()) * .16); } });
    function tick(t, dt) {
      if (!on) return; dt = Math.min(dt, 64) / 1000; slow += (want - slow) * Math.min(1, dt * 5); boost *= Math.pow(.08, dt);
      rows.forEach(function (r) { var w = (r.el.scrollWidth + 18) / 3; r.x = (r.x + (34 * slow + boost) * dt) % w; r.el.style.transform = 'translate3d(' + (r.dir > 0 ? -r.x : r.x - w).toFixed(1) + 'px,0,0)'; });
    }
    gsap.ticker.add(tick);

    /* הפאנל הראשון נסוג, והשלבים נערמים */
    gsap.to('.panel--a .wrap', { scale: .92, opacity: .4, ease: 'none', scrollTrigger: { trigger: '.panel--b', start: 'top 75%', end: 'top 5%', scrub: true } });
    var st = all('.step'); st.forEach(function (s, i) {
      if (i < st.length - 1) gsap.to(s, { scale: .91 + i * .015, ease: 'none', scrollTrigger: { trigger: st[i + 1], start: 'top 92%', end: 'top 24%', scrub: true } });
      gsap.from($('.step__n', s), { xPercent: 60, opacity: 0, duration: .9, ease: 'back.out(1.6)', scrollTrigger: { trigger: s, start: 'top 80%', once: true } });
    });

    /* המטוס טס לאורך השובל */
    var path = $('.statement__trail path'), plane = $('.statement__plane'), sec = $('.statement'), len = path.getTotalLength(), pr = { t: 0 };
    function fly() {
      var b = $('.statement__trail').getBoundingClientRect(), s = sec.getBoundingClientRect(), kx = b.width / 1440, ky = b.height / 500;
      var p = path.getPointAtLength(len * pr.t), q = path.getPointAtLength(Math.min(len, len * pr.t + 6)), p0 = path.getPointAtLength(Math.max(0, len * pr.t - 6)), w = plane.getBoundingClientRect && plane.clientWidth || 100;
      var ang = Math.atan2((q.y - p0.y) * ky, (q.x - p0.x) * kx) * 180 / Math.PI + 90;
      plane.style.transform = 'translate(' + (p.x * kx - w / 2) + 'px,' + (b.top - s.top + p.y * ky - w / 2) + 'px) rotate(' + ang + 'deg)';
    }
    gsap.to(pr, { t: 1, ease: 'none', onUpdate: fly, scrollTrigger: { trigger: sec, start: 'top 85%', end: 'bottom 15%', scrub: .8, onRefresh: fly } }); fly();
    gsap.fromTo('.statement__sky', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.quote__bg', { yPercent: -8, scale: 1.08 }, { yPercent: 8, scale: 1, ease: 'none', scrollTrigger: { trigger: '.quote', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.quote__in', { scale: .86, ease: 'none', scrollTrigger: { trigger: '.quote', start: 'top bottom', end: 'top 25%', scrub: .5 } });

    /* תמונות נפתחות, והתג קופץ */
    all('[data-photo]').forEach(function (e, i) { var t = { trigger: e, start: 'top 84%', once: true }; gsap.from(e, { clipPath: 'inset(100% 0% 0% 0% round 38px)', y: 60, duration: 1.25, delay: i * .2, ease: 'power4.out', scrollTrigger: t, clearProps: 'clipPath' }); gsap.from($('img', e), { scale: 1.3, duration: 1.7, delay: i * .2, ease: up, scrollTrigger: t }); });
    gsap.from('.gift__badge', { scale: 0, rotation: -80, duration: 1, ease: 'back.out(1.8)', scrollTrigger: { trigger: '.gift__frame', start: 'top 72%', once: true } });
    all('.strip--notes, .strip--reels').forEach(function (s) { gsap.from(s.children, { x: -120, y: 40, opacity: 0, duration: 1, ease: up, stagger: .09, clearProps: 'all', scrollTrigger: { trigger: s, start: 'top 86%', once: true } }); });
    gsap.from('.card-form', { y: 90, rotation: -2.5, opacity: 0, duration: 1.1, ease: up, scrollTrigger: { trigger: '.card-form', start: 'top 88%', once: true } });

    /* כרטיסי הדילים נוטים אחרי העכבר */
    var list = $('#deal-list');
    function tilt(e) { var c = e.target.closest('.deal'); if (!c) return; var r = c.getBoundingClientRect(); c.style.transform = 'perspective(900px) rotateY(' + ((e.clientX - r.left) / r.width - .5) * 11 + 'deg) rotateX(' + (.5 - (e.clientY - r.top) / r.height) * 9 + 'deg) translateY(-8px)'; }
    function flat(e) { var c = e.target.closest('.deal'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; }
    if (mouse) { list.addEventListener('mousemove', tilt); list.addEventListener('mouseout', flat); }

    return function () {
      gsap.ticker.remove(tick); wall.removeEventListener('mouseenter', enter); wall.removeEventListener('mouseleave', leave); all('[data-copy]').forEach(function (n) { n.remove(); }); rows.forEach(function (r) { r.el.style.transform = ''; });
      list.removeEventListener('mousemove', tilt); list.removeEventListener('mouseout', flat); all('.deal').forEach(function (c) { c.style.transform = ''; }); plane.style.transform = '';
    };
  }

  function start() {
    if (ctx) return;
    gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
    lenis = window.MT_lenis = new Lenis({ lerp: .085, wheelMultiplier: 1.05, anchors: false });
    lenis.on('scroll', ScrollTrigger.update); raf = function (t) { lenis.raf(t * 1000); }; gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
    ctx = gsap.context(build); root.classList.remove('pre'); deals(); videos();
  }
  function stop() {
    root.classList.remove('pre'); if (!ctx) return;
    ctx.revert(); ctx = null; gsap.ticker.remove(raf); lenis.destroy(); lenis = window.MT_lenis = null; videos();
  }
  function sync() { window.gsap && window.ScrollTrigger && window.Lenis && !window.MT_calm() ? start() : stop(); }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'), t = a && $(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); hdr.classList.add('is-hidden');
    if (lenis) lenis.scrollTo(t.id === 'top' ? 0 : t, { duration: 1.5 }); else t.id === 'top' ? scrollTo(0, 0) : t.scrollIntoView();
    if (t.id === 'main') t.focus({ preventScroll: true });
    history.replaceState(null, '', a.getAttribute('href'));
  });
  addEventListener('mt:motion', sync); mm.addEventListener('change', sync);
  desk.addEventListener('change', function () { if (ctx) { stop(); start(); } });
  addEventListener('mt:deals', function () { deals(); if (ctx) ScrollTrigger.refresh(); });
  addEventListener('load', function () { if (ctx) ScrollTrigger.refresh(); });
  (document.fonts && document.fonts.ready || Promise.resolve()).then(sync, sync);
})();

/* תפריט נגישות. נטען ב-head כדי שההעדפות יחולו לפני הציור הראשון. */
(function () {
  var root = document.documentElement, KEY = 'mt_a11y', st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  var TOGGLES = { contrast: 'ניגודיות גבוהה', gray: 'גווני אפור', links: 'הדגשת קישורים', font: 'גופן קריא', space: 'ריווח טקסט', cursor: 'סמן גדול', motion: 'עצירת תנועה' };
  function apply() {
    [1, 2, 3].forEach(function (n) { root.classList.toggle('t' + n, st.text === n); });
    Object.keys(TOGGLES).forEach(function (k) { root.classList.toggle('a-' + k, !!st[k]); });
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }
  apply();
  window.MT_calm = function () { return !!st.motion || matchMedia('(prefers-reduced-motion: reduce)').matches; };

  /* הכותרת הראשית מחכה רגע לאנימציה, ותמיד מופיעה גם אם משהו נכשל */
  if (!window.MT_calm()) { root.classList.add('pre'); setTimeout(function () { root.classList.remove('pre'); }, 2500); }

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.createElement('button');
    btn.id = 'a11y-btn'; btn.type = 'button'; btn.title = 'נגישות';
    btn.setAttribute('aria-label', 'פתיחת תפריט נגישות'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'a11y-panel');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.200" r="2.100" fill="currentColor"/><path d="M4.500 8.500L12 10l7.500-1.500M12 10v5m0 0l-3.500 6M12 15l3.500 6" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var p = document.createElement('div');
    p.id = 'a11y-panel'; p.hidden = true; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'אפשרויות נגישות');
    var base = /\/admin\//.test(location.pathname) ? '../' : '';
    p.innerHTML = '<div class="top"><h2>אפשרויות נגישות</h2><button type="button" class="x" aria-label="סגירת תפריט נגישות">×</button></div><div class="grid">' +
      '<button type="button" data-t="1">הגדלת טקסט</button><button type="button" data-t="-1">הקטנת טקסט</button>' +
      Object.keys(TOGGLES).map(function (k) { return '<button type="button" data-k="' + k + '">' + TOGGLES[k] + '</button>'; }).join('') +
      '<button type="button" data-read>הקראת הדף</button></div><button type="button" class="reset">איפוס הגדרות</button><p role="status"></p><p><a href="' + base + 'accessibility.html">הצהרת נגישות</a>. ההגדרות נשמרות במכשיר שלכם.</p>';
    document.body.append(btn, p);
    var status = p.querySelector('[role=status]'), readBtn = p.querySelector('[data-read]');
    function paint() {
      p.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!st[b.dataset.k])); });
      readBtn.setAttribute('aria-pressed', String(reading)); readBtn.textContent = reading ? 'עצירת ההקראה' : 'הקראת הדף';
    }
    function toggle(open) { p.hidden = !open; btn.setAttribute('aria-expanded', String(open)); (open ? p.querySelector('.x') : btn).focus(); }
    btn.onclick = function () { toggle(p.hidden); };
    p.querySelector('.x').onclick = function () { toggle(false); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !p.hidden) toggle(false); });

    /* הקראה בקול: מתחילה מהמקום שבו נמצאים בדף */
    var reading = false, run = 0, cur;
    function stop() { reading = false; run++; if (window.speechSynthesis) speechSynthesis.cancel(); if (cur) cur.classList.remove('reading'); paint(); }
    function start() {
      var S = window.speechSynthesis;
      var voice = S && S.getVoices().find(function (v) { return /^(he|iw)/i.test(v.lang); });
      if (!voice) { status.textContent = 'לא נמצא במכשיר קול בעברית להקראה. אפשר להפעיל קורא מסך כמו VoiceOver, TalkBack או NVDA.'; return; }
      var list = [].filter.call(document.querySelectorAll('main h1,main h2,main h3,main p,main li,main blockquote,main figcaption,main summary'), function (el) {
        return el.offsetParent && el.getBoundingClientRect().bottom > 80 && el.innerText.trim() && !(el.tagName === 'LI' && el.querySelector('h3,p'));
      });
      reading = true; var me = ++run, i = 0; paint();
      (function next() {
        if (me !== run) return;
        if (cur) cur.classList.remove('reading');
        cur = list[i++]; if (!cur) return stop();
        cur.classList.add('reading'); cur.scrollIntoView({ block: 'center', behavior: window.MT_calm() ? 'auto' : 'smooth' });
        var u = new SpeechSynthesisUtterance(cur.innerText); u.voice = voice; u.lang = 'he-IL'; u.onend = next;
        u.onerror = function () { if (me === run) stop(); }; S.speak(u);
      })();
    }
    if (window.speechSynthesis) speechSynthesis.getVoices();
    addEventListener('pagehide', stop);

    p.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; status.textContent = '';
      if (b.dataset.t) { st.text = Math.max(0, Math.min(3, (st.text || 0) + Number(b.dataset.t))); status.textContent = 'גודל טקסט: ' + [100, 115, 130, 150][st.text] + '%'; }
      else if (b.dataset.k) st[b.dataset.k] = !st[b.dataset.k];
      else if ('read' in b.dataset) { reading ? stop() : start(); return; }
      else if (b.classList.contains('reset')) { st = {}; stop(); status.textContent = 'ההגדרות אופסו'; }
      else return;
      apply(); paint(); dispatchEvent(new Event('resize')); dispatchEvent(new Event('mt:motion'));
    };
    paint();
  });
})();

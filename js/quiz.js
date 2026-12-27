/* השאלון שלפני וואטסאפ. בלי דיל: תכנון חופשה מלא. עם דיל: גרסה קצרה, כי היעד כבר ידוע. */
window.MT_quiz = function (root, deal) {
  var esc = MT.esc, uid = 'q' + Math.random().toString(36).slice(2, 7), step = 0;
  var a = { dest: [], when: '', from: '', to: '', adults: 2, kids: 0, ages: '', needs: [], budget: '', fits: '', name: '', phone: '', contact: '', notes: '' };
  var MON = []; (function () { var t = MT.today().split('-').map(Number); for (var i = 0; i < 12; i++) MON.push(new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' }).format(new Date(t[0], t[1] - 1 + i, 15))); })();

  function chips(name, opts, multi) {
    return '<div class="chips">' + opts.map(function (o) {
      var on = multi ? a[name].includes(o) : a[name] === o;
      return '<label><input type="' + (multi ? 'checkbox' : 'radio') + '" name="' + uid + name + '" data-n="' + name + '" value="' + esc(o) + '"' + (on ? ' checked' : '') + '><span>' + esc(o) + '</span></label>';
    }).join('') + '</div>';
  }
  function field(name, label, attrs) { return '<label class="f"><span>' + label + '</span><input data-n="' + name + '" value="' + esc(a[name]) + '" ' + (/dir=/.test(attrs) ? '' : 'dir="auto" ') + (attrs || '') + '></label>'; }
  function set(q, body) { return '<fieldset><legend tabindex="-1">' + q + '</legend>' + body + '</fieldset>'; }
  function counter(name, label) { return '<div class="count" role="group" aria-label="' + label + '"><span>' + label + '</span><div><button type="button" data-c="' + name + '" data-by="1" aria-label="הוספה: ' + label + '">+</button><output aria-live="polite">' + a[name] + '</output><button type="button" data-c="' + name + '" data-by="-1" aria-label="הפחתה: ' + label + '">−</button></div></div>'; }

  var S = {
    dest: { html: function () { return set('לאן חולמים לטוס?', chips('dest', ['תאילנד', 'יוון', 'טורקיה', 'דובאי', 'אירופה', 'עוד לא החלטנו'], true) + field('destOther', 'יעד אחר? (לא חובה)', 'maxlength="80"')); }, ok: function () { return a.dest.length || a.destOther ? '' : 'בחרו יעד אחד לפחות, או "עוד לא החלטנו"'; } },
    when: { html: function () { return set('מתי נוח לכם לטוס?', '<label class="f"><span>חודש</span><select data-n="when"><option value="">בחירה</option>' + ['גמישים לגמרי'].concat(MON).map(function (m) { return '<option' + (a.when === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' + field('days', 'לכמה זמן, ויש תאריכים מדויקים? (לא חובה)', 'maxlength="100" placeholder="למשל: שבוע, 10 עד 17 בחודש"')); }, ok: function () { return a.when ? '' : 'בחרו חודש, או "גמישים לגמרי"'; } },
    who: { html: function () { return set('מי טס?', counter('adults', 'מבוגרים') + counter('kids', 'ילדים ותינוקות') + '<div data-ages style="margin-top:1rem"' + (a.kids ? '' : ' hidden') + '>' + field('ages', 'גילי הילדים בזמן הטיסה', 'maxlength="60" placeholder="למשל: 4, 7, 11"') + '</div>'); }, ok: function () { return a.kids && !a.ages ? 'כתבו את גילי הילדים, זה משפיע על המחיר ועל החדרים' : ''; } },
    needs: { html: function () { return set('מה צריך לסגור?', chips('needs', ['טיסות', 'מלון', 'אטרקציות', 'העברות', 'הכול כלול'], true)) + set('תקציב לאדם, בערך', chips('budget', ['עד ₪3,000', '₪3,000 עד ₪6,000', '₪6,000 עד ₪10,000', 'מעל ₪10,000', 'עוד לא יודעים'])); }, ok: function () { return !a.needs.length ? 'סמנו מה צריך לסגור' : !a.budget ? 'סמנו תקציב, או "עוד לא יודעים"' : ''; } },
    fits: { html: function () { return set('התאריכים מתאימים לכם?', chips('fits', ['כן, מתאימים', 'צריכים תאריך אחר', 'עוד בודקים'])); }, ok: function () { return a.fits ? '' : 'בחרו אחת מהאפשרויות'; } },
    me: { html: function () { return set('ואיך חוזרים אליכם?', field('name', 'שם מלא', 'autocomplete="name" maxlength="60" required') + field('phone', 'טלפון', 'type="tel" inputmode="tel" autocomplete="tel" dir="ltr" style="text-align:right" maxlength="20" required') + '<p class="q" style="font-size:1.05rem;margin-bottom:.5rem" id="' + uid + 'c">מה נוח יותר?</p>' + chips('contact', ['וואטסאפ', 'שיחת טלפון']) + '<label class="f"><span>עוד משהו שכדאי שאדע? (לא חובה)</span><textarea dir="auto" data-n="notes" maxlength="400">' + esc(a.notes) + '</textarea></label>'); }, ok: function () { return a.name.trim().length < 2 ? 'כתבו את השם שלכם' : !/^(0\d{8,9}|\+?[1-9]\d{9,14})$/.test(a.phone.replace(/[\s\-().]/g, '')) ? 'מספר הטלפון לא נראה תקין. בדקו אותו שוב' : ''; } }
  };
  var steps = deal ? (deal.start_date ? ['who', 'fits', 'me'] : ['who', 'when', 'me']) : ['dest', 'when', 'who', 'needs', 'me'];

  function message() {
    var L = [];
    function add(k, v) { if (v) L.push('*' + k + ':* ' + String(v).trim()); }
    if (deal) {
      L.push('היי מיטל, הגעתי מהאתר ואני רוצה לסגור את הדיל:', '*' + deal.title + '*');
      if (MT.dates(deal)) L.push(MT.dates(deal));
      if (deal.price != null) L.push(MT.price(deal) + (deal.price_note ? ' ' + deal.price_note : ''));
    } else L.push('היי מיטל, הגעתי מהאתר ואשמח לתכנן חופשה.');
    L.push('');
    add('שם', a.name); add('טלפון', a.phone);
    add('יעד', a.dest.concat(a.destOther || []).join(', '));
    add('מתי', [a.when, a.days].filter(Boolean).join(', ')); add('התאריכים', a.fits);
    add('נוסעים', (a.adults === 1 ? 'מבוגר אחד' : a.adults + ' מבוגרים') + (a.kids ? ', ' + (a.kids === 1 ? 'ילד אחד' : a.kids + ' ילדים') + ' (גילים: ' + a.ages + ')' : ''));
    add('צריך', a.needs.join(', ')); add('תקציב לאדם', a.budget); add('נוח לי ב', a.contact); add('הערות', a.notes);
    return L.join('\n').replace('*נוח לי ב:* ', '*דרך נוחה לחזור אליי:* ');
  }
  function render(focus) {
    var last = step === steps.length - 1;
    root.innerHTML = '<form class="quiz" novalidate><div class="quiz__bar" aria-hidden="true">' + steps.map(function (_, i) { return '<i class="' + (i <= step ? 'on' : '') + '"></i>'; }).join('') + '</div><p class="quiz__count">שאלה ' + (step + 1) + ' מתוך ' + steps.length + '</p>' +
      S[steps[step]].html() + '<p class="quiz__err" role="alert"></p><div class="quiz__nav">' + (step ? '<button type="button" class="btn btn--ghost" data-back>חזרה</button>' : '') +
      (last ? '<button class="btn btn--wa"><svg aria-hidden="true"><use href="#i-wa"/></svg>ממשיכים לוואטסאפ</button>' : '<button class="btn">הבא<span class="btn__arrow" aria-hidden="true"><svg><use href="#i-arrow"/></svg></span></button>') + '</div>' +
      (last ? '<p class="quiz__fine">הפרטים לא נשמרים באתר. הם נכתבים בהודעת וואטסאפ, שנשלחת למיטל רק כשתלחצו שליחה. <a href="privacy.html" target="_blank">מדיניות פרטיות</a></p>' : '') + '</form>';
    if (focus) root.querySelector('legend').focus({ preventScroll: true });
  }
  function done(link) {
    root.innerHTML = '<div class="quiz"><p class="q" tabindex="-1">וואטסאפ נפתח עם כל הפרטים</p><p>נשאר רק ללחוץ שליחה, ואני אחזור אליכם.</p><div class="quiz__nav"><a class="btn btn--wa" target="_blank" rel="noopener">לא נפתח? לוחצים כאן</a><button type="button" class="btn btn--ghost" data-edit>תיקון פרטים</button></div></div>';
    root.querySelector('a').href = link; root.querySelector('.q').focus({ preventScroll: true });
  }
  root.oninput = function (e) {
    var t = e.target, n = t.dataset.n; if (!n) return;
    if (t.type === 'checkbox') a[n] = [].map.call(root.querySelectorAll('[data-n="' + n + '"]:checked'), function (x) { return x.value; });
    else a[n] = t.value;
    t.removeAttribute('aria-invalid'); root.querySelector('.quiz__err').textContent = '';
  };
  root.onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) {
      var k = b.dataset.c; a[k] = Math.max(k === 'adults' ? 1 : 0, Math.min(30, a[k] + Number(b.dataset.by)));
      b.parentNode.querySelector('output').textContent = a[k]; root.querySelector('[data-ages]').hidden = !a.kids; if (!a.kids) a.ages = '';
    } else if ('back' in b.dataset) { step--; render(true); }
    else if ('edit' in b.dataset) render(true);
  };
  root.onsubmit = function (e) {
    e.preventDefault();
    var err = S[steps[step]].ok(); root.querySelector('.quiz__err').textContent = err;
    if (err) { var bad = steps[step] === 'me' ? root.querySelector('[data-n="' + (a.name.trim().length < 2 ? 'name' : 'phone') + '"]') : steps[step] === 'who' ? root.querySelector('[data-n=ages]') : null; if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus(); } return; }
    if (step < steps.length - 1) { step++; render(true); return; }
    var link = MT.wa(message()); window.open(link, '_blank', 'noopener'); done(link);
  };
  render(false);
};

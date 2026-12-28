(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, esc = MT.esc;
  /* "להשאיר אותי מחוברת": הסיסמה עצמה לא נשמרת, רק אישור הכניסה.
     מסומן: נשמר במכשיר. לא מסומן: נמחק כשסוגרים את הלשונית. */
  var store = {
    getItem: function (k) { var v = sessionStorage.getItem(k); return v === null ? localStorage.getItem(k) : v; },
    setItem: function (k, v) { var keep = localStorage.getItem('mt_remember') !== '0'; (keep ? localStorage : sessionStorage).setItem(k, v); (keep ? sessionStorage : localStorage).removeItem(k); },
    removeItem: function (k) { sessionStorage.removeItem(k); localStorage.removeItem(k); }
  };
  var sb = MT.live ? supabase.createClient(MT.url, window.MT_CONFIG.supabaseKey, { auth: { storage: store } }) : null;
  var form = $('#deal-form'), editor = $('#editor'), ask = $('#ask'), deals = [], cur = null, pic = { url: '', blob: null };
  $('#demo').hidden = !MT.demo;

  function show(id) { ['login', 'newpass', 'panel'].forEach(function (s) { $('#' + s).hidden = s !== id; }); }
  function toast(t, bad) { var e = $('#toast'); e.textContent = t; e.classList.toggle('bad', !!bad); if (bad) scrollTo(0, 0); }
  function must(r) { if (r.error) throw r.error; return r.data; }
  function why(e) {
    var m = (e && e.message) || '';
    if (/fetch|network/i.test(m)) return 'אין חיבור לשרת. בדקי את האינטרנט ונסי שוב.';
    if (/jwt|expired|session/i.test(m)) return 'פג תוקף הכניסה. צאי והיכנסי שוב.';
    if (/row-level|policy|permission/i.test(m)) return 'למשתמש הזה אין הרשאת ניהול.';
    return 'משהו השתבש. נסי שוב בעוד רגע.';
  }

  /* ---- שמירת נתונים ---- */
  var db = MT.demo ? {
    all: async function () { return MT.demoAll(); },
    save: async function (d) { var l = MT.demoAll(), i = l.findIndex(function (x) { return x.id === d.id; }); if (i < 0) l.push(Object.assign({ id: 'demo-' + Date.now() }, d)); else l[i] = Object.assign({}, l[i], d); MT.demoSave(l); },
    del: async function (d) { MT.demoSave(MT.demoAll().filter(function (x) { return x.id !== d.id; })); },
    upload: function (b) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(b); }); },
    drop: async function () {}
  } : {
    all: async function () { return must(await sb.from('deals').select('*')); },
    save: async function (d) {
      var v = Object.assign({}, d); delete v.id;
      var r = must(await (d.id ? sb.from('deals').update(v).eq('id', d.id) : sb.from('deals').insert(v)).select('id'));
      if (!r.length) throw new Error('permission');
    },
    del: async function (d) { if (!must(await sb.from('deals').delete().eq('id', d.id).select('id')).length) throw new Error('permission'); },
    upload: async function (b) { var n = crypto.randomUUID() + (b.type === 'image/webp' ? '.webp' : '.jpg'); must(await sb.storage.from('deals').upload(n, b, { contentType: b.type, cacheControl: '31536000' })); return sb.storage.from('deals').getPublicUrl(n).data.publicUrl; },
    drop: async function (u) { var p = String(u || '').split('/storage/v1/object/public/deals/')[1]; if (p) await sb.storage.from('deals').remove([p]); }
  };

  /* ---- כניסה ---- */
  async function enter() {
    if (sb) {
      var ok = await sb.rpc('is_admin');
      if (ok.error && !/permission/i.test(ok.error.message || '') && ok.status !== 401) { show('panel'); toast(why(ok.error), true); return; }
      if (ok.error || ok.data !== true) { await sb.auth.signOut({ scope: 'local' }); show('login'); $('#login .quiz__err').textContent = ok.error ? why(ok.error) : 'למשתמש הזה אין הרשאת ניהול.'; return; }
    }
    show('panel'); aiLoad(); await load();
  }
  $('#login-form').onsubmit = async function (e) {
    e.preventDefault(); var f = e.target, err = $('.quiz__err', f), b = $('.btn', f); err.textContent = '';
    if (MT.demo) { sessionStorage.setItem('mt_demo_in', '1'); return enter(); }
    if (!sb) { err.textContent = 'האתר עדיין לא חובר למסד הנתונים (ראו SETUP.md).'; return; }
    b.disabled = true; localStorage.setItem('mt_remember', f.remember.checked ? '1' : '0');
    try {
      var r = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
      if (r.error) err.textContent = r.error.status === 400 ? 'האימייל או הסיסמה לא נכונים.' : r.error.status === 429 ? 'יותר מדי ניסיונות. נסי שוב בעוד כמה דקות.' : why(r.error);
      else { f.reset(); await enter(); }
    } finally { b.disabled = false; }
  };
  $('#forgot').onclick = async function () {
    var f = $('#login-form'), err = $('.quiz__err', f);
    if (!f.email.reportValidity()) return;
    if (!sb) { err.textContent = 'איפוס סיסמה פועל רק באתר המחובר.'; return; }
    var r = await sb.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: location.origin + location.pathname });
    err.textContent = r.error ? why(r.error) : 'אם הכתובת רשומה, נשלח אליה קישור לבחירת סיסמה חדשה.';
  };
  $('#newpass-form').onsubmit = async function (e) {
    e.preventDefault(); var r = await sb.auth.updateUser({ password: e.target.password.value });
    if (r.error) $('.quiz__err', e.target).textContent = 'הסיסמה לא נשמרה. בחרי סיסמה אחרת, ארוכה יותר.'; else { history.replaceState(null, '', location.pathname); enter(); }
  };
  $('#logout').onclick = async function () { sessionStorage.removeItem('mt_demo_in'); if (sb) await sb.auth.signOut({ scope: 'local' }); deals = []; $('#rows').innerHTML = ''; show('login'); };

  /* ---- שינוי סיסמה ---- */
  var pass = $('#pass'), pf = $('#pass-form');
  $('#chpass').onclick = async function () {
    pf.reset(); $('.quiz__err', pf).textContent = '';
    if (sb) { var s = await sb.auth.getSession(); pf.email.value = s.data.session ? s.data.session.user.email : ''; }
    pass.showModal();
  };
  $('#pass-no').onclick = function () { pass.close(); };
  pass.addEventListener('close', function () { pf.reset(); });
  pf.onsubmit = async function (e) {
    e.preventDefault(); var err = $('.quiz__err', pf), b = $('#pass-save'), now = pf.old.value, next = pf.password.value;
    err.textContent = next !== pf.again.value ? 'שתי הסיסמאות החדשות לא זהות.' : next === now ? 'הסיסמה החדשה זהה לנוכחית. בחרי סיסמה אחרת.' : !sb ? 'שינוי סיסמה פועל רק באתר המחובר.' : '';
    if (err.textContent) return;
    b.disabled = true;
    try {
      var r = await sb.auth.signInWithPassword({ email: pf.email.value, password: now });
      if (r.error) { err.textContent = r.error.status === 400 ? 'הסיסמה הנוכחית לא נכונה.' : r.error.status === 429 ? 'יותר מדי ניסיונות. נסי שוב בעוד כמה דקות.' : why(r.error); return; }
      r = await sb.auth.updateUser({ password: next });
      if (r.error) { err.textContent = r.error.code === 'weak_password' ? 'הסיסמה חלשה מדי. בחרי סיסמה ארוכה יותר.' : r.error.code === 'same_password' ? 'הסיסמה החדשה זהה לנוכחית. בחרי סיסמה אחרת.' : why(r.error); return; }
      var o = await sb.auth.signOut({ scope: 'others' }).catch(function (x) { return { error: x }; });
      pass.close(); toast(o && o.error ? 'הסיסמה שונתה. לא הצלחנו לנתק מכשירים אחרים.' : 'הסיסמה שונתה'); scrollTo(0, 0);
    } catch (x) { err.textContent = why(x); } finally { b.disabled = false; }
  };

  /* ---- רשימה ---- */
  async function load() {
    try { deals = (await db.all()).sort(function (a, b) { return a.sort_order - b.sort_order || String(b.created_at).localeCompare(String(a.created_at)); }); draw(); }
    catch (e) { toast(why(e), true); }
  }
  function draw() {
    $('#rows').innerHTML = deals.length ? deals.map(function (d, i) {
      var u = MT.img(d.image_url, '../'), v = MT.visible(d), st = v ? 'מוצג באתר' : d.is_active ? 'הסתיים, לא מוצג' : 'מוסתר';
      return '<li class="row' + (v ? '' : ' off') + '">' + (u ? '<img src="' + esc(u) + '" alt="">' : '<div class="ph"></div>') + '<div><h2>' + esc(d.title) + '</h2><p>' + [MT.dates(d), MT.price(d)].filter(Boolean).map(function (x) { return '<bdi>' + x + '</bdi>'; }).join(' | ') + '</p><p class="st' + (v ? '' : ' no') + '">' + st + '</p></div>' +
        '<div class="acts" data-i="' + i + '"><button data-a="edit">עריכה</button><button data-a="toggle">' + (d.is_active ? 'הסתרה' : 'הצגה') + '</button><button data-a="up" aria-label="הזזה למעלה"' + (i ? '' : ' disabled') + '>↑</button><button data-a="down" aria-label="הזזה למטה"' + (i < deals.length - 1 ? '' : ' disabled') + '>↓</button><button data-a="del" class="del">מחיקה</button></div></li>';
    }).join('') : '<li class="row"><p style="grid-column:1/-1">אין עדיין דילים. לחצי על "דיל חדש" כדי להוסיף את הראשון.</p></li>';
  }
  $('#rows').onclick = async function (e) {
    var b = e.target.closest('button'); if (!b) return; var i = +b.parentNode.dataset.i, d = deals[i], a = b.dataset.a;
    if (a === 'edit') return edit(d);
    if (a === 'del') { cur = d; $('#ask-p').textContent = '"' + d.title + '" יימחק לצמיתות ואי אפשר לשחזר אותו. כדי להוריד אותו רק זמנית, אפשר ללחוץ "הסתרה".'; return ask.showModal(); }
    b.disabled = true;
    try {
      if (a === 'toggle') { await db.save({ id: d.id, is_active: !d.is_active }); toast(d.is_active ? 'הדיל הוסתר מהאתר' : 'הדיל מוצג באתר'); }
      else {
        var j = a === 'up' ? i - 1 : i + 1, l = deals.slice(); l[i] = l[j]; l[j] = d;
        for (var k = 0; k < l.length; k++) if (l[k].sort_order !== k + 1) await db.save({ id: l[k].id, sort_order: k + 1 });
        toast('הסדר עודכן');
      }
    } catch (x) { toast(why(x), true); }
    await load();
  };
  $('#ask-no').onclick = function () { ask.close(); };
  $('#ask-yes').onclick = async function () {
    this.disabled = true;
    try { await db.del(cur); await db.drop(cur.image_url).catch(function () {}); toast('הדיל נמחק'); } catch (x) { toast(why(x), true); }
    this.disabled = false; ask.close(); load();
  };

  /* ---- עריכה ---- */
  function preview() { var u = pic.blob ? URL.createObjectURL(pic.blob) : MT.img(pic.url, '../'); $('#preview').style.backgroundImage = u ? 'url("' + u + '")' : ''; $('#noimg').hidden = !u; }
  function edit(d, draft, blob) {
    cur = d || null; d = d || draft; form.reset(); $('.quiz__err', form).textContent = '';
    $('#ed-title').textContent = cur ? 'עריכת דיל' : 'דיל חדש'; pic = { url: cur ? d.image_url : '', blob: blob || null }; preview();
    ['title', 'badge', 'start_date', 'end_date', 'price', 'price_note', 'description', 'expires_on'].forEach(function (k) { form.elements[k].value = d && d[k] != null ? d[k] : ''; });
    form.elements.currency.value = d ? d.currency : 'ILS'; form.elements.includes.value = d ? (d.includes || []).join('\n') : ''; form.elements.is_active.checked = cur ? d.is_active : true;
    editor.showModal(); editor.scrollTop = 0;
  }
  $('#cancel').onclick = function () { editor.close(); };
  $('#noimg').onclick = function () { pic = { url: '', blob: null }; $('#file').value = ''; preview(); };
  async function shrink(f, max) {
    var b = await createImageBitmap(f), s = Math.min(1, (max || 1400) / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    var mk = function (t) { return new Promise(function (ok) { c.toBlob(ok, t, .86); }); }, out = await mk('image/webp'); if (!out || out.type !== 'image/webp') out = await mk('image/jpeg');
    return out;
  }
  var BADPIC = 'לא הצלחתי לפתוח את התמונה. נסי קובץ JPG או PNG.';
  $('#file').onchange = async function () {
    var f = this.files[0], err = $('.quiz__err', form); if (!f) return; err.textContent = '';
    try { pic.blob = await shrink(f); preview(); } catch (e) { err.textContent = BADPIC; }
    this.value = '';
  };
  function top() { return deals.length ? Math.min.apply(null, deals.map(function (x) { return x.sort_order; })) - 1 : 1; }
  function saved(d) { toast('הדיל נשמר' + (MT.visible(d) ? ' ומוצג באתר' : ', אבל כרגע לא מוצג באתר')); return load(); }
  form.onsubmit = async function (e) {
    e.preventDefault(); var v = function (k) { return form.elements[k].value.trim(); }, err = $('.quiz__err', form);
    var p = v('price'), bad = v('title').length < 2 ? 'צריך לכתוב שם לדיל.' : v('end_date') && !v('start_date') ? 'חסר תאריך יציאה.' : v('end_date') && v('end_date') < v('start_date') ? 'תאריך החזרה מוקדם מתאריך היציאה.' : form.elements.price.validity.badInput || p && !(Number(p) >= 0 && Number(p) < 1e8) ? 'המחיר לא תקין.' : '';
    err.textContent = bad; if (bad) return;
    var b = $('#save'), old = cur && cur.image_url, up = ''; b.disabled = true; b.textContent = 'שומרים…';
    try {
      if (pic.blob) up = await db.upload(pic.blob);
      var d = { title: v('title'), badge: v('badge'), description: v('description'), includes: v('includes').split('\n').map(function (s) { return s.trim(); }).filter(Boolean), start_date: v('start_date') || null, end_date: v('end_date') || null, price: p === '' ? null : Number(p), currency: v('currency'), price_note: v('price_note'), image_url: up || pic.url || '', expires_on: v('expires_on') || null, is_active: form.elements.is_active.checked };
      if (cur) d.id = cur.id; else d.sort_order = top();
      await db.save(d);
      if (old && old !== d.image_url) await db.drop(old).catch(function () {});
      editor.close(); await saved(d);
    } catch (x) { if (up) await db.drop(up).catch(function () {}); err.textContent = why(x); }
    b.disabled = false; b.textContent = 'שמירה';
  };

  /* ---- דיל חכם: פלייר והערות נכנסים, דיל מוכן יוצא ---- */
  var smart = $('#smart'), sf = $('#smart-form'), sm = {}, SAY = {
    auth: 'פג תוקף הכניסה. צאי והיכנסי שוב.', setup: 'המילוי החכם עדיין לא מחובר. צריך להוסיף מפתח API בהגדרות ותקציב, ובינתיים אפשר למלא ידנית.', credit: 'נגמר הכסף בחשבון OpenAI. אפשר לטעון אותו עכשיו, או למלא ידנית.', limit: 'חשבון OpenAI הגיע למגבלת ההוצאה שהוגדרה בו. אפשר לשנות אותה בהגדרות החשבון שם.',
    scope: 'למפתח חסרות הרשאות. ב־OpenAI יוצרים מפתח חדש עם הרשאת All.', verify: 'OpenAI מבקשים לאמת את החשבון לפני שיוצרים תמונות. באתר שלהם: Settings, ואז Organization, ואז Verify.', blocked: 'OpenAI סירבו ליצור את התמונה הזאת. אפשר לנסות שוב או לבחור "תמונה שלי".',
    budget: 'הגעת לתקציב החודשי. אפשר להגדיל אותו בהגדרות, או למלא ידנית.', key: 'מפתח ה־API לא תקין. אפשר להחליף אותו בהגדרות ותקציב.',
    busy: 'יש עומס כרגע. נסי שוב בעוד דקה.', input: 'התמונה או ההערות גדולות מדי.', unreadable: 'לא מצאתי פרטים של דיל. נסי תמונה ברורה יותר או כתבי את הפרטים בהערות.'
  };
  function errIn(box, t) { $('.quiz__err', box).textContent = t || ''; $('.err-fund', box).hidden = !t || (t !== SAY.credit && t !== SAY.budget); }
  function smErr(t) { errIn(smart, t); }
  function smShow() {
    var u = sm.blob ? sm.url : '', d = sm.deal;
    $('#sm-pic').hidden = !u; if (u) $('#sm-pic').src = u; $('#sm-pick').textContent = u ? 'החלפת התמונה' : 'בחירת תמונה של הפלייר';
    sf.hidden = !!d; $('#sm-out').hidden = !d; $('#sm-title').textContent = d ? 'הדיל מוכן. נראה טוב?' : 'דיל חדש'; $('#sm-go').textContent = d ? 'פרסום באתר' : 'הכנת הדיל'; $('#sm-manual').textContent = d ? 'עריכה ידנית של הפרטים' : 'מילוי ידני';
    if (!d) return;
    $('#sm-check').hidden = !sm.check.length; $('#sm-check ul').innerHTML = sm.check.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    $('#sm-card').innerHTML = (u ? '<img src="' + esc(u) + '" alt="">' : '') + '<div>' + (d.badge ? '<span class="tag">' + esc(d.badge) + '</span>' : '') + '<h3>' + esc(d.title) + '</h3><p>' + esc(MT.dates(d) || 'בלי תאריך') + '</p><p class="price">' + (d.price == null ? 'מחיר אישי בוואטסאפ' : '<bdi>' + MT.price(d) + '</bdi>' + (d.price_note ? '<small>' + esc(d.price_note) + '</small>' : '')) + '</p>' +
      (d.includes.length ? '<ul class="ticks">' + d.includes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '<p class="dm__desc">' + esc(d.description) + '</p>' + (d.expires_on ? '<p class="check__note">יוצג באתר עד ' + esc(MT.dates({ start_date: d.expires_on })) + '</p>' : '') + '</div>';
  }
  function smBusy(t) { sm.busy = !!t; $('#sm-wait').textContent = t || ''; smart.classList.toggle('is-busy', !!t); smart.querySelectorAll('button:not(#sm-no),input,textarea').forEach(function (e) { e.disabled = !!t; }); }
  function smEnd() { if (sm.stop) sm.stop.abort(); if (sm.url) URL.revokeObjectURL(sm.url); smBusy(''); sm = {}; smart.close(); }
  $('#add').onclick = function () { sm = { check: [] }; sf.reset(); $('#sm-fix').value = ''; smErr(); smBusy(''); smShow(); smart.showModal(); smart.scrollTop = 0; };
  smart.addEventListener('cancel', function (e) { e.preventDefault(); if (!sm.busy && !sm.deal) smEnd(); });
  /* הדפדפן מרשה לסגור בכוח בלחיצה שנייה על Esc או חזרה. אם יש עבודה פתוחה, פותחים מיד מחדש */
  smart.addEventListener('close', function () { if (!smart.open && (sm.busy || sm.deal)) smart.showModal(); });
  $('#sm-no').onclick = smEnd;
  $('#sm-file').onchange = async function () {
    var f = this.files[0]; if (!f) return; smErr();
    try { var b = await shrink(f); if (sm.url) URL.revokeObjectURL(sm.url); sm.blob = b; sm.url = URL.createObjectURL(b); smShow(); } catch (e) { smErr(BADPIC); }
    this.value = '';
  };
  function b64(b) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result.split(',')[1]); }; r.onerror = no; r.readAsDataURL(b); }); }
  async function smAsk(notes) {
    smErr(); if (!sb) return smErr('המילוי החכם פועל רק באתר המחובר.');
    var me = sm, stop = sm.stop = new AbortController(), late = setTimeout(function () { stop.abort(); }, 140000);
    smBusy(me.deal ? 'מעדכנים את הדיל…' : 'קוראים את הפלייר וכותבים את הדיל. זה יכול לקחת עד דקה…');
    try {
      var r = await aiCall({ notes: notes, image: me.blob ? { type: me.blob.type, data: await b64(me.blob) } : null, draft: me.deal || null }, stop.signal), o = await r.json().catch(function () { return {}; });
      if (me !== sm) return;
      if (!r.ok || !o.deal) return smErr(SAY[o.error] || (r.status === 404 ? SAY.setup : 'לא הצלחתי להכין את הדיל. נסי שוב, או מלאי ידנית.'));
      me.deal = o.deal; me.check = o.check || []; $('#sm-fix').value = ''; smShow(); smart.scrollTop = 0; $('#sm-title').focus();
    } catch (e) { if (me === sm) smErr(e.name === 'AbortError' ? 'זה לקח יותר מדי זמן. נסי שוב.' : why(e)); }
    finally { clearTimeout(late); if (me === sm) smBusy(''); aiLoad(); }
  }
  $('#sm-redo').onclick = function () { var t = $('#sm-fix').value.trim(); if (!t) { smErr('כתבי מה לשנות.'); return $('#sm-fix').focus(); } smAsk(t); };
  $('#sm-go').onclick = async function () {
    if (!sm.deal) { var t = sf.notes.value.trim(); return sm.blob || t ? smAsk(t) : smErr('צריך לבחור תמונה או לכתוב פרטים.'); }
    if ($('#sm-fix').value.trim()) return smErr('כתבת שינוי שעוד לא נכנס. לחצי "עדכון לפי ההערה" או מחקי אותו.');
    var up = ''; smErr(); smBusy('מפרסמים…');
    try {
      if (sm.blob) up = await db.upload(sm.blob);
      var d = Object.assign({}, sm.deal, { image_url: up, is_active: true, sort_order: top() });
      await db.save(d); smEnd(); await saved(d);
    } catch (x) { if (up) await db.drop(up).catch(function () {}); smBusy(''); smErr(why(x)); }
  };
  $('#sm-manual').onclick = function () { var d = sm.deal, b = sm.blob; smEnd(); edit(null, d, b); };

  /* ---- פליירים: הטקסט והתמונה מ-OpenAI, והעיצוב מצויר ב-flyer.js ---- */
  var fd = $('#flyer'), ff = $('#fl-form'), fe = $('#fl-edit'), fl = {}, PHONE = '052-2606418';
  function flErr(t) { errIn(fd, t); }
  function flBusy(t) { fl.busy = !!t; $('#fl-wait').textContent = t || ''; fd.classList.toggle('is-busy', !!t); fd.querySelectorAll('button:not(#fl-no),input,textarea,select').forEach(function (e) { e.disabled = !!t; }); if (!t) $('#fl-undo').disabled = !fl.was; }
  function blank() { var c = document.createElement('canvas'), x, g; c.width = 1080; c.height = 1350; x = c.getContext('2d'); g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, '#e9a6b8'); g.addColorStop(.6, '#f3c9b5'); g.addColorStop(1, '#a33f62'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350); return c; }
  function flRead() {
    var v = function (k) { return fe.elements[k].value.trim(); }, p = v('price'), d = fl.deal, a = v('start_date') || null, b = v('end_date') || null, t = v('items').split('\n').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 5), was = fl.f.items.map(function (i) { return i.text; });
    if (t.join('\n') !== was.join('\n')) { fl.f.items = t.map(function (s, i) { var o = fl.f.items.find(function (x) { return x.text === s; }) || fl.f.items[i]; return { icon: o ? o.icon : 'check', text: s }; }); d.includes = t; }
    if (a !== d.start_date) d.expires_on = null;
    d.start_date = a; d.end_date = a && b && b >= a ? b : null; d.price = p !== '' && Number(p) >= 0 && Number(p) < 1e8 ? Number(p) : null; d.currency = v('currency'); d.price_note = v('price_note');
    fl.f.hook = v('hook'); fl.f.places = v('places'); fl.f.sub = v('sub'); fl.f.word = v('word');
    fl.look.logo = v('logo'); fl.look.logo_size = Number(v('logo_size')); fl.look.hook_size = Number(v('hook_size'));
  }
  function flData() {
    var d = fl.deal, f = fl.f, w = f.word.replace(/["״]/g, '');
    return { hook: f.hook || d.title, places: f.places, sub: f.sub, items: f.items, date: MT.dates(d), price: MT.price(d), price_note: d.price == null ? '' : d.price_note, cta: w ? 'שלחו לי ״' + w + '״ בוואטסאפ' : 'שלחו לי הודעה בוואטסאפ', phone: PHONE, fine: (d.price == null ? 'בכפוף לזמינות.' : 'המחיר נכון לרגע הפרסום ובכפוף לזמינות.') + (fl.mine ? '' : ' התמונה להמחשה.') };
  }
  function flPaint(cv, size) { return FLYER.draw(cv, { tpl: fl.tpl, size: size, img: fl.img || blank(), d: flData(), look: fl.look }); }
  async function flDraw() {
    if (!fl.f) return; var me = fl;
    ['tpl', 'size'].forEach(function (k) { $('#fl-' + k).querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === fl[k]); }); });
    if (me.drawing) { me.again = true; return; } me.drawing = true;
    try { var cv = $('#fl-cv'); await flPaint(cv, me.size); cv.setAttribute('aria-label', 'תצוגה של הפלייר: ' + flData().hook); } finally { me.drawing = false; }
    if (me.again) { me.again = false; if (me === fl) flDraw(); }
  }
  function flFill() {
    var d = fl.deal, f = fl.f; ['hook', 'places', 'sub', 'word'].forEach(function (k) { fe.elements[k].value = f[k]; });
    ['start_date', 'end_date', 'price', 'price_note', 'currency'].forEach(function (k) { fe.elements[k].value = d[k] == null ? '' : d[k]; });
    ['logo', 'logo_size', 'hook_size'].forEach(function (k) { fe.elements[k].value = fl.look[k]; }); fe.elements.items.value = f.items.map(function (i) { return i.text; }).join('\n'); $('#fl-caption').value = f.caption;
    $('#fl-check').hidden = !fl.check.length; $('#fl-check ul').innerHTML = fl.check.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
  }
  function flShow() {
    var on = !!fl.f; ff.hidden = on; $('#fl-out').hidden = !on; $('#fl-title').textContent = on ? 'הפלייר שלך' : 'פלייר חדש';
    $('#fl-go').textContent = on ? 'הורדת הפלייר' : fl.better ? 'יצירת הפלייר' : 'שדרוג הטקסט'; $('#fl-skip').hidden = on; $('#fl-skip').textContent = fl.better ? 'שדרוג נוסף של הטקסט' : 'יצירה בלי שדרוג'; $('#fl-back').hidden = !fl.better;
    $('#fl-tip').textContent = fl.better ? 'קראי ותקני מה שצריך, ואז לחצי על "יצירת הפלייר".' : 'כותבים בקצרה ולוחצים על "שדרוג הטקסט". הוא יהפוך לתיאור מלא בסגנון שלך, ואפשר לתקן אותו לפני שיוצרים את הפלייר.';
  }
  function flRefShow() {
    var u = fl.ref ? 'data:' + fl.ref.type + ';base64,' + fl.ref.data : '';
    fd.querySelectorAll('.fl-ref').forEach(function (i) { i.hidden = !u; if (u) i.src = u; else i.removeAttribute('src'); }); fd.querySelectorAll('.fl-noref').forEach(function (b) { b.hidden = !u; });
  }
  function flMiss(l) { $('#fl-miss').hidden = !l.length; $('#fl-miss ul').innerHTML = l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join(''); }
  function flOpen(notes) { fl = { tpl: 'bold', size: 'post', check: [], look: { logo: 'auto', logo_size: 1, hook_size: 1, accent: null, photo_y: null } }; ff.reset(); fe.reset(); ff.notes.value = notes || ''; $('#fl-fix').value = ''; $('#fl-note').textContent = ''; $('#fl-undo').disabled = true; flMiss([]); flRefShow(); flErr(); flBusy(''); flShow(); $('details', fd).open = false; fd.showModal(); fd.scrollTop = 0; }
  function flEnd() { if (fl.stop) fl.stop.abort(); flBusy(''); fl = {}; fd.close(); }
  async function flAsk(body) {
    var me = fl, stop = me.stop = new AbortController(), late = setTimeout(function () { stop.abort(); }, 148000);
    try { var r = await aiCall(body, stop.signal), o = await r.json().catch(function () { return {}; }); if (!r.ok) throw { say: o.error === 'setup' || r.status === 404 ? 'כדי ליצור פלייר צריך להוסיף מפתח OpenAI בהגדרות ותקציב.' : (o.error === 'unreadable' ? 'לא מצאתי פרטים של דיל. כתבי יעד, תאריכים ומחיר.' : SAY[o.error]) || 'משהו לא הצליח. נסי שוב.' }; return o; }
    catch (e) { throw e.say ? e : { say: e.name === 'AbortError' ? 'זה לקח יותר מדי זמן. נסי שוב.' : why(e) }; }
    finally { clearTimeout(late); aiLoad(); }
  }
  function flLoad(u) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no({ say: 'התמונה לא נטענה. נסי "תמונה אחרת".' }); }; i.src = u; }); }
  /* change ריק = תמונה חדשה. אחרת מבקשים שינוי בתמונה הקיימת */
  async function flPhoto(change) {
    var me = fl; if (!me.img) change = ''; flErr(); flBusy(change ? 'משנים את התמונה. זה יכול לקחת עד שתי דקות…' : me.ref ? 'משלבים אותך ביעד. זה יכול לקחת עד שתי דקות…' : 'יוצרים תמונה ליעד. זה יכול לקחת עד שתי דקות…');
    try {
      var o = await flAsk({ mode: 'image', prompt: change || me.f.prompt, ref: me.ref || null, base: change ? await flShot(me.img, 1600) : null }), i = await flLoad('data:image/jpeg;base64,' + o.image);
      if (me !== fl) return; me.img = i; me.mine = false; await flDraw(); return true;
    } catch (e) { if (me === fl) flErr(e.say || why(e)); } finally { if (me === fl) flBusy(''); }
  }
  /* תמונה או קנבס כ-JPEG קטן לשליחה */
  async function flShot(im, max) {
    var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    return { type: 'image/jpeg', data: await b64(await new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', .9); })) };
  }
  function flKeep() { fl.was = { deal: Object.assign({}, fl.deal), f: Object.assign({}, fl.f, { items: fl.f.items.slice(), caption: $('#fl-caption').value }), look: Object.assign({}, fl.look), tpl: fl.tpl, img: fl.img, mine: fl.mine, ref: fl.ref, check: fl.check }; $('#fl-undo').disabled = false; }
  $('#fl-undo').onclick = async function () { if (!fl.was) return; Object.assign(fl, fl.was); fl.was = null; this.disabled = true; $('#fl-note').textContent = 'השינוי בוטל.'; flErr(); flFill(); flRefShow(); await flDraw(); };
  $('#fl-redo').onclick = async function () {
    var t = $('#fl-fix').value.trim(), me = fl; flErr(); $('#fl-note').textContent = ''; if (!t) { flErr('כתבי מה לשנות.'); return $('#fl-fix').focus(); }
    fl.f.caption = $('#fl-caption').value; flBusy('מעדכנים את הפלייר…');
    try {
      var d = Object.assign({}, fl.deal, fl.f, { style: fl.tpl, look: fl.look, image_prompt: fl.f.prompt, with_meital: !!fl.ref }); delete d.prompt;
      var o = await flAsk({ mode: 'edit', notes: t, draft: d, has_ref: !!fl.ref, image: await flShot($('#fl-cv'), 900) }); if (me !== fl) return;
      flKeep(); fl.deal = o.deal; fl.f = o.flyer; fl.look = o.look; fl.tpl = o.tpl; fl.check = o.check || []; if (!o.me && fl.ref) { fl.ref = null; if (o.photo === 'keep') o.photo = 'new'; if (fl.tpl === 'me') fl.tpl = 'bold'; }
      $('#fl-fix').value = ''; flFill(); flRefShow(); await flDraw(); $('#fl-note').textContent = o.note || 'הפלייר עודכן.';
    } catch (e) { if (me === fl) { flErr(e.say || why(e)); flBusy(''); } return; }
    if (o.photo === 'new') await flPhoto(); else if (o.photo === 'edit') await flPhoto(o.photo_edit); else flBusy('');
    if (me === fl) $('.fl-view', fd).scrollIntoView({ block: 'nearest' });
  };
  async function flBetter() {
    var t = ff.notes.value.trim(), me = fl; flErr(); if (!sb) return flErr('הפליירים פועלים רק באתר המחובר.'); if (t.length < 4) return flErr('כתבי כמה מילים על הדיל.');
    flBusy('משדרגים את הטקסט…');
    try { var o = await flAsk({ mode: 'enhance', notes: t }); if (me !== fl) return; if (!fl.better) fl.raw = t; fl.better = true; ff.notes.value = o.text; flMiss(o.missing || []); flShow(); }
    catch (e) { if (me === fl) flErr(e.say || why(e)); } finally { if (me === fl) flBusy(''); }
    if (me === fl && fl.better) { var n = $('#fl-notes'); n.style.height = 'auto'; n.style.height = Math.min(n.scrollHeight + 4, 520) + 'px'; n.focus({ preventScroll: true }); }
  }
  $('#fl-back').onclick = function () { ff.notes.value = fl.raw; fl.better = false; flMiss([]); flShow(); };
  async function flRef(f, now) {
    if (!f) return; flErr(); var me = fl;
    try { var b = await shrink(f, 1400), r = { type: b.type, data: await b64(b) }; } catch (e) { return flErr(BADPIC); }
    if (me !== fl) return; if (now) flKeep(); fl.ref = r; fl.tpl = 'me'; flRefShow(); if (now) { await flDraw(); await flPhoto(); }
  }
  $('#fl-ref0').onchange = async function () { var f = this.files[0]; await flRef(f, false); this.value = ''; };
  $('#fl-ref1').onchange = async function () { var f = this.files[0]; await flRef(f, true); this.value = ''; };
  fd.querySelectorAll('.fl-noref').forEach(function (b) { b.onclick = async function () { if (fl.f) flKeep(); fl.ref = null; if (fl.tpl === 'me') fl.tpl = 'bold'; flRefShow(); if (fl.f) { await flDraw(); await flPhoto(); } }; });
  async function flMake() {
    var t = ff.notes.value.trim(), me = fl; flErr(); if (!sb) return flErr('הפליירים פועלים רק באתר המחובר.'); if (t.length < 4) return flErr('כתבי כמה מילים על הדיל.');
    flBusy('כותבים את הפלייר בסגנון שלך…');
    try { var o = await flAsk({ mode: 'flyer', notes: t }); if (me !== fl) return; fl.deal = o.deal; fl.f = o.flyer; fl.check = o.check || []; flFill(); flShow(); fd.scrollTop = 0; $('#fl-title').focus({ preventScroll: true }); await flDraw(); }
    catch (e) { if (me === fl) { flErr(e.say || why(e)); flBusy(''); } return; }
    await flPhoto();
  }
  function flBlob(size) { var c = document.createElement('canvas'); return flPaint(c, size).then(function () { return new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', .92); }); }); }
  $('#fly').onclick = function () { flOpen(''); };
  fd.addEventListener('cancel', function (e) { e.preventDefault(); if (!fl.busy && !fl.f) flEnd(); });
  fd.addEventListener('close', function () { if (!fd.open && (fl.busy || fl.f)) fd.showModal(); });
  $('#fl-no').onclick = flEnd; $('#fl-again').onclick = function () { flKeep(); flPhoto(); }; $('#fl-skip').onclick = function () { if (fl.better) flBetter(); else flMake(); };
  ['tpl', 'size'].forEach(function (k) { $('#fl-' + k).onclick = function (e) { var b = e.target.closest('button'); if (b) { fl[k] = b.dataset.v; flDraw(); } }; });
  fe.oninput = function () { flRead(); flDraw(); }; fe.onsubmit = ff.onsubmit = function (e) { e.preventDefault(); };
  $('#fl-file').onchange = async function () { var f = this.files[0]; if (!f) return; flErr(); try { var i = await createImageBitmap(await shrink(f, 2400)); flKeep(); fl.img = i; fl.mine = true; await flDraw(); } catch (e) { flErr(BADPIC); } this.value = ''; };
  $('#fl-copy').onclick = async function () { var t = $('#fl-caption'), b = this; try { await navigator.clipboard.writeText(t.value); } catch (e) { t.select(); document.execCommand('copy'); } b.textContent = 'הועתק'; setTimeout(function () { b.textContent = 'העתקת הטקסט'; }, 1800); };
  $('#fl-go').onclick = async function () {
    if (!fl.f) return fl.better ? flMake() : flBetter(); flErr();
    var b = await flBlob(fl.size), a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = 'meitalis-' + (fl.deal.start_date || 'flyer') + '-' + fl.size + '.jpg'; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
  };
  $('#fl-site').onclick = async function () {
    var d = Object.assign({}, fl.deal), ck = fl.check, b = await flBlob('post'); if (d.start_date && !d.expires_on) { var x = new Date(d.start_date + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - 1); d.expires_on = x.toISOString().slice(0, 10); }
    flEnd(); $('#add').onclick(); sm.deal = d; sm.check = ck; sm.blob = b; sm.url = URL.createObjectURL(b); smShow();
  };

  /* ---- מפתחות, תקציב ושימוש ---- */
  var LOW = 2, ai = null, af = $('#ai-form'), ad = $('#ai-dlg');
  async function aiCall(body, signal) {
    var s = await sb.auth.getSession();
    return fetch(MT.url + '/functions/v1/smart-deal', { method: 'POST', signal: signal, headers: { 'content-type': 'application/json', apikey: window.MT_CONFIG.supabaseKey, authorization: 'Bearer ' + window.MT_CONFIG.supabaseKey, 'x-user-token': s.data.session ? s.data.session.access_token : '' }, body: JSON.stringify(body) });
  }
  function usd(n) { return '<bdi>$' + Number(n).toFixed(2) + '</bdi>'; }
  async function aiLoad() {
    if (!sb) return;
    try { ai = must(await sb.rpc('ai_status')); } catch (e) { if (!ai) $('#ai').hidden = true; return; }
    var b = Number(ai.budget), s = Number(ai.spent), pc = b > 0 ? Math.min(100, s / b * 100) : 100, full = s >= b, bar = $('#ai-bar');
    $('#ai').hidden = false; bar.setAttribute('aria-valuenow', Math.round(pc)); bar.setAttribute('aria-valuetext', '$' + s.toFixed(2) + ' מתוך $' + b.toFixed(2));
    bar.className = 'ai__bar' + (full ? ' is-full' : pc >= 80 ? ' is-near' : ''); $('i', bar).style.width = pc + '%';
    $('#ai-p').innerHTML = !ai.has_key ? 'עדיין לא מחובר. מוסיפים מפתח API בהגדרות.' : usd(s) + ' מתוך ' + usd(b) + (full ? '. הגעת לתקציב, והבינה המלאכותית נעצרה.' : pc >= 80 ? '. התקציב כמעט נגמר.' : '');
    var l = ai.left == null ? null : Number(ai.left); $('.ai__fund').hidden = !ai.has_key; $('.ai__fund').classList.toggle('is-low', l !== null && l < LOW);
    $('#ai-left').innerHTML = l === null ? 'רוצה אזהרה לפני שנגמר הכסף? כתבי את היתרה ב"הוספת כסף".' : l <= 0 ? 'נגמר הכסף ב־OpenAI.' : 'נשארו ב־OpenAI בערך ' + usd(l) + (l < LOW ? '. כדאי לטעון.' : '');
  }
  function aiLive() { if (!document.hidden && !$('#panel').hidden) aiLoad(); }
  setInterval(aiLive, 20000); document.addEventListener('visibilitychange', aiLive);
  $('#ai-set').onclick = function () {
    af.reset(); $('.quiz__err', af).textContent = ''; af.budget.value = Number(ai.budget);
    $('#ai-k').textContent = ai.has_key ? 'שמור מפתח שמסתיים ב־' + ai.hint + '. משאירים ריק כדי לא לשנות.' : 'יוצרים מפתח ב־platform.openai.com/api-keys ומדביקים כאן. מנוי ChatGPT לא מספיק, צריך לטעון שם כסף ל־API.';
    $('#ai-rm').hidden = !ai.has_key; ad.showModal();
  };
  $('#ai-no').onclick = function () { ad.close(); };
  ad.addEventListener('close', function () { af.reset(); });
  $('#ai-rm').onclick = async function () {
    this.disabled = true;
    try { must(await sb.rpc('ai_set_key', { secret: '' })); ad.close(); toast('המפתח הוסר. המילוי החכם והפליירים כבויים.'); await aiLoad(); } catch (x) { $('.quiz__err', af).textContent = why(x); }
    this.disabled = false;
  };
  af.onsubmit = async function (e) {
    e.preventDefault(); var err = $('.quiz__err', af), k = af.key.value.trim(), t = af.budget.value, n = Number(t), b = $('#ai-save');
    err.textContent = t === '' || !(n >= 0 && n <= 1000) ? 'התקציב צריך להיות בין 0 ל־1000 דולר.' : k && (/^sk-ant-/.test(k) || !/^sk-[A-Za-z0-9_-]{24,297}$/.test(k)) ? 'זה לא נראה כמו מפתח של OpenAI. הוא מתחיל ב־sk-' : '';
    if (err.textContent) return;
    b.disabled = true; b.textContent = 'שומרים…';
    try {
      must(await sb.rpc('ai_set_budget', { amount: n }));
      if (k) {
        must(await sb.rpc('ai_set_key', { secret: k })); af.key.value = ''; await aiLoad();
        var r = await aiCall({ test: true }), o = await r.json().catch(function () { return {}; });
        if (!r.ok) { err.textContent = o.error === 'key' ? 'המפתח נשמר, אבל OpenAI לא מקבל אותו. בדקי שהעתקת את כולו.' : o.error === 'scope' || o.error === 'verify' ? 'המפתח נשמר. ' + SAY[o.error] : 'המפתח נשמר, אבל לא הצלחתי לבדוק אותו כרגע.'; return; }
      }
      ad.close(); toast(k ? 'המפתח נבדק ועובד. התקציב נשמר.' : 'התקציב נשמר'); await aiLoad();
    } catch (x) { err.textContent = why(x); } finally { b.disabled = false; b.textContent = 'שמירה'; }
  };

  /* ---- הוספת כסף: היתרה ב-OpenAI והתקציב באתר ---- */
  var fu = $('#fund'), uf = $('#fund-form'), up5 = 0;
  function fundPick(v) { up5 = v; $('#fund-up').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', Number(b.dataset.v) === v); }); }
  function fundOpen() {
    if (!ai) return; uf.reset(); $('.quiz__err', uf).textContent = ''; fundPick(0);
    $('#fund-b').innerHTML = 'נוצלו ' + usd(ai.spent) + ' מתוך ' + usd(ai.budget) + ' החודש. כשמגיעים לתקציב האתר עוצר, גם אם יש כסף ב־OpenAI.'; fu.showModal(); fu.scrollTop = 0;
  }
  $('#ai-add').onclick = fundOpen; document.querySelectorAll('.err-fund').forEach(function (b) { b.onclick = fundOpen; });
  $('#fund-up').onclick = function (e) { var b = e.target.closest('button'); if (b) fundPick(Number(b.dataset.v)); };
  $('#fund-no').onclick = function () { fu.close(); };
  uf.onsubmit = async function (e) {
    e.preventDefault(); var err = $('.quiz__err', uf), c = uf.credit.value, n = Number(c), t = Math.min(1000, Number(ai.budget) + up5), b = $('#fund-save');
    err.textContent = uf.credit.validity.badInput || !(n >= 0 && n <= 10000) ? 'היתרה צריכה להיות מספר בין 0 ל־10,000.' : c === '' && !up5 ? 'כתבי את היתרה או בחרי תוספת לתקציב.' : '';
    if (err.textContent) return;
    b.disabled = true;
    try {
      if (c !== '') must(await sb.rpc('ai_set_credit', { amount: n }));
      if (up5) { must(await sb.rpc('ai_set_budget', { amount: t })); fundPick(0); }
      fu.close(); smErr(); flErr(); toast('נשמר'); await aiLoad();
    } catch (x) { err.textContent = why(x); } b.disabled = false;
  };

  /* ---- התחלה ---- */
  if (MT.demo) return sessionStorage.getItem('mt_demo_in') ? enter() : show('login');
  if (!sb) return show('login');
  var recovery = /type=recovery/.test(location.hash);
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') { recovery = true; show('newpass'); } });
  sb.auth.getSession().then(function (r) { if (recovery && r.data.session) show('newpass'); else if (r.data.session) enter(); else { show('login'); if (/error=/.test(location.hash)) $('#login .quiz__err').textContent = 'הקישור פג תוקף. אפשר לבקש קישור חדש.'; } });
})();

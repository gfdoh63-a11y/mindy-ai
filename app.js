/* ═══════════════════════════════════════════════════════════
   MINDY AI — app core: state, i18n, router, home, profile,
   settings, onboarding, auth, lock, planner shell.
   ═══════════════════════════════════════════════════════════ */

/* The app's built-in Gemini key lives here and nowhere else. Empty means the
   app runs on the offline engine until a key is pasted in Settings. This is a
   static site, so treat this value as public: nothing may depend on it being
   secret, and every AI call must degrade to the local engine. */
const DEFAULT_GEMINI_KEY = '';

const APP_VERSION = '1.2.8';

const App = {
  KEY: 'mindy.v1',
  state: null,
  route: 'home',
  FOCUS_MIN: 25,
  BREAK_MIN: 5,
  INTERVALS: [1, 3, 7, 16, 35],
  focus: { left: 25 * 60, running: false, timer: null },
  pendingTaskDate: null,

  /* ───────── state ───────── */
  defaults() {
    return {
      v: 1,
      profile: { name: '', email: '', avatar: '🎓', pin: null, onboarded: false },
      lang: 'ar',
      accent: 'violet',
      key: '',
      tasks: [],
      activity: {},
      library: [],
      chats: [],
      lastDoc: null,
      cards: [],
      exam: { name: '', date: '' },
      stats: { summaries: 0, quizzes: 0 },
      seen: { tip: 0 }
    };
  },

  load() {
    let raw = null;
    try { raw = localStorage.getItem(this.KEY); } catch (e) { raw = null; }
    let s = this.defaults();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        s = Object.assign(s, parsed);
        s.profile = Object.assign(this.defaults().profile, parsed.profile || {});
        s.stats = Object.assign(this.defaults().stats, parsed.stats || {});
      } catch (e) { /* corrupt: start fresh */ }
    }
    this.state = s;
    I18N.lang = s.lang || 'ar';
    return s;
  },

  save() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.state)); } catch (e) { /* private mode */ }
  },

  /* ───────── tiny dom helpers ───────── */
  $(sel, root) { return (root || document).querySelector(sel); },
  $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); },
  t(k, v) { return I18N.t(k, v); },
  n(v) { return I18N.n(v); },
  // figures that can be zero: a lone Arabic-Indic ٠ reads as a dot, so zero prints as 0
  f(v) { return Number(v) === 0 ? '0' : this.n(v); },

  minutesWord(n) {
    if (this.state.lang !== 'ar') return this.n(n) + (n === 1 ? ' minute' : ' minutes');
    const words = {
      1: 'دقيقة واحدة', 2: 'دقيقتين', 3: 'تلات دقايق', 4: 'أربع دقايق', 5: 'خمس دقايق',
      6: 'ست دقايق', 7: 'سبع دقايق', 8: 'تمن دقايق', 9: 'تسع دقايق', 10: 'عشر دقايق'
    };
    return words[n] || this.n(n) + ' دقيقة';
  },

  addDays(dstr, n) {
    const d = new Date(dstr + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return this.dstr(d);
  },

  fmtDay(dstr) {
    const locale = this.state.lang === 'ar' ? 'ar-EG' : 'en-GB';
    try {
      return new Date(dstr + 'T12:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'long' });
    } catch (e) { return dstr; }
  },

  addCards(cards, deck) {
    if (!Array.isArray(cards) || !cards.length) return 0;
    const have = new Set(this.state.cards.map((c) => Engine.norm(c.front)));
    let added = 0;
    for (const c of cards) {
      const k = Engine.norm(c.front);
      if (!k || have.has(k) || !c.back) continue;
      have.add(k);
      this.state.cards.push({
        id: 'c' + Date.now().toString(36) + added,
        front: c.front, back: c.back, ctx: c.ctx || '', deck: deck || '',
        box: 0, due: this.today(), seen: 0, wrong: 0, created: Date.now()
      });
      added++;
    }
    if (added) this.save();
    return added;
  },

  dueCards() {
    const t = this.today();
    return this.state.cards.filter((c) => !c.due || c.due <= t);
  },

  nextDueDate() {
    const t = this.today();
    const future = this.state.cards.filter((c) => c.due && c.due > t).sort((a, b) => (a.due < b.due ? -1 : 1));
    return future.length ? future[0].due : null;
  },

  daysTo(dateStr) {
    if (!dateStr) return null;
    const a = new Date(this.today() + 'T00:00:00');
    const b = new Date(dateStr + 'T00:00:00');
    return Math.round((b - a) / 86400000);
  },

  examLabel() {
    const ex = this.state.exam || {};
    if (!ex.date) return this.t('exam.none');
    return (ex.name || this.t('exam.title')) + ' · ' + this.fmtDay(ex.date);
  },

  key() {
    const own = (this.state && this.state.key) ? String(this.state.key).trim() : '';
    return own || String(DEFAULT_GEMINI_KEY || '').trim();
  },

  usingBuiltInKey() {
    return !(this.state && this.state.key) && !!String(DEFAULT_GEMINI_KEY || '').trim();
  },

  cardsWord(n) {
    if (this.state.lang === 'ar') return n === 1 ? 'كارت واحد' : n === 2 ? 'كارتّين' : this.n(n) + ' كروت';
    return n === 1 ? '1 card' : this.n(n) + ' cards';
  },

  /* A percentage is one left-to-right token: inside an Arabic paragraph the
     "%" would otherwise be pushed to the left of the digits. */
  pctText(n) {
    return '\u2066' + this.f(n) + '%\u2069';
  },

  daysWord(n) {
    if (this.state.lang === 'ar') return n === 1 ? 'يوم' : n === 2 ? 'يومين' : 'أيام';
    return n === 1 ? 'day' : 'days';
  },

  el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  },

  esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  dstr(d) {
    const p = (x) => String(x).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  },

  today() { return this.dstr(new Date()); },

  toast(msg, ms) {
    const wrap = this.$('#toasts');
    if (!wrap) return;
    const t = this.el('div', 'toast', this.esc(msg));
    wrap.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 320);
    }, ms || 2200);
  },

  /* ───────── i18n ───────── */
  applyLang() {
    const lang = this.state.lang || 'ar';
    I18N.lang = lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = lang === 'ar' ? 'MINDY AI — مساعد المذاكرة' : 'MINDY AI — Study assistant';
    this.$$('[data-i18n]').forEach((e) => { e.textContent = this.t(e.dataset.i18n); });
    this.$$('[data-i18n-ph]').forEach((e) => { e.placeholder = this.t(e.dataset.i18nPh); });
    const langBtn = this.$('#homeLang');
    if (langBtn) langBtn.textContent = lang === 'ar' ? 'EN' : 'ع';
    const rowLangVal = this.$('#rowLangVal');
    if (rowLangVal) rowLangVal.textContent = lang === 'ar' ? 'العربية' : 'English';
    const segLang = this.$$('#setLang button');
    segLang.forEach((b) => b.classList.toggle('on', b.dataset.v === lang));
  },

  setLang(lang) {
    if (lang === this.state.lang) return;
    this.state.lang = lang;
    this.save();
    this.applyLang();
    this.refreshAll();
    this.toast(this.t('toast.lang'));
  },

  /* ───────── router ───────── */
  screens: ['splash', 'onboarding', 'auth', 'lock', 'home', 'study', 'summarize', 'tutor',
    'quiz', 'translate', 'planner', 'chat', 'profile', 'settings', 'about', 'review', 'deck'],
  tabs: { home: 'home', study: 'study', planner: 'planner', chat: 'chat', profile: 'profile' },

  go(name, opts) {
    if (!this.screens.includes(name)) name = 'home';
    const prev = this.$('.screen.is-active');
    const next = this.$('#screen-' + name);
    if (!next) return;
    if (prev === next) { this.route = name; return; }

    if (prev) {
      prev.classList.add('is-leaving');
      prev.classList.remove('is-active');
      prev.setAttribute('aria-hidden', 'true');
      setTimeout(() => prev.classList.remove('is-leaving'), 340);
    }
    next.classList.add('is-active');
    next.setAttribute('aria-hidden', 'false');
    this.route = name;

    const isTab = Object.prototype.hasOwnProperty.call(this.tabs, name);
    document.body.classList.toggle('has-tab', !!isTab);
    const bar = this.$('#tabbar');
    if (isTab) {
      bar.classList.add('show');
      this.$$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
    } else {
      bar.classList.remove('show');
    }

    if (!opts || opts.hash !== false) {
      const h = '#/' + name;
      if (location.hash !== h) {
        try { history.pushState({ r: name }, '', h); } catch (e) { location.hash = h; }
      }
    }
    if (name === 'home') this.renderHome();
    if (name === 'study') this.renderStudy();
    if (name === 'planner') this.renderPlanner();
    if (name === 'profile') this.renderProfile();
    if (name === 'settings') this.renderSettings();
    if (name === 'chat') this.renderChat();
    if (name === 'quiz') this.renderQuiz();
    if (name === 'translate') this.renderTranslate();
    if (name === 'review') this.renderReview();
    if (name === 'deck') this.renderDeck();
  },

  fromHash() {
    const h = (location.hash || '').replace(/^#\/?/, '');
    return this.screens.includes(h) ? h : null;
  },

  refreshAll() {
    this.renderHome();
    if (this.route === 'study') this.renderStudy();
    if (this.route === 'planner') this.renderPlanner();
    if (this.route === 'profile') this.renderProfile();
    if (this.route === 'settings') this.renderSettings();
  },

  /* ───────── activity / streak ───────── */
  act(day) {
    const d = day || this.today();
    if (!this.state.activity[d]) this.state.activity[d] = { tasks: 0, summaries: 0, quizzes: 0, minutes: 0 };
    return this.state.activity[d];
  },

  bump(field, n) {
    const a = this.act();
    a[field] = (a[field] || 0) + (n === undefined ? 1 : n);
    this.save();
  },

  streak() {
    let count = 0;
    const d = new Date();
    // today counts only if there is activity; otherwise start from yesterday
    const hasToday = this.hasActivity(this.dstr(d));
    if (!hasToday) d.setDate(d.getDate() - 1);
    while (this.hasActivity(this.dstr(d))) {
      count++;
      d.setDate(d.getDate() - 1);
      if (count > 400) break;
    }
    return count;
  },

  hasActivity(day) {
    const a = this.state.activity[day];
    if (!a) return false;
    return (a.tasks || 0) + (a.summaries || 0) + (a.quizzes || 0) + (a.minutes || 0) > 0;
  },

  todayTasks() {
    return this.state.tasks.filter((t) => t.date === this.today());
  },

  /* ───────── home ───────── */
  renderHome() {
    const s = this.state;
    const hour = new Date().getHours();
    const greetKey = hour < 12 ? 'home.greetingMorning' : 'home.greetingEvening';
    const name = s.profile.name || '';
    const hi = this.$('#homeHi');
    const sep = this.state.lang === 'ar' ? '، ' : ', ';
    if (hi) hi.textContent = name ? this.t(greetKey) + sep + name : this.t(greetKey);

    const av = this.$('#homeAvatarEmoji');
    if (av) av.textContent = s.profile.avatar || '🎓';

    const now = new Date();
    const locale = s.lang === 'ar' ? 'ar-EG' : 'en-GB';
    let dateStr = '';
    try {
      dateStr = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    } catch (e) {
      dateStr = now.toDateString();
    }
    const hd = this.$('#homeDate');
    if (hd) hd.textContent = dateStr;

    const today = this.todayTasks();
    const done = today.filter((t) => t.done).length;
    const left = today.length - done;
    const pct = today.length ? Math.round((done / today.length) * 100) : 0;

    const streak = this.streak();
    this.$('#streakNum').textContent = this.f(streak);
    const daysEl = this.$('#streakNum').parentNode.querySelector('small');
    if (daysEl) daysEl.textContent = this.daysWord(streak);
    this.$('#statDone').textContent = this.f(done);
    this.$('#statLeft').textContent = this.f(left);
    this.$('#statMin').textContent = this.f((this.act().minutes || 0));
    const ring = this.$('#todayRing .ring-fg');
    if (ring) ring.style.strokeDashoffset = String(113 - (113 * pct) / 100);
    this.$('#todayRingTxt').textContent = this.pctText(pct);

    // tools grid
    const tools = [
      { r: 'tutor', i: 'i-sparkle', k: 'tools.tutor', s: 'tools.tutorSub' },
      { r: 'summarize', i: 'i-file', k: 'tools.sum', s: 'tools.sumSub' },
      { r: 'quiz', i: 'i-quiz', k: 'tools.quiz', s: 'tools.quizSub' },
      { r: 'translate', i: 'i-translate', k: 'tools.tr', s: 'tools.trSub' },
      { r: 'planner', i: 'i-calendar', k: 'tools.plan', s: 'tools.planSub' },
      { r: 'chat', i: 'i-chat', k: 'tools.chat', s: 'tools.chatSub' }
    ];
    const grid = this.$('#homeTools');
    if (grid) {
      grid.innerHTML = tools.map((t, i) => `
        <button class="tool-card" type="button" data-go="${t.r}" style="--i:${i}">
          <span class="tool-ico"><svg class="ic"><use href="#${t.i}"/></svg></span>
          <span><b>${this.esc(this.t(t.k))}</b><small>${this.esc(this.t(t.s))}</small></span>
        </button>`).join('');
    }

    // today's tasks
    const list = this.$('#homeTasks');
    if (list) {
      if (!today.length) {
        list.innerHTML = `<div class="empty" style="padding:18px 10px">
          <svg class="ic"><use href="#i-calendar"/></svg>
          <span>${this.esc(this.t('home.noTasks'))}</span></div>`;
      } else {
        list.innerHTML = today.slice(0, 3).map((t) => `
          <div class="mini-task ${t.done ? 'done' : ''}">
            <button class="check ${t.done ? 'on' : ''}" data-toggle-task="${t.id}" aria-label="toggle">
              <svg class="ic"><use href="#i-check"/></svg></button>
            <div class="mt-txt">${this.esc(t.title)}
              <div class="mt-sub">${this.esc(t.subject || '')}</div></div>
          </div>`).join('');
      }
    }

    const examCard = this.$('#examCard');
    if (examCard) {
      const ex = this.state.exam || {};
      const d = this.daysTo(ex.date);
      if (ex.date && d !== null) {
        examCard.hidden = false;
        const daysEl = this.$('#examDays');
        const unitEl = this.$('#examUnit');
        const nameEl = this.$('#examName');
        const dateEl = this.$('#examDate');
        if (d > 1) { daysEl.textContent = this.f(d); unitEl.textContent = this.t('exam.days'); }
        else if (d === 1) { daysEl.textContent = '١'; unitEl.textContent = this.t('exam.day'); }
        else if (d === 0) { daysEl.textContent = this.t('exam.today'); unitEl.textContent = ''; }
        else { daysEl.textContent = '—'; unitEl.textContent = this.t('exam.past'); }
        nameEl.textContent = ex.name || this.t('exam.title');
        dateEl.textContent = this.fmtDay(ex.date);
      } else {
        examCard.hidden = true;
      }
    }

    const badge = this.$('#studyBadge');
    if (badge) {
      const dueN = this.dueCards().length;
      badge.hidden = dueN === 0;
      badge.textContent = this.f(dueN);
    }
    const startBtn = this.$('#startStudy');
    const sTitle = this.$('#startTitle');
    const sSub = this.$('#startSub');
    if (startBtn && sTitle && sSub) {
      const due = this.dueCards().length;
      const have = this.state.cards.length;
      startBtn.classList.toggle('idle', due === 0);
      if (due > 0) {
        const sess = this.sessionCards();
        const mins = this.minutesWord(this.sessionMinutes(Math.min(due, 20)));
        const ex = this.state.exam || {};
        const days = ex.date ? this.daysTo(ex.date) : null;
        sTitle.textContent = this.t('review.start');
        if (sess.match) {
          sSub.textContent = this.t('review.subDeck', { deck: sess.match, n: this.cardsWord(due), m: mins });
        } else if (days !== null && days >= 0) {
          sSub.textContent = this.t('review.subExam', { name: ex.name || this.t('exam.title'), d: this.examPhrase(days), n: this.cardsWord(due) });
        } else {
          sSub.textContent = this.t('review.subPlain', { n: this.cardsWord(due), m: mins });
        }
      } else if (have) {
        sTitle.textContent = this.t('review.none');
        const nd = this.nextDueDate();
        sSub.textContent = nd ? this.t('review.next', { d: this.fmtDay(nd) }) : this.t('review.nextSub');
      } else {
        sTitle.textContent = this.t('review.empty');
        sSub.textContent = this.t('review.emptySub');
      }
    }

    const tips = ['home.tip', 'home.tip2', 'home.tip3'];
    const tip = this.$('#homeTip');
    if (tip) {
      const key = tips[(this.state.seen.tip || 0) % tips.length];
      tip.textContent = key === 'home.tip'
        ? this.t('home.tip', { f: this.n(this.FOCUS_MIN), b: this.minutesWord(this.BREAK_MIN) })
        : this.t(key);
    }
  },

  /* ───────── study hub ───────── */
  renderStudy() {
    const rows = [
      { r: 'tutor', i: 'i-sparkle', k: 'tools.tutor', s: 'tools.tutorSub' },
      { r: 'summarize', i: 'i-file', k: 'tools.sum', s: 'tools.sumSub' },
      { r: 'quiz', i: 'i-quiz', k: 'tools.quiz', s: 'tools.quizSub' },
      { r: 'translate', i: 'i-translate', k: 'tools.tr', s: 'tools.trSub' }
    ];
    const wrap = this.$('#studyTools');
    if (wrap) {
      wrap.innerHTML = rows.map((t) => `
        <button class="tool-row" type="button" data-go="${t.r}">
          <span class="tool-ico"><svg class="ic"><use href="#${t.i}"/></svg></span>
          <span class="tr-txt"><b>${this.esc(this.t(t.k))}</b><small>${this.esc(this.t(t.s))}</small></span>
          <svg class="ic chev"><use href="#i-chevron"/></svg>
        </button>`).join('');
    }
    const lib = this.$('#libraryList');
    if (lib) {
      if (!this.state.library.length) {
        lib.innerHTML = `<div class="empty"><svg class="ic"><use href="#i-book"/></svg>
          <span>${this.esc(this.t('study.emptyLib'))}</span></div>`;
      } else {
        const counts = {};
        const dueCounts = {};
        const today = this.today();
        for (const c of this.state.cards) {
          const k = c.deck || '';
          counts[k] = (counts[k] || 0) + 1;
          if (!c.due || c.due <= today) dueCounts[k] = (dueCounts[k] || 0) + 1;
        }
        lib.innerHTML = this.state.library.slice(0, 8).map((d) => {
          const n = counts[d.name] || 0;
          const dn = dueCounts[d.name] || 0;
          const tail = n ? ' · ' + (dn
            ? this.t('study.cardsDue', { n: this.n(n), d: this.n(dn) })
            : this.t('study.cardsN', { n: this.n(n) })) : '';
          return `
          <div class="lib-item">
            <button class="lib-row" type="button" data-lib="${d.id}">
              <svg class="ic"><use href="#i-file"/></svg>
              <div><b>${this.esc(d.name)}</b><small>${this.n(d.words)} ${this.esc(this.t('common.words'))} · ${this.esc(/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') ? this.fmtDay(d.date) : d.date)}${this.esc(tail)}</small></div>
            </button>
            <button class="lib-cards" type="button" data-cards="${d.id}">${this.esc(this.t('study.cards'))}</button>
          </div>`;
        }).join('');
      }
    }
  },


  /* ───────── one document's deck ───────── */
  migrateCards() {
    if (this.state.cardsV2) return 0;
    let n = 0;
    for (const c of this.state.cards) {
      const f = String(c.front || '').trim();
      const b = String(c.back || '').trim();
      if (!f || !b) continue;
      if (f.split(/\s+/).length !== 1 || b.split(/\s+/).length < 5) continue;
      const esc = f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('(^|[^\\p{L}])(' + esc + ')(?=[^\\p{L}]|$)', 'iu');
      if (!re.test(b)) continue;
      const front = b.replace(re, (m, pre) => pre + '\u200F____\u200F');
      if (!front || front.length > 220) continue;
      c.front = front;
      c.ctx = b;
      c.back = f;
      n++;
    }
    this.state.cardsV2 = true;
    this.save();
    return n;
  },

  /* ───────── what the next session should be ───────── */
  examMatchDeck() {
    const ex = this.state.exam || {};
    const key = Engine.norm(ex.name || '');
    if (!key) return null;
    const names = [...new Set(this.state.cards.map((c) => c.deck || ''))].filter(Boolean);
    return names.find((n) => {
      const k = Engine.norm(n);
      return k && (k.includes(key) || key.includes(k));
    }) || null;
  },

  examPhrase(days) {
    if (days === null || days === undefined) return '';
    if (days <= 0) return this.t('exam.today');
    if (days === 1) return this.t('deck.tomorrow');
    if (days === 2) return this.t('deck.inTwo');
    return this.t('deck.inDays', { n: this.f(days) });
  },

  sessionCards() {
    const due = this.dueCards();
    const pool = due.length ? due : this.state.cards.slice();
    const match = this.examMatchDeck();
    const weight = (c) => (c.wrong || 0) * 10 + (c.box || 0);
    const byDeck = new Map();
    for (const c of pool) {
      const k = c.deck || '';
      if (!byDeck.has(k)) byDeck.set(k, []);
      byDeck.get(k).push(c);
    }
    const order = [...byDeck.keys()].sort((a, b) => {
      if (match && a !== b) {
        if (a === match) return -1;
        if (b === match) return 1;
      }
      return byDeck.get(b).length - byDeck.get(a).length;
    });
    const out = [];
    for (const k of order) {
      out.push(...byDeck.get(k).sort((a, b) => weight(b) - weight(a)));
    }
    return { cards: out.slice(0, 20), dueCount: due.length, match };
  },

  sessionMinutes(n) {
    return Math.max(1, Math.round((n * 20) / 60));
  },

  deckCards(name) {
    return this.state.cards.filter((c) => (c.deck || '') === (name || ''));
  },

  deckWhen(due) {
    const d = this.daysTo(due);
    if (d === null || d <= 0) return this.t('deck.today');
    if (d === 1) return this.t('deck.tomorrow');
    if (d === 2) return this.t('deck.inTwo');
    if (d <= 7) return this.t('deck.inDays', { n: this.n(d) });
    return this.fmtDay(due);
  },

  openDeckFor(id) {
    const doc = this.state.library.find((d) => d.id === id);
    if (!doc) return;
    if (this.deckCards(doc.name).length) { this.openDeck(id); return; }
    this.cardsFromDoc(id, true);
    if (this.deckCards(doc.name).length) this.openDeck(id);
  },

  openDeck(id) {
    this.deckId = id;
    this.go('deck');
  },

  renderDeck() {
    const doc = this.state.library.find((d) => d.id === this.deckId) || this.state.library[0];
    const title = this.$('#deckTitle');
    const body = this.$('#deckBody');
    if (!body) return;
    if (!doc) { body.innerHTML = ''; return; }
    if (title) title.textContent = doc.name;

    const cards = this.deckCards(doc.name);
    const due = cards.filter((c) => !c.due || c.due <= this.today())
      .sort((a, b) => (b.wrong || 0) - (a.wrong || 0));
    const later = cards.filter((c) => c.due && c.due > this.today())
      .sort((a, b) => (a.due < b.due ? -1 : 1));

    if (!cards.length) {
      body.innerHTML = `
        <div class="empty"><svg class="ic"><use href="#i-book"/></svg>
          <span>${this.esc(this.t('deck.none'))}</span>
          <small class="tiny muted">${this.esc(this.t('deck.noneSub'))}</small></div>
        <button class="btn btn-primary btn-block" type="button" data-deck-add="${doc.id}">${this.esc(this.t('deck.add'))}</button>`;
      return;
    }

    const nextDate = later.length ? later[0].due : null;
    const row = (c, chip) => `
      <div class="deck-row">
        <b class="deck-front" dir="${this.state.lang === 'ar' ? 'rtl' : 'ltr'}">${this.esc(c.front)}</b>
        <span class="deck-chip">${this.esc(chip)}</span>
      </div>`;

    const dueRows = due.slice(0, 8).map((c) => row(c, this.t('deck.dueNow'))).join('');
    const laterRows = later.slice(0, 8).map((c) => row(c, this.deckWhen(c.due))).join('');

    body.innerHTML = `
      <div class="deck-sum">
        <div class="deck-big"><b>${this.f(due.length)}</b><span>${this.esc(this.t('deck.dueLine', { n: this.cardsWord(due.length) }))}</span></div>
        <p class="tiny muted">${nextDate ? this.esc(this.t('deck.nextAt', { d: this.deckWhen(nextDate) })) : this.esc(this.t('deck.nothingLater'))}</p>
        <p class="tiny muted">${this.esc(this.t('deck.inDeck', { n: this.cardsWord(cards.length) }))}</p>
      </div>
      ${due.length ? `<div class="sec-head"><h3>${this.esc(this.t('deck.dueNow'))}</h3></div>
        <div class="deck-list">${dueRows}${due.length > 8 ? `<p class="tiny muted">${this.esc(this.t('deck.more', { n: this.n(due.length - 8) }))}</p>` : ''}</div>` : ''}
      ${later.length ? `<div class="sec-head"><h3>${this.esc(this.t('deck.later'))}</h3></div>
        <div class="deck-list">${laterRows}${later.length > 8 ? `<p class="tiny muted">${this.esc(this.t('deck.more', { n: this.n(later.length - 8) }))}</p>` : ''}</div>` : ''}
      <div class="deck-actions">
        <button class="btn btn-primary btn-block" type="button" data-deck-review="${this.esc(doc.name)}">${this.esc(this.t('deck.start'))}</button>
        <button class="btn btn-soft btn-block" type="button" data-deck-add="${doc.id}">${this.esc(this.t('deck.add'))}</button>
      </div>`;
  },

  cardsFromDoc(id, quiet) {
    const doc = this.state.library.find((d) => d.id === id);
    if (!doc || !doc.text) { this.toast(this.t('quiz.needText')); return; }
    if (Engine.sentences(doc.text).length < 6) { this.toast(this.t('tutor.needMore'), 3000); return; }
    const pack = Engine.studyPack(doc.text);
    if (!pack || !pack.cards || !pack.cards.length) { this.toast(this.t('tutor.empty')); return; }
    const n = this.addCards(pack.cards, doc.name);
    if (n > 0) {
      if (!quiet) this.toast(this.t('review.added', { n: this.cardsWord(n) }));
      this.renderHome();
    } else {
      this.toast(this.t('study.cardsHere'), 2600);
    }
  },

  openLibraryItem(id) {
    const doc = this.state.library.find((d) => d.id === id);
    if (!doc) return;
    this.state.lastDoc = { name: doc.name, text: doc.text };
    this.save();
    const ta = this.$('#sumText');
    if (ta) ta.value = doc.text.slice(0, 20000);
    const chip = this.$('#sumFileChip');
    const nm = this.$('#sumFileName');
    if (chip && nm) { nm.textContent = doc.name; chip.hidden = false; }
    this.go('summarize');
    this.toast(this.t('toast.fileRead', { n: this.n(doc.words) }));
  },

  /* ───────── profile ───────── */
  renderProfile() {
    const p = this.state.profile;
    this.$('#profAvatar').textContent = p.avatar || '🎓';
    this.$('#profName').textContent = p.name || (this.state.lang === 'ar' ? 'ضيف' : 'Guest');
    this.$('#profEmail').textContent = p.email || '';
    const doneTasks = this.state.tasks.filter((t) => t.done).length;
    this.$('#psTasks').textContent = this.n(doneTasks);
    this.$('#psSummaries').textContent = this.n(this.state.stats.summaries || 0);
    this.$('#psQuizzes').textContent = this.n(this.state.stats.quizzes || 0);
    const st = this.streak();
    this.$('#psStreak').textContent = this.n(st);
    const stLbl = this.$('#psStreak').parentNode.querySelector('span');
    if (stLbl) stLbl.textContent = this.t(st === 1 ? 'profile.streakOne' : 'profile.streak');
    const foot = this.$('#screen-profile [data-i18n="profile.foot"]');
    if (foot) foot.textContent = this.t('profile.foot', { v: APP_VERSION });
  },

  /* ───────── settings ───────── */
  renderSettings() {
    this.$('#setName').value = this.state.profile.name || '';
    this.$('#setEmail').value = this.state.profile.email || '';
    const key = this.state.key || '';
    this.$('#setKey').value = key;
    const st = this.$('#setKeyState');
    if (st) {
      st.textContent = key ? this.t('set.keySaved')
        : this.usingBuiltInKey() ? this.t('set.keyDefault') : this.t('set.keyNone');
      st.className = 'tiny muted';
    }
    this.$$('#setLang button').forEach((b) => b.classList.toggle('on', b.dataset.v === this.state.lang));
    const exState = this.$('#examState');
    if (exState) {
      const ex = this.state.exam || {};
      exState.textContent = ex.date ? this.examLabel() : this.t('exam.none');
    }
    const v = this.$('#setVersion');
    if (v) v.textContent = 'v' + APP_VERSION + ' · ' + this.n(Engine.dictSize()) + ' ' + (this.state.lang === 'ar' ? 'كلمة في القاموس' : 'dictionary entries');
  },

  saveKey() {
    const val = (this.$('#setKey').value || '').trim();
    this.state.key = val;
    this.save();
    this.toast(val ? this.t('set.keySaved') : this.t('set.keyRemoved'));
    this.renderSettings();
    if (this.route === 'chat') this.renderChat();
  },

  async testKey() {
    const key = (this.$('#setKey').value || '').trim() || this.key();
    const st = this.$('#setKeyState');
    if (!key) { this.toast(this.t('toast.needKey')); return; }
    if (st) { st.textContent = this.t('set.keyTesting'); }
    try {
      const model = await Engine.testKey(key);
      this.state.key = key;
      this.save();
      if (st) st.textContent = this.t('set.keyOk', { m: model });
      this.toast(this.t('set.keyOk', { m: model }));
    } catch (e) {
      const msg = e.kind === 'key' ? this.t('set.keyBad') : this.t('chat.error', { e: e.message || e });
      if (st) st.textContent = msg;
      this.toast(msg, 3200);
    }
  },

  exportData() {
    try {
      const blob = new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mindy-backup-' + this.today() + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      this.toast(this.t('set.exported'));
    } catch (e) {
      this.toast(this.t('toast.fileFail'));
    }
  },

  wipe() {
    if (!window.confirm(this.t('set.wipeConfirm'))) return;
    try { localStorage.removeItem(this.KEY); } catch (e) { /* ignore */ }
    this.state = this.defaults();
    this.save();
    this.applyLang();
    this.toast(this.t('set.wiped'));
    this.go('onboarding');
  },

  /* ───────── planner ───────── */
  weekDays() {
    const out = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      out.push(d);
    }
    return out;
  },

  renderPlanner() {
    const lang = this.state.lang;
    const locale = lang === 'ar' ? 'ar-EG' : 'en-GB';
    if (!this.selectedDay) this.selectedDay = this.today();

    const strip = this.$('#weekStrip');
    if (strip) {
      strip.innerHTML = this.weekDays().map((d) => {
        const ds = this.dstr(d);
        const on = ds === this.selectedDay;
        const has = this.state.tasks.some((t) => t.date === ds);
        let wd = '';
        try { wd = d.toLocaleDateString(locale, { weekday: 'short' }); } catch (e) { wd = ''; }
        return `<button class="day ${on ? 'on' : ''} ${ds === this.today() ? 'today' : ''}" type="button" data-day="${ds}">
          <small>${this.esc(wd)}</small><b>${this.n(d.getDate())}</b>
          ${has ? '<i class="dot"></i>' : '<i style="width:4px;height:4px"></i>'}
        </button>`;
      }).join('');
    }

    const day = this.selectedDay;
    const tasks = this.state.tasks.filter((t) => t.date === day)
      .sort((a, b) => (a.done === b.done ? a.createdAt - b.createdAt : a.done ? 1 : -1));
    const done = tasks.filter((t) => t.done).length;

    const dObj = new Date(day + 'T12:00:00');
    let title = '';
    try { title = dObj.toLocaleDateString(locale, { day: 'numeric', month: 'long' }); } catch (e) { title = day; }
    if (day === this.today()) {
      title = this.t('planner.today') + ' · ' + title;
    } else {
      try { title = dObj.toLocaleDateString(locale, { weekday: 'long' }) + ' · ' + title; } catch (e) { /* keep */ }
    }
    const dt = this.$('#dayTitle');
    if (dt) dt.textContent = title;
    const dc = this.$('#dayCount');
    if (dc) dc.textContent = this.t('planner.doneOf', { a: this.n(done), b: this.n(tasks.length) });
    const dp = this.$('#dayProg');
    if (dp) dp.style.width = (tasks.length ? Math.round((done / tasks.length) * 100) : 0) + '%';

    const list = this.$('#taskList');
    if (list) {
      if (!tasks.length) {
        list.innerHTML = `<div class="empty"><svg class="ic"><use href="#i-calendar"/></svg>
          <span>${this.esc(this.t('planner.noTasks'))}</span>
          <small class="tiny">${this.esc(this.t('planner.noTasksSub'))}</small></div>`;
      } else {
        list.innerHTML = tasks.map((t) => `
          <div class="task ${t.done ? 'done' : ''}" data-task="${t.id}">
            <button class="check" data-toggle-task="${t.id}" type="button" aria-label="toggle">
              <svg class="ic"><use href="#i-check"/></svg></button>
            <div class="t-txt"><span class="t-title">${this.esc(t.title)}</span>
              <span class="t-sub">${this.esc(t.subject || '')}</span></div>
            <button class="t-del" data-del-task="${t.id}" type="button" aria-label="delete">
              <svg class="ic"><use href="#i-trash"/></svg></button>
          </div>`).join('');
      }
    }

    const sessions = this.act(day).sessions || 0;
    const fs = this.$('#focusSessions');
    if (fs) fs.textContent = this.t('planner.sessions', { n: this.f(sessions) });
    this.renderFocus();
  },

  renderFocus() {
    const m = Math.floor(this.focus.left / 60);
    const s = this.focus.left % 60;
    const tEl = this.$('#focusTime');
    if (tEl) tEl.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    const btn = this.$('#focusToggle');
    if (btn) btn.textContent = this.focus.running ? this.t('planner.pause') : this.t('planner.start');
  },

  toggleFocus() {
    if (this.focus.running) {
      this.focus.running = false;
      clearInterval(this.focus.timer);
      this.renderFocus();
      return;
    }
    this.focus.running = true;
    let tick = 0;
    this.focus.timer = setInterval(() => {
      if (this.focus.left <= 0) {
        clearInterval(this.focus.timer);
        this.focus.running = false;
        this.focus.left = this.FOCUS_MIN * 60;
        const a = this.act();
        a.sessions = (a.sessions || 0) + 1;
        this.save();
        this.renderFocus();
        this.renderPlanner();
        this.toast(this.t('planner.focusDone'), 3000);
        return;
      }
      this.focus.left--;
      tick++;
      if (tick % 60 === 0) this.bump('minutes', 1);
      this.renderFocus();
    }, 1000);
    this.renderFocus();
  },

  resetFocus() {
    clearInterval(this.focus.timer);
    this.focus.running = false;
    this.focus.left = this.FOCUS_MIN * 60;
    this.renderFocus();
  },

  openExamSheet() {
    const ex = this.state.exam || {};
    this.$('#examNameIn').value = ex.name || '';
    this.$('#examDateIn').value = ex.date || '';
    this.$('#examWrap').hidden = false;
    setTimeout(() => this.$('#examNameIn').focus(), 220);
  },

  closeExamSheet() { this.$('#examWrap').hidden = true; },

  saveExam() {
    const name = (this.$('#examNameIn').value || '').trim();
    const date = this.$('#examDateIn').value || '';
    if (!date) { this.$('#examDateIn').focus(); return; }
    this.state.exam = { name, date };
    this.save();
    this.closeExamSheet();
    this.toast(this.t('exam.saved'));
    this.renderHome();
    this.renderSettings();
  },

  clearExam() {
    this.state.exam = { name: '', date: '' };
    this.save();
    this.toast(this.t('exam.removed'));
    this.renderHome();
    this.renderSettings();
  },

  /* ───────── tasks ───────── */
  openTaskSheet(date) {
    this.pendingTaskDate = date || this.selectedDay || this.today();
    this.$('#taskTitle').value = '';
    this.$('#taskSubject').value = '';
    this.$('#taskDate').value = this.pendingTaskDate;
    const subs = [...new Set(this.state.tasks.map((t) => t.subject).filter(Boolean))];
    const dl = this.$('#subjectList');
    if (dl) dl.innerHTML = subs.map((s) => `<option value="${this.esc(s)}"></option>`).join('');
    this.$('#sheetWrap').hidden = false;
    setTimeout(() => this.$('#taskTitle').focus(), 220);
  },

  closeTaskSheet() { this.$('#sheetWrap').hidden = true; },

  saveTask() {
    const title = (this.$('#taskTitle').value || '').trim();
    if (!title) { this.toast(this.t('task.needTitle')); return; }
    const subject = (this.$('#taskSubject').value || '').trim();
    const date = this.$('#taskDate').value || this.today();
    this.state.tasks.push({
      id: 't' + Date.now().toString(36),
      title, subject, date, done: false, createdAt: Date.now()
    });
    this.save();
    this.closeTaskSheet();
    this.selectedDay = date;
    this.toast(this.t('planner.added'));
    if (this.route === 'planner') this.renderPlanner();
    this.renderHome();
  },

  toggleTask(id) {
    const t = this.state.tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    if (t.done) {
      const a = this.act(t.date);
      a.tasks = (a.tasks || 0) + 1;
    } else {
      const a = this.act(t.date);
      a.tasks = Math.max(0, (a.tasks || 0) - 1);
    }
    this.save();
    if (this.route === 'planner') this.renderPlanner();
    this.renderHome();
  },

  deleteTask(id) {
    this.state.tasks = this.state.tasks.filter((t) => t.id !== id);
    this.save();
    this.toast(this.t('planner.deleted'));
    this.renderPlanner();
    this.renderHome();
  },

  /* ───────── chat ───────── */
  renderChat() {
    const body = this.$('#chatBody');
    if (!body) return;
    const s = this.state;
    if (!this.key()) {
      body.innerHTML = `<div class="key-needed">
        <svg class="ic"><use href="#i-key"/></svg>
        <b>${this.esc(this.t('chat.needKey'))}</b>
        <p>${this.esc(this.t('chat.needKeyBody'))}</p>
        <button class="btn btn-primary" type="button" data-go="settings">${this.esc(this.t('chat.getKey'))}</button>
      </div>`;
      const ci = this.$('#chatInput');
      if (ci) { ci.disabled = true; ci.placeholder = this.t('chat.needKey'); }
      const sb = this.$('#chatSend');
      if (sb) sb.disabled = true;
      return;
    }
    const ci = this.$('#chatInput');
    if (ci) { ci.disabled = false; ci.placeholder = this.t('chat.ph'); }
    const sb = this.$('#chatSend');
    if (sb) sb.disabled = false;

    const greeting = this.t('chat.greeting', { name: s.profile.name || (s.lang === 'ar' ? 'صديقي' : 'there') });
    let html = '';
    if (!s.chats.length) {
      html += `<div class="msg bot">${this.esc(greeting)}</div>
        <div class="suggest">
          <button type="button" data-hint="${this.esc(this.t('chat.hint1'))}">${this.esc(this.t('chat.hint1'))}</button>
          <button type="button" data-hint="${this.esc(this.t('chat.hint2'))}">${this.esc(this.t('chat.hint2'))}</button>
          <button type="button" data-hint="${this.esc(this.t('chat.hint3'))}">${this.esc(this.t('chat.hint3'))}</button>
        </div>`;
    }
    if (Engine.isQuotaBlocked && Engine.isQuotaBlocked()) {
      html += `<div class="msg err">${this.esc(this.t('ai.quota'))}</div>`;
    }
    html += s.chats.map((m) => `<div class="msg ${m.role === 'user' ? 'user' : 'bot'}">${m.role === 'user' ? this.esc(m.content) : this.mdLite(m.content)}</div>`).join('');
    body.innerHTML = html;
    body.scrollTop = body.scrollHeight;
  },

  mdLite(text) {
    let h = this.esc(String(text || ''));
    h = h.replace(/^\s*#{1,6}\s*(.+?)\s*#*\s*$/gm, '<b>$1</b>');
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    h = h.replace(/\*([^*\n]+)\*/g, '<i>$1</i>');
    h = h.replace(/^\s*[*•-]\s+/gm, '• ');
    h = h.replace(/^\s*-{3,}\s*$/gm, '');
    h = h.replace(/\$([^$\n]+)\$/g, '$1');
    h = h.replace(/`([^`\n]+)`/g, '$1');
    h = h.replace(/\n{3,}/g, '\n\n');
    return h.replace(/\n/g, '<br>');
  },

  chatPush(role, content) {
    this.state.chats.push({ role, content, at: Date.now() });
    if (this.state.chats.length > 60) this.state.chats = this.state.chats.slice(-60);
    this.save();
  },

  async sendChat(text) {
    const body = this.$('#chatBody');
    const input = this.$('#chatInput');
    const msg = (text || (input && input.value) || '').trim();
    if (!msg) return;
    if (!this.key()) { this.toast(this.t('toast.needKey')); return; }
    if (input) { input.value = ''; input.style.height = 'auto'; }

    this.chatPush('user', msg);
    if (!this.state.chats.length) this.renderChat();
    const sug = body.querySelector('.suggest');
    if (sug) sug.remove();
    const u = this.el('div', 'msg user', this.esc(msg));
    body.appendChild(u);
    const typing = this.el('div', 'msg typing', '<i></i><i></i><i></i>');
    body.appendChild(typing);
    body.scrollTop = body.scrollHeight;

    const sys = this.state.lang === 'ar'
      ? 'أنت MINDY، مدرّس مصري ودود وبسيط. اشرح بالعربي المصري الواضح، بجُمل قصيرة، وبأمثلة. لو السؤال عن مادة علمية، اشرح خطوة بخطوة.'
      : 'You are MINDY, a friendly and clear tutor. Explain in plain English with short sentences and examples. For science questions, explain step by step.';
    const history = this.state.chats.slice(-10).map((m) => ({ role: m.role, content: m.content }));

    let bubble = null;
    try {
      const res = await Engine.geminiStream(this.key(), history, sys, (chunk, full) => {
        if (!bubble) {
          typing.remove();
          bubble = this.el('div', 'msg bot', '');
          body.appendChild(bubble);
        }
        bubble.textContent = full;
        body.scrollTop = body.scrollHeight;
      });
      if (!bubble) { typing.remove(); bubble = this.el('div', 'msg bot', this.mdLite(res.text)); body.appendChild(bubble); }
      else bubble.innerHTML = this.mdLite(res.text);
      this.chatPush('assistant', res.text);
      body.scrollTop = body.scrollHeight;
    } catch (e) {
      typing.remove();
      let m;
      if (e.kind === 'quota') {
        this.state.quotaUntil = Engine.quotaUntil();
        this.save();
        m = this.t('ai.quota');
      } else if (e.kind === 'key') {
        m = this.t('chat.keyBad');
      } else {
        m = this.t('chat.error', { e: e.message || String(e) });
      }
      const err = this.el('div', 'msg err', this.esc(m));
      body.appendChild(err);
      body.scrollTop = body.scrollHeight;
    }
  },

  clearChat() {
    this.state.chats = [];
    this.save();
    this.renderChat();
    this.toast(this.t('chat.cleared'));
  },

  /* ───────── auth / onboarding / lock ───────── */
  avatar: '🎓',

  initOnboarding() {
    const track = this.$('#obTrack');
    const dots = this.$$('#obDots i');
    if (!track) return;
    const sync = () => {
      const i = Math.round(Math.abs(track.scrollLeft) / track.clientWidth);
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
      const btn = this.$('#obNext');
      btn.textContent = i >= dots.length - 1 ? this.t('auth.cta') : this.t('common.next');
    };
    track.addEventListener('scroll', () => { clearTimeout(track._t); track._t = setTimeout(sync, 80); }, { passive: true });
    sync();
  },

  obNext() {
    const track = this.$('#obTrack');
    const idx = Math.round(Math.abs(track.scrollLeft) / track.clientWidth);
    if (idx >= 2) { this.go('auth'); return; }
    const dir = this.state.lang === 'ar' ? -1 : 1;
    track.scrollBy({ left: dir * track.clientWidth, behavior: 'smooth' });
  },

  initAuth() {
    const pick = this.$('#avatarPick');
    const list = ['🎓', '📚', '🧪', '🚀', '🧠', '🌙', '⚡', '🦉'];
    if (pick) {
      pick.innerHTML = list.map((a, i) => `<button type="button" data-av="${a}" class="${i === 0 ? 'on' : ''}">${a}</button>`).join('');
      pick.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-av]');
        if (!b) return;
        this.$$('#avatarPick button').forEach((x) => x.classList.toggle('on', x === b));
        this.avatar = b.dataset.av;
      });
    }
    const tg = this.$('#authPinToggle');
    if (tg) tg.addEventListener('change', () => { this.$('#pinField').hidden = !tg.checked; });
  },

  async hashPin(pin) {
    if (!(window.crypto && crypto.subtle)) return 'plain:' + pin;
    const data = new TextEncoder().encode('mindy:' + pin);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  },

  async finishAuth() {
    const name = (this.$('#authName').value || '').trim();
    if (!name) { this.toast(this.t('auth.nameNeeded')); this.$('#authName').focus(); return; }
    const email = (this.$('#authEmail').value || '').trim();
    const wantPin = this.$('#authPinToggle').checked;
    let pin = null;
    if (wantPin) {
      const raw = (this.$('#authPin').value || '').trim();
      if (!/^\d{4}$/.test(raw)) { this.toast(this.t('auth.pinLabel') + ': 4'); this.$('#authPin').focus(); return; }
      pin = await this.hashPin(raw);
    }
    this.state.profile = {
      name, email, avatar: this.avatar || '🎓', pin, onboarded: true
    };
    this.save();
    this.go('home');
    this.toast(this.t('home.hi') + '، ' + name);
  },

  guest() {
    this.state.profile = { name: this.state.lang === 'ar' ? 'ضيف' : 'Guest', email: '', avatar: '🎓', pin: null, onboarded: true };
    this.save();
    this.go('home');
  },

  pinBuffer: '',

  initLock() {
    const who = this.$('#lockWho');
    if (who) who.textContent = this.state.profile.name || '';
    const kp = this.$('#keypad');
    if (!kp) return;
    kp.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]');
      if (!b) return;
      const k = b.dataset.k;
      if (k === 'del') this.pinBuffer = this.pinBuffer.slice(0, -1);
      else if (/^\d$/.test(k) && this.pinBuffer.length < 4) this.pinBuffer += k;
      this.paintPin();
      if (this.pinBuffer.length === 4) setTimeout(() => this.checkPin(), 140);
    });
  },

  paintPin() {
    this.$$('#pinDots i').forEach((d, i) => d.classList.toggle('on', i < this.pinBuffer.length));
  },

  async checkPin() {
    const h = await this.hashPin(this.pinBuffer);
    if (h === this.state.profile.pin) {
      this.pinBuffer = '';
      this.paintPin();
      this.go('home');
    } else {
      const dots = this.$('#pinDots');
      dots.classList.add('shake');
      this.$('#lockMsg').textContent = this.t('lock.wrong');
      setTimeout(() => {
        dots.classList.remove('shake');
        this.pinBuffer = '';
        this.paintPin();
      }, 420);
    }
  },

  /* ───────── boot ───────── */
  boot() {
    this.load();
    if (Engine.setQuotaUntil && this.state.quotaUntil) Engine.setQuotaUntil(this.state.quotaUntil);
    document.documentElement.dataset.accent = this.state.accent || 'violet';
    this.applyLang();
    this.initOnboarding();
    this.initAuth();
    this.initLock();
    this.migrateCards();
    this.renderHome();
    this.renderSettings();

    // global click delegation for data-go
    document.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) { this.go(go.dataset.go); return; }
      const hint = e.target.closest('[data-hint]');
      if (hint) { this.sendChat(hint.dataset.hint); return; }
      const tg = e.target.closest('[data-toggle-task]');
      if (tg) { this.toggleTask(tg.dataset.toggleTask); return; }
      const del = e.target.closest('[data-del-task]');
      if (del) { this.deleteTask(del.dataset.delTask); return; }
      const day = e.target.closest('[data-day]');
      if (day) { this.selectedDay = day.dataset.day; this.renderPlanner(); return; }
      const cardsBtn = e.target.closest('[data-cards]');
      if (cardsBtn) { this.openDeckFor(cardsBtn.dataset.cards); return; }
      const dRev = e.target.closest('[data-deck-review]');
      if (dRev) { this.startReview('deck', dRev.dataset.deckReview); return; }
      const dAdd = e.target.closest('[data-deck-add]');
      if (dAdd) { this.cardsFromDoc(dAdd.dataset.deckAdd); this.renderDeck(); return; }
      const lib = e.target.closest('[data-lib]');
      if (lib) { this.openLibraryItem(lib.dataset.lib); return; }
      const back = e.target.closest('[data-back]');
      if (back) { this.back(); return; }
    });

    // tabs
    this.$$('.tab').forEach((t) => t.addEventListener('click', () => this.go(t.dataset.tab)));

    // wiring
    const on = (sel, ev, fn) => { const e = this.$(sel); if (e) e.addEventListener(ev, fn); };
    on('#obNext', 'click', () => this.obNext());
    on('#obSkip', 'click', () => this.go('auth'));
    on('#authGo', 'click', () => this.finishAuth());
    on('#authGuest', 'click', () => this.guest());
    on('#homeLang', 'click', () => this.setLang(this.state.lang === 'ar' ? 'en' : 'ar'));
    on('#homeAvatar', 'click', () => this.go('profile'));
    on('#homeToStudy', 'click', () => this.go('study'));
    on('#startStudy', 'click', () => this.startReview());
    on('#homeToPlanner', 'click', () => this.go('planner'));
    on('#planAdd', 'click', () => this.openTaskSheet(this.selectedDay));
    on('#taskSave', 'click', () => this.saveTask());
    on('#examCard', 'click', () => this.openExamSheet());
    on('#setExam', 'click', () => this.openExamSheet());
    on('#clearExam', 'click', () => this.clearExam());
    on('#examSave', 'click', () => this.saveExam());
    on('#examCancel', 'click', () => this.closeExamSheet());
    on('#examBackdrop', 'click', () => this.closeExamSheet());
    on('#taskCancel', 'click', () => this.closeTaskSheet());
    on('#sheetBackdrop', 'click', () => this.closeTaskSheet());
    on('#focusToggle', 'click', () => this.toggleFocus());
    on('#focusReset', 'click', () => this.resetFocus());
    on('#rowSettings', 'click', () => this.go('settings'));
    on('#profEdit', 'click', () => this.go('settings'));
    on('#rowAbout', 'click', () => this.go('about'));
    on('#rowLang', 'click', () => this.setLang(this.state.lang === 'ar' ? 'en' : 'ar'));
    on('#setKeySave', 'click', () => this.saveKey());
    on('#setKeyTest', 'click', () => this.testKey());
    on('#setKeyClear', 'click', () => { this.$('#setKey').value = ''; this.saveKey(); });
    on('#setKeyEye', 'click', () => {
      const i = this.$('#setKey');
      i.type = i.type === 'password' ? 'text' : 'password';
    });
    on('#setProfileSave', 'click', () => {
      this.state.profile.name = (this.$('#setName').value || '').trim();
      this.state.profile.email = (this.$('#setEmail').value || '').trim();
      this.save();
      this.toast(this.t('set.saved'));
      this.renderProfile();
    });
    on('#setExport', 'click', () => this.exportData());
    on('#setWipe', 'click', () => this.wipe());
    const setLang = this.$('#setLang');
    if (setLang) setLang.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (b) this.setLang(b.dataset.v);
    });
    on('#chatClear', 'click', () => this.clearChat());
    on('#chatSend', 'click', () => this.sendChat());
    const ci = this.$('#chatInput');
    if (ci) {
      ci.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.sendChat(); }
      });
      ci.addEventListener('input', () => {
        ci.style.height = 'auto';
        ci.style.height = Math.min(120, ci.scrollHeight) + 'px';
      });
    }

    window.addEventListener('popstate', () => {
      const r = this.fromHash();
      if (r) this.go(r, { hash: false });
    });

    // PWA: offline shell + installability
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').then((reg) => {
          reg.addEventListener('updatefound', () => {
            const w = reg.installing;
            if (!w) return;
            w.addEventListener('statechange', () => {
              if (w.state === 'installed' && navigator.serviceWorker.controller) {
                this.toast(this.state.lang === 'ar' ? 'نسخة جديدة جاهزة — اقفل التطبيق وافتحه' : 'New version ready — reopen the app', 3500);
              }
            });
          });
        }).catch(() => { /* offline support unavailable */ });
      });
    }

    // first route
    const start = this.fromHash();
    const bootDelay = (this.state.profile.onboarded && !this.state.profile.pin) ? 650 : 1250;
    setTimeout(() => {
      if (!this.state.profile.onboarded) {
        this.go(start && start !== 'home' ? start : 'onboarding', { hash: false });
      } else if (this.state.profile.pin) {
        this.go('lock', { hash: false });
      } else {
        this.go(start || 'home', { hash: false });
      }
    }, bootDelay);
  },

  back() {
    if (history.length > 1) history.back();
    else this.go('home');
  }
};

document.addEventListener('DOMContentLoaded', () => App.boot());

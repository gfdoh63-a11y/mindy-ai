/* ═══════════════════════════════════════════════════════════
   MINDY AI — feature screens: summarizer, study assistant,
   quiz, translator. Shares App's state and helpers.
   ═══════════════════════════════════════════════════════════ */

const Tools = {
  sum: { size: 'mid', fileName: null, docText: '', result: null },
  quiz: { phase: 'setup', qs: [], i: 0, answers: [], selected: null, done: false },
  tutor: { cards: [], idx: 0, flipped: false },
  review: { queue: [], total: 0, flipped: false, firstRight: 0, firstWrong: 0, active: false },
  tr: { from: null },

  /* ───────── shared render helpers ───────── */
  block(titleKey, icon, inner, extra) {
    return `<section class="block ${extra || ''}">
      <h4><svg class="ic"><use href="#${icon}"/></svg>${App.esc(App.t(titleKey))}</h4>${inner}</section>`;
  },

  chips(pairs) {
    return `<div class="stats-chips">${pairs.map((p) => `<span>${App.esc(p)}</span>`).join('')}</div>`;
  },

  /* ───────── summarizer ───────── */
  initSum() {
    const file = App.$('#sumFile');
    const pick = App.$('#sumPick');
    const dz = App.$('#sumDrop');
    if (pick && file) pick.addEventListener('click', (e) => { e.stopPropagation(); file.click(); });
    if (dz && file) dz.addEventListener('click', () => file.click());
    if (file) file.addEventListener('change', () => { if (file.files[0]) this.readInto(file.files[0]); });

    if (dz) {
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => {
        e.preventDefault(); dz.classList.add('drag');
      }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => {
        e.preventDefault(); dz.classList.remove('drag');
        if (ev === 'drop' && e.dataTransfer.files[0]) this.readInto(e.dataTransfer.files[0]);
      }));
    }
    const clear = App.$('#sumFileClear');
    if (clear) clear.addEventListener('click', () => {
      this.sum.fileName = null;
      this.sum.docText = '';
      App.$('#sumFileChip').hidden = true;
      if (file) file.value = '';
    });

    const len = App.$('#sumLen');
    if (len) len.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      App.$$('#sumLen button').forEach((x) => x.classList.toggle('on', x === b));
      this.sum.size = b.dataset.v;
    });

    const run = App.$('#sumRun');
    if (run) run.addEventListener('click', () => this.runSum());
  },

  async readInto(f) {
    const btn = App.$('#sumRun');
    try {
      if (btn) btn.disabled = true;
      const res = await Engine.readFile(f);
      this.sum.fileName = res.name;
      this.sum.docText = res.text;
      const ta = App.$('#sumText');
      if (ta && !ta.value.trim()) ta.value = res.text.slice(0, 20000);
      const chip = App.$('#sumFileChip');
      const nm = App.$('#sumFileName');
      if (chip && nm) { nm.textContent = res.name; chip.hidden = false; }
      App.state.lastDoc = { name: res.name, text: res.text };
      App.save();
      App.toast(App.t('toast.fileRead', { n: App.n(Engine.words(res.text).length) }));
    } catch (e) {
      const map = {
        'pdf-empty': 'toast.pdfScanned',
        'pdf-bad': 'toast.pdfBad',
        'pdf-font': 'toast.pdfFont',
        'docx-empty': 'toast.docxFail',
        'bad-type': 'toast.typeBad',
        'too-big': 'toast.tooBig',
        'no-inflate': 'toast.pdfBad'
      };
      App.toast(App.t(map[e.message] || 'toast.fileFail'), 3400);
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  async runSum() {
    const ta = App.$('#sumText');
    const text = ((ta && ta.value) || this.sum.docText || '').trim();
    if (text.length < 120) { App.toast(App.t('sum.empty')); return; }
    const out = App.$('#sumOut');
    const btn = App.$('#sumRun');
    if (btn) btn.disabled = true;
    if (out) { out.hidden = false; out.innerHTML = `<div class="block"><p class="muted">${App.esc(App.t('sum.working'))}</p></div>`; }
    await new Promise((r) => setTimeout(r, 30));

    const r = Engine.summarize(text, this.sum.size);
    if (!r) { App.toast(App.t('sum.empty')); if (btn) btn.disabled = false; return; }
    this.sum.result = r;
    App.state.stats.summaries = (App.state.stats.summaries || 0) + 1;
    App.bump('summaries', 1);
    App.save();

    const hasKey = !!App.key();
    if (out) {
      out.innerHTML =
        this.chips([
          App.n(r.stats.words) + ' ' + App.t('common.words'),
          App.n(r.stats.sentences) + ' ' + App.t('common.sentences'),
          App.t('sum.reading') + ': ' + App.n(r.stats.readMin) + ' ' + App.t('common.min'),
          App.pctText(r.stats.compression) + ' ' + App.t('sum.compression')
        ]) +
        this.block('sum.summary', 'i-sparkle',
          `<p id="sumTextOut">${App.esc(r.summary)}</p>`, '') +
        this.block('sum.points', 'i-check',
          `<ul class="points">${r.points.map((p) => `<li>${App.esc(p)}</li>`).join('')}</ul>`) +
        this.block('sum.terms', 'i-quote',
          `<div class="terms">${r.terms.map((t) => `<span>${App.esc(t.w)} · ${App.n(t.c)}</span>`).join('')}</div>`) +
        `<div class="block-actions">
          <button class="btn btn-primary" type="button" data-sum="cards"><svg class="ic"><use href="#i-book"/></svg>${App.esc(App.t('sum.toCards'))}</button>
          <button class="btn btn-soft" type="button" data-sum="copy"><svg class="ic"><use href="#i-copy"/></svg>${App.esc(App.t('sum.copy'))}</button>
          <button class="btn btn-soft" type="button" data-sum="quiz"><svg class="ic"><use href="#i-quiz"/></svg>${App.esc(App.t('sum.toQuiz'))}</button>
          <button class="btn btn-soft" type="button" data-sum="save"><svg class="ic"><use href="#i-download"/></svg>${App.esc(App.t('sum.toLib'))}</button>
        </div>` +
        (hasKey ? `<button class="btn btn-ghost btn-block" type="button" data-sum="gemini"><svg class="ic"><use href="#i-sparkle"/></svg>${App.esc(App.t('sum.geminiOn'))}</button>` : '');
    }
    if (btn) btn.disabled = false;
  },

  async geminiSummary() {
    const text = ((App.$('#sumText') && App.$('#sumText').value) || this.sum.docText || '').trim();
    if (!App.key()) { App.toast(App.t('toast.needKey')); return; }
    const out = App.$('#sumOut');
    const body = out && out.querySelector('#sumTextOut');
    if (body) body.textContent = App.t('sum.working');
    const sys = App.state.lang === 'ar'
      ? 'أنت مساعد مذاكرة. لخّص النص في نقاط واضحة بالعربي المصري البسيط، من غير مقدمات.'
      : 'You are a study assistant. Summarise the text in clear bullet points, no preamble.';
    const cacheKey = 'sum:' + text.length + ':' + text.slice(0, 120);
    App.state.aiCache = App.state.aiCache || {};
    if (App.state.aiCache[cacheKey] && body) {
      body.textContent = App.state.aiCache[cacheKey];
      return;
    }
    try {
      const r = await Engine.geminiCall(App.key(),
        (App.state.lang === 'ar' ? 'لخّص النص ده:\n\n' : 'Summarise this text:\n\n') + text.slice(0, 14000), sys);
      App.state.aiCache[cacheKey] = r.text;
      const ks = Object.keys(App.state.aiCache);
      if (ks.length > 15) delete App.state.aiCache[ks[0]];
      App.save();
      if (body) body.textContent = r.text;
      const h = out.querySelector('.block h4');
      if (h) h.innerHTML = `<svg class="ic"><use href="#i-sparkle"/></svg>${App.esc(App.t('sum.gemini'))} · ${App.esc(r.model)}`;
    } catch (e) {
      let msg;
      if (e.kind === 'quota') {
        App.state.quotaUntil = Engine.quotaUntil();
        App.save();
        msg = App.t('ai.quota');
      } else if (e.kind === 'key') {
        msg = App.t('set.keyBad');
      } else {
        msg = App.t('ai.offline');
      }
      if (body) body.textContent = msg;
      App.toast(msg, 3200);
    }
  },

  sumAction(kind) {
    const r = this.sum.result;
    if (!r) return;
    if (kind === 'copy') {
      const txt = r.summary;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => App.toast(App.t('toast.copied'))).catch(() => App.toast(App.t('toast.fileFail')));
      } else {
        const ta = document.createElement('textarea');
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); App.toast(App.t('toast.copied')); } catch (e) { App.toast(App.t('toast.fileFail')); }
        ta.remove();
      }
    }
    if (kind === 'quiz') {
      const text = ((App.$('#sumText') && App.$('#sumText').value) || this.sum.docText || '').trim();
      App.$('#quizText').value = text.slice(0, 20000);
      this.quiz.phase = 'setup';
      App.go('quiz');
    }
    if (kind === 'cards') {
      const text = ((App.$('#sumText') && App.$('#sumText').value) || this.sum.docText || '').trim();
      if (!text) { App.toast(App.t('quiz.needText')); return; }
      const name = (this.sum.fileName || (App.state.lang === 'ar' ? 'نص ملصق' : 'Pasted text')).slice(0, 60);
      let doc = App.state.library.find((d) => d.name === name && d.text === text.slice(0, 60000));
      if (!doc) {
        doc = {
          id: 'd' + Date.now().toString(36),
          name,
          text: text.slice(0, 60000),
          words: Engine.words(text).length,
          date: App.today()
        };
        App.state.library.unshift(doc);
        App.state.library = App.state.library.slice(0, 20);
        App.save();
      }
      App.openDeckFor(doc.id);
      return;
    }
    if (kind === 'save') {
      const text = ((App.$('#sumText') && App.$('#sumText').value) || this.sum.docText || '').trim();
      const name = this.sum.fileName || (App.state.lang === 'ar' ? 'نص ملصق' : 'Pasted text');
      App.state.library.unshift({
        id: 'd' + Date.now().toString(36),
        name: name.slice(0, 60),
        text: text.slice(0, 60000),
        words: Engine.words(text).length,
        date: App.today()
      });
      App.state.library = App.state.library.slice(0, 20);
      App.save();
      App.toast(App.t('sum.saved'));
    }
    if (kind === 'gemini') this.geminiSummary();
  },

  /* ───────── study assistant ───────── */
  initTutor() {
    const run = App.$('#tutorRun');
    if (run) run.addEventListener('click', () => this.runTutor());
    const out = App.$('#tutorOut');
    if (out) out.addEventListener('click', (e) => {
      const flip = e.target.closest('[data-flip]');
      if (flip) { this.flipCard(); return; }
      const nav = e.target.closest('[data-card-nav]');
      if (nav) { this.cardNav(+nav.dataset.cardNav); return; }
      const q = e.target.closest('[data-tutor-quiz]');
      if (q) {
        App.$('#quizText').value = (App.$('#tutorText').value || '').trim();
        this.quiz.phase = 'setup';
        App.go('quiz');
      }
    });
  },

  runTutor() {
    const text = (App.$('#tutorText').value || '').trim();
    if (Engine.sentences(text).length < 6) { App.toast(App.t('tutor.needMore'), 3000); return; }
    const pack = Engine.studyPack(text);
    if (!pack) { App.toast(App.t('tutor.empty')); return; }
    this.tutor = { cards: pack.cards, idx: 0, flipped: false };
    const out = App.$('#tutorOut');
    out.hidden = false;
    out.innerHTML =
      this.block('sum.points', 'i-check',
        `<ul class="points">${pack.points.slice(0, 5).map((p) => `<li>${App.esc(p)}</li>`).join('')}</ul>`) +
      this.block('sum.terms', 'i-quote',
        `<div class="terms">${pack.terms.map((t) => `<span>${App.esc(t.w)}</span>`).join('')}</div>`) +
      this.block('tutor.cards', 'i-book', `<div id="flashWrap"></div>`) +
      `<button class="btn btn-primary btn-block" type="button" data-tutor-quiz><svg class="ic"><use href="#i-quiz"/></svg>${App.esc(App.t('tutor.quiz'))}</button>`;
    this.renderCard();
    const added = App.addCards(pack.cards, this.sum.fileName || (App.state.lang === 'ar' ? 'حزمة مذاكرة' : 'Study pack'));
    if (added > 0) App.toast(App.t('review.added', { n: App.cardsWord(added) }));
  },

  startReview(mode, deck) {
    let cards = App.dueCards();
    if (deck) {
      cards = cards.filter((c) => (c.deck || '') === deck);
      if (!cards.length) {
        const any = App.state.cards.filter((c) => (c.deck || '') === deck);
        cards = any.sort((a, b) => ((a.due || '') < (b.due || '') ? -1 : 1)).slice(0, 12);
        if (cards.length) App.toast(App.t('review.nothingDue'), 2400);
      }
      if (!cards.length) { App.toast(App.t('review.none')); return; }
      const pick = Engine.shuffle(cards).slice(0, 20);
      this.review = { queue: pick, total: pick.length, flipped: false, firstRight: 0, firstWrong: 0, active: true };
      App.go('review');
      return;
    }
    if (!cards.length) {
      if (!App.state.cards.length) {
        App.toast(App.t('review.empty'), 2600);
        App.go('summarize');
        return;
      }
      cards = App.state.cards.slice().sort((a, b) => ((a.due || '') < (b.due || '') ? -1 : 1)).slice(0, 12);
      App.toast(App.t('review.nothingDue'), 2400);
    }
    if (mode === 'wrong') cards = App.state.cards.filter((c) => (c.box || 0) === 0 && (c.wrong || 0) > 0);
    if (!cards.length) { App.toast(App.t('review.none')); return; }
    const picked = mode === 'wrong' ? Engine.shuffle(cards).slice(0, 20) : App.sessionCards().cards;
    this.review = { queue: picked, total: picked.length, flipped: false, firstRight: 0, firstWrong: 0, active: true };
    App.go('review');
  },

  renderCard() {
    const wrap = App.$('#flashWrap');
    if (!wrap) return;
    const c = this.tutor.cards[this.tutor.idx];
    if (!c) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = `
      <div class="cards-wrap">
        <div class="flash ${this.tutor.flipped ? 'flipped' : ''}" data-flip="1">
          <div class="flash-inner">
            <div class="flash-face flash-front"><b>${App.esc(c.front)}</b><small>${App.esc(App.t('tutor.flip'))}</small></div>
            <div class="flash-face flash-back"><p>${App.esc(c.back)}</p></div>
          </div>
        </div>
        <div class="flash-nav">
          <button class="icon-btn" type="button" data-card-nav="-1" aria-label="prev"><svg class="ic" style="transform:scaleX(${App.state.lang === 'ar' ? '-1' : '1'})"><use href="#i-back"/></svg></button>
          <span>${App.esc(App.t('tutor.cardOf', { a: App.n(this.tutor.idx + 1), b: App.n(this.tutor.cards.length) }))}</span>
          <button class="icon-btn" type="button" data-card-nav="1" aria-label="next"><svg class="ic" style="transform:scaleX(${App.state.lang === 'ar' ? '-1' : '1'}) rotate(180deg)"><use href="#i-back"/></svg></button>
        </div>
      </div>`;
  },

  flipCard() {
    this.tutor.flipped = !this.tutor.flipped;
    const el = App.$('.flash');
    if (el) el.classList.toggle('flipped', this.tutor.flipped);
  },

  cardNav(d) {
    const n = this.tutor.cards.length;
    if (!n) return;
    this.tutor.idx = (this.tutor.idx + d + n) % n;
    this.tutor.flipped = false;
    this.renderCard();
  },


  renderReview() {
    const body = App.$('#rvBody');
    if (!body) return;
    const r = this.review;
    if (!r.active) { this.startReview(); return; }

    if (!r.queue.length) {
      const total = r.firstRight + r.firstWrong;
      App.$('#rvProg').style.width = '100%';
      App.$('#rvCount').textContent = '';
      body.innerHTML = `<div class="rv-sum">
        <div class="rv-sum-top">
          <div class="big">${App.f(total ? Math.round((r.firstRight / total) * 100) : 0)}%</div>
          <p class="sum-count">${App.f(r.firstRight)} ${App.esc(App.t('review.rightN'))} ${App.esc(App.t('review.of', { n: App.f(total) }))}</p>
          <b>${App.esc(App.t('review.done'))}</b>
          <div class="pair">
            <div><b style="color:var(--ok)">${App.f(r.firstRight)}</b><span>${App.esc(App.t('review.rightN'))}</span></div>
            <div><b style="color:var(--bad)">${App.f(r.firstWrong)}</b><span>${App.esc(App.t('review.wrongN'))}</span></div>
          </div>
          <p class="tiny muted" style="max-width:300px">${App.esc(App.t('review.backTomorrow'))}</p>
        </div>
        <div class="rv-sum-actions">
          <button class="btn btn-primary btn-block" type="button" data-rv="home">${App.esc(App.t('common.done'))}</button>
          ${r.firstWrong ? `<button class="btn btn-soft btn-block" type="button" data-rv="again">${App.esc(App.t('review.wrong'))} · ${App.n(r.firstWrong)}</button>` : ''}
        </div>
      </div>`;
      return;
    }

    const card = r.queue[0];
    const doneCount = r.total - r.queue.length;
    App.$('#rvProg').style.width = Math.round((doneCount / Math.max(1, r.total)) * 100) + '%';
    App.$('#rvCount').textContent = App.t('review.counter', { a: App.f(doneCount + 1), b: App.f(r.total) });

    body.innerHTML = `
      <div class="rv-card ${r.flipped ? 'flipped' : ''}" data-rvflip="1">
        <div class="rv-inner">
          <div class="rv-face rv-front" dir="${App.state.lang === 'ar' ? 'rtl' : 'ltr'}">
            <b>${App.esc(card.front)}</b>
            <small>${App.esc(App.t('review.flip'))}</small>
          </div>
          <div class="rv-face rv-back" dir="${App.state.lang === 'ar' ? 'rtl' : 'ltr'}">
            <b class="rv-ans">${App.esc(card.back)}</b>
            ${card.ctx ? `<p class="rv-ctx">${App.esc(card.ctx)}</p>` : ''}
          </div>
        </div>
      </div>
      <div class="rv-meta">
        <span>${App.esc(card.deck || '')}</span>
        <span>${App.esc(App.t('review.left', { n: App.n(r.queue.length) }))}</span>
      </div>
      <div class="rv-actions">
        <button class="btn btn-right" type="button" data-rv="right" ${r.flipped ? '' : 'disabled'}>${App.esc(App.t('review.right'))}</button>
        <button class="btn btn-wrong" type="button" data-rv="wrong" ${r.flipped ? '' : 'disabled'}>${App.esc(App.t('review.wrong'))}</button>
      </div>`;
  },

  flipReview() {
    this.review.flipped = true;
    this.renderReview();
  },

  gradeReview(ok) {
    const r = this.review;
    const card = r.queue[0];
    if (!card || !r.flipped) return;
    card.seen = (card.seen || 0) + 1;
    if (ok) {
      if (card.lapsed) {
        // he missed it this session: send it back tomorrow, do not jump ahead
        card.box = 0;
        card.due = App.addDays(App.today(), App.INTERVALS[0]);
        card.lapsed = false;
      } else {
        card.box = Math.min((card.box || 0) + 1, App.INTERVALS.length - 1);
        card.due = App.addDays(App.today(), App.INTERVALS[card.box]);
      }
      if (card.seen === 1) r.firstRight++;
      r.queue.shift();
    } else {
      card.box = 0;
      card.due = App.today();
      card.lapsed = true;
      card.wrong = (card.wrong || 0) + 1;
      if (card.seen === 1) r.firstWrong++;
      r.queue.shift();
      r.queue.push(card);
    }
    App.save();
    r.flipped = false;
    this.renderReview();
    App.renderHome();
  },

  reviewAction(kind) {
    if (kind === 'flip') return this.flipReview();
    if (kind === 'right') return this.gradeReview(true);
    if (kind === 'wrong') return this.gradeReview(false);
    if (kind === 'home') { this.review.active = false; return App.go('home'); }
    if (kind === 'again') return this.startReview('wrong');
  },

  /* ───────── quiz ───────── */
  initQuiz() {
    const count = App.$('#quizCount');
    if (count) count.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      App.$$('#quizCount button').forEach((x) => x.classList.toggle('on', x === b));
      this.quizCount = +b.dataset.v;
    });
    const run = App.$('#quizRun');
    if (run) run.addEventListener('click', () => this.startQuiz());
    const next = App.$('#quizNext');
    if (next) next.addEventListener('click', () => this.nextQuestion());
    const useLast = App.$('#quizUseLast');
    if (useLast) useLast.addEventListener('click', () => {
      if (App.state.lastDoc) {
        App.$('#quizText').value = App.state.lastDoc.text.slice(0, 20000);
        App.toast(App.t('toast.fileRead', { n: App.n(Engine.words(App.state.lastDoc.text).length) }));
      }
    });
    const body = App.$('#quizBody');
    if (body) body.addEventListener('click', (e) => {
      const doc = e.target.closest('[data-doc]');
      if (doc) { this.startFromDoc(doc.dataset.doc); return; }
      const opt = e.target.closest('[data-opt]');
      if (opt) { this.pickOption(+opt.dataset.opt); return; }
      const retry = e.target.closest('[data-quiz-retry]');
      if (retry) { this.quiz.phase = 'setup'; this.renderQuiz(); return; }
    });
    const body2 = App.$('#quizBody');
    if (body2) body2.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.id === 'qInput') { e.preventDefault(); this.submitBlank(); }
    });
  },

  quizCount: 8,

  startQuiz(explicit) {
    const text = (typeof explicit === 'string' ? explicit : (App.$('#quizText').value || '')).trim();
    if (Engine.sentences(text).length < 4) { App.toast(App.t('quiz.needText'), 3000); return; }
    const qs = Engine.makeQuiz(text, this.quizCount);
    if (!qs) { App.toast(App.t('quiz.needText'), 3000); return; }
    this.quiz = { phase: 'play', qs, i: 0, answers: [], selected: null, done: false, text };
    App.state.stats.quizzes = (App.state.stats.quizzes || 0) + 1;
    App.bump('quizzes', 1);
    App.save();
    this.renderQuiz();
  },

  renderMaterial() {
    const list = App.$('#quizDocList');
    if (!list) return;
    const lib = App.state.library || [];
    if (!lib.length) {
      list.innerHTML = `<p class="tiny muted" style="margin-bottom:10px">${App.esc(App.t('exam.noMaterial'))}</p>
        <button class="btn btn-soft btn-block" type="button" data-go="summarize">${App.esc(App.t('exam.goSummarize'))}</button>`;
      return;
    }
    list.innerHTML = lib.slice(0, 6).map((d) => `
      <button class="doc-btn" type="button" data-doc="${d.id}">
        <svg class="ic"><use href="#i-file"/></svg>
        <div><b>${App.esc(d.name)}</b><small>${App.n(d.words)} ${App.esc(App.t('exam.words'))} · ${App.esc(d.date)}</small></div>
        <svg class="ic chev"><use href="#i-chevron"/></svg>
      </button>`).join('');
  },

  startFromDoc(id) {
    const doc = (App.state.library || []).find((d) => d.id === id);
    if (!doc || !doc.text) { App.toast(App.t('quiz.needText')); return; }
    App.$('#quizText').value = doc.text.slice(0, 20000);
    App.state.lastDoc = { name: doc.name, text: doc.text };
    App.save();
    this.startQuiz(doc.text);
  },

  renderQuiz() {
    this.renderMaterial();
    const setup = App.$('#quizSetup');
    const play = App.$('#quizPlay');
    const result = App.$('#quizResult');
    if (!setup || !play || !result) return;

    const useLast = App.$('#quizUseLast');
    if (useLast) useLast.hidden = !App.state.lastDoc;

    if (this.quiz.phase === 'setup') {
      setup.hidden = false; play.hidden = true; result.hidden = true;
      return;
    }
    if (this.quiz.phase === 'result') {
      setup.hidden = true; play.hidden = true; result.hidden = false;
      this.renderResult();
      return;
    }

    setup.hidden = true; play.hidden = false; result.hidden = true;
    const q = this.quiz.qs[this.quiz.i];
    if (!q) return;
    const total = this.quiz.qs.length;
    App.$('#quizProg').style.width = Math.round(((this.quiz.i) / total) * 100) + '%';
    App.$('#quizCounter').textContent = App.t('quiz.counter', { a: App.f(this.quiz.i + 1), b: App.f(total) });
    const nextBtn = App.$('#quizNext');
    nextBtn.textContent = this.quiz.i === total - 1 ? App.t('quiz.finish') : App.t('quiz.next');
    nextBtn.disabled = this.quiz.selected === null;

    const typeLabel = App.t('quiz.type.' + q.type);
    let inner = `<div class="q-type">${App.esc(typeLabel)}</div>
      <div class="q-text" dir="auto">${App.esc(q.prompt).replace(/____/g, '<u>____</u>')}</div>`;

    if (q.type === 'mcq') {
      inner += `<div class="q-opts">${q.options.map((o, k) => `
        <button class="q-opt ${this.quiz.selected === k ? 'sel' : ''}" type="button" data-opt="${k}">
          <span class="marker">${App.esc(String.fromCharCode(65 + k))}</span><span dir="auto">${App.esc(o)}</span>
        </button>`).join('')}</div>`;
    } else if (q.type === 'tf') {
      inner += `<div class="q-opts">
        <button class="q-opt ${this.quiz.selected === 1 ? 'sel' : ''}" type="button" data-opt="1">
          <span class="marker">✓</span><span>${App.esc(App.t('quiz.true'))}</span></button>
        <button class="q-opt ${this.quiz.selected === 0 ? 'sel' : ''}" type="button" data-opt="0">
          <span class="marker">✕</span><span>${App.esc(App.t('quiz.false'))}</span></button>
      </div>`;
    } else {
      inner += `<div class="q-input"><input id="qInput" type="text" autocomplete="off"
        placeholder="${App.esc(App.t('quiz.blankPh'))}" value="${App.esc(this.quiz.selected || '')}"></div>`;
    }
    App.$('#qCard').innerHTML = inner;
    const inp = App.$('#qInput');
    if (inp) {
      inp.addEventListener('input', () => {
        this.quiz.selected = inp.value;
        nextBtn.disabled = !inp.value.trim();
      });
      inp.focus();
    }
  },

  pickOption(k) {
    this.quiz.selected = k;
    App.$$('.q-opt').forEach((b, i) => b.classList.toggle('sel', i === k));
    const nextBtn = App.$('#quizNext');
    if (nextBtn) nextBtn.disabled = false;
  },

  submitBlank() {
    const inp = App.$('#qInput');
    if (!inp) return;
    this.quiz.selected = inp.value;
    this.nextQuestion();
  },

  nextQuestion() {
    const q = this.quiz.qs[this.quiz.i];
    if (!q) return;
    const sel = this.quiz.selected;
    if (sel === null || sel === '') { App.toast(App.t('quiz.pick')); return; }

    let ok = false;
    if (q.type === 'mcq') ok = sel === q.answer;
    else if (q.type === 'tf') ok = (sel === 1) === q.answer;
    else ok = Engine.norm(sel) === Engine.norm(q.answerText) || Engine.norm(q.answerText).includes(Engine.norm(sel));

    this.quiz.answers.push({ q, ok, given: q.type === 'blank' ? sel : (q.type === 'tf' ? (sel === 1 ? App.t('quiz.true') : App.t('quiz.false')) : q.options[sel]) });
    this.quiz.selected = null;

    if (this.quiz.i >= this.quiz.qs.length - 1) {
      this.quiz.phase = 'result';
      this.renderQuiz();
      return;
    }
    this.quiz.i++;
    this.renderQuiz();
  },

  renderResult() {
    const total = this.quiz.answers.length;
    const right = this.quiz.answers.filter((a) => a.ok).length;
    const pct = total ? Math.round((right / total) * 100) : 0;
    const msg = pct >= 80 ? 'quiz.great' : pct >= 50 ? 'quiz.good' : 'quiz.keep';
    const circ = 339;
    const dash = circ - (circ * pct) / 100;
    const html = `
      <div class="score-ring">
        <svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="54"/><circle class="fg" cx="60" cy="60" r="54" style="stroke-dasharray:${circ};stroke-dashoffset:${dash}"/></svg>
        <b>${App.pctText(pct)}</b><small>${App.esc(App.t('quiz.of', { n: App.n(total) }))}</small>
      </div>
      <p class="center" style="margin-bottom:16px">${App.esc(App.t(msg))}</p>
      <h3 style="margin:18px 0 10px">${App.esc(App.t('quiz.review'))}</h3>
      <div class="review">
        ${this.quiz.answers.map((a, i) => `
          <div class="review-row">
            <div class="rr-q" dir="auto">${App.n(i + 1)}. ${App.esc(a.q.prompt)}</div>
            <div class="${a.ok ? 'rr-a' : 'rr-w'}">${App.esc(String(a.given))}</div>
            ${a.ok ? '' : `<div class="rr-a">${App.esc(App.t('quiz.answerWas', { a: a.q.answerText === 'true' ? App.t('quiz.true') : a.q.answerText === 'false' ? App.t('quiz.false') : a.q.answerText }))}</div>`}
            ${a.q.source ? `<div class="rr-why" dir="auto">${App.esc(App.t('quiz.why'))} ${App.esc(a.q.source)}</div>` : ''}
          </div>`).join('')}
      </div>
      <button class="btn btn-primary btn-block" type="button" data-quiz-retry style="margin-top:16px">
        <svg class="ic"><use href="#i-quiz"/></svg>${App.esc(App.t('quiz.again'))}</button>`;
    App.$('#quizResult').innerHTML = html;
  },

  /* ───────── translate ───────── */
  initTr() {
    const run = App.$('#trRun');
    if (run) run.addEventListener('click', () => this.runTr());
    const swap = App.$('#trSwap');
    if (swap) swap.addEventListener('click', () => {
      const out = App.$('#trOut');
      const res = out && out.querySelector('.tr-out-text');
      if (res) {
        App.$('#trInput').value = res.textContent;
        out.hidden = true;
      }
      this.tr.from = this.tr.from === 'ar' ? 'en' : 'ar';
      this.paintTrLangs();
    });
    const speak = App.$('#trSpeakIn');
    if (speak) speak.addEventListener('click', () => {
      const txt = (App.$('#trInput').value || '').trim();
      if (txt) this.speak(txt);
    });
    const out = App.$('#trOut');
    if (out) out.addEventListener('click', (e) => {
      if (e.target.closest('[data-speak-out]')) {
        const t = out.querySelector('.tr-out-text');
        if (t) this.speak(t.textContent);
      }
      if (e.target.closest('[data-copy-out]')) {
        const t = out.querySelector('.tr-out-text');
        if (t && navigator.clipboard) navigator.clipboard.writeText(t.textContent).then(() => App.toast(App.t('toast.copied')));
      }
    });
  },

  paintTrLangs() {
    const from = this.tr.from || (App.state.lang === 'ar' ? 'ar' : 'en');
    App.$('#trFrom').textContent = from === 'ar' ? App.t('tr.ar') : App.t('tr.en');
    App.$('#trTo').textContent = from === 'ar' ? App.t('tr.en') : App.t('tr.ar');
  },

  async runTr() {
    const text = (App.$('#trInput').value || '').trim();
    if (!text) { App.toast(App.t('tr.empty')); return; }
    const from = this.tr.from || Engine.detectLang(text);
    this.tr.from = from;
    this.paintTrLangs();
    const to = from === 'ar' ? 'en' : 'ar';
    const out = App.$('#trOut');
    const btn = App.$('#trRun');
    if (btn) btn.disabled = true;
    out.hidden = false;
    out.innerHTML = `<div class="block"><p class="muted">${App.esc(App.t('common.loading'))}</p></div>`;

    let html = '';
    let online = null;
    if (navigator.onLine) {
      try { online = await Engine.translateOnline(text, from, to); } catch (e) { online = null; }
    }
    const local = Engine.translateOffline(text, from);

    if (online) {
      html = `<section class="block">
        <span class="tr-src-badge">${App.esc(App.t('tr.online'))}</span>
        <p class="tr-out-text" dir="${to === 'en' ? 'ltr' : 'rtl'}">${App.esc(online)}</p>
        <div class="block-actions" style="margin-top:12px">
          <button class="btn btn-soft" type="button" data-copy-out><svg class="ic"><use href="#i-copy"/></svg>${App.esc(App.t('common.copy'))}</button>
          <button class="btn btn-soft" type="button" data-speak-out><svg class="ic"><use href="#i-speaker"/></svg>${App.esc(App.t('common.listen'))}</button>
        </div>
      </section>`;
      const hits = local.gloss.filter((g) => g.dst && g.src.length >= 3 && !Engine.isStop(String(g.src).toLowerCase())).slice(0, 8);
      if (hits.length >= 3) {
        html += this.block('tr.words', 'i-translate',
          `<div class="tr-gloss">${hits.map((g) => `<div><b>${App.esc(g.src)}</b><span>${App.esc(g.dst)}</span></div>`).join('')}</div>`);
      }
    } else {
      const note = navigator.onLine ? App.t('tr.onlineFail') : App.t('toast.netOff');
      html = `<section class="block">
        <span class="tr-src-badge">${App.esc(App.t('tr.offline'))}</span>
        <p class="tr-out-text" dir="${to === 'en' ? 'ltr' : 'rtl'}">${App.esc(local.out)}</p>
        <p class="tiny muted" style="margin-top:10px">${App.esc(App.t('tr.offlineNote', { n: App.n(Engine.dictSize()) }))}</p>
        <p class="tiny muted">${App.esc(note)}</p>
        <div class="block-actions" style="margin-top:12px">
          <button class="btn btn-soft" type="button" data-copy-out><svg class="ic"><use href="#i-copy"/></svg>${App.esc(App.t('common.copy'))}</button>
          <button class="btn btn-soft" type="button" data-speak-out><svg class="ic"><use href="#i-speaker"/></svg>${App.esc(App.t('common.listen'))}</button>
        </div>
      </section>` +
      (local.gloss.filter((g) => g.dst).length >= 3 ? this.block('tr.words', 'i-translate',
        `<div class="tr-gloss">${local.gloss.filter((g) => g.dst).slice(0, 30).map((g) => `<div><b>${App.esc(g.src)}</b><span>${App.esc(g.dst)}</span></div>`).join('')}</div>` +
        (local.missing.length ? `<p class="tiny muted" style="margin-top:10px">${App.esc(App.t('tr.missing', { n: App.n(local.missing.length) }))}</p>` : '')) : '');
    }
    out.innerHTML = html;
    if (btn) btn.disabled = false;
  },

  speak(text) {
    if (!('speechSynthesis' in window)) { App.toast(App.t('tr.noVoice')); return; }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.slice(0, 400));
      u.lang = Engine.detectLang(text) === 'ar' ? 'ar-EG' : 'en-US';
      u.rate = 0.95;
      speechSynthesis.speak(u);
    } catch (e) { App.toast(App.t('tr.noVoice')); }
  },

  /* ───────── wiring ───────── */
  init() {
    this.initSum();
    this.initTutor();
    this.initQuiz();
    this.initTr();
    this.paintTrLangs();

    const out = App.$('#sumOut');
    if (out) out.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sum]');
      if (b) this.sumAction(b.dataset.sum);
    });

    const rv = App.$('#screen-review');
    if (rv) rv.addEventListener('click', (e) => {
      const act = e.target.closest('[data-rv]');
      if (act) { e.stopPropagation(); this.reviewAction(act.dataset.rv); return; }
      if (e.target.closest('[data-rvflip]') && !this.review.flipped) this.flipReview();
    });

    App.renderQuiz = () => this.renderQuiz();
    App.renderTranslate = () => this.paintTrLangs();
    App.renderReview = () => this.renderReview();
    App.startReview = (m) => this.startReview(m);
  }
};

document.addEventListener('DOMContentLoaded', () => Tools.init());

/* ═══════════════════════════════════════════════════════════
   MINDY AI — local engine
   Everything here runs on the device. No network except the two
   explicitly online calls at the bottom (translation, Gemini).
   ═══════════════════════════════════════════════════════════ */

const Engine = (() => {

  /* ───────────── text utilities ───────────── */

  const AR_STOP = new Set(('من في على إلى عن أن إن كان كانت هذا هذه ذلك تلك التي الذي الذين مع لا ما هو هي هم كما قد كل بين بعد قبل حتى أو ثم لكن عند منذ نحو أي بعض غير حيث إذا لأن له لها به بها منه منها وقد وكان وهو وهي ولم ولن ولا وما وإلى وعلى وفي ومن هذا هذه هؤلاء أولئك اللاتي اللذان اللتين أيها أيا نحن أنا أنت أنتم إياه إياها كذلك أيضا هناك هنا الآن كذلك مثل عبر ضمن خلال دون سوى إلا أنه أنها إنه إنها كي لكي حتى لك لكم لنا لهم عليه عليها إليه إليها فيه فيها عليهما وفق حسب بلا غير بينما إذ عندما حين داخل خارج أمام خلف حول بشكل ذات ذو أثناء').split(/\s+/).filter(Boolean));

  const EN_STOP = new Set(('a an the and or but if then than that this these those of in on at to for from by with without as is are was were be been being it its it\'s they them their there here he she his her him we our you your i me my mine not no nor do does did done have has had having can could would should will shall may might must about into over under between among during before after above below up down out off again further once all any both each few more most other some such only own same so too very just also which who whom whose what when where why how').split(/\s+/).filter(Boolean));

  /* Words that carry no subject meaning — they make useless key terms,
     flashcards and quiz answers even when they are frequent. */
  const GENERIC = new Set(('عمليه العمليه موجود موجوده الموجوده طريقه حاله نتيجه جزء نوع عدد مجموعه بشكل ايضا حيث بينما خلال حسب يمكن ممكن يجب لذلك كذلك ايضا بعض جميع اكثر اقل جدا ذات ذلك هذه وهذا وهو وهي كما وقد وكان كانت يكون تكون هناك هنا الان هذا تلك الذي التي الذين ما لا ان انه أنها فيها فيه عليه عليها منه منها اليه إليها بين بعد قبل عند منذ نحو حول ضمن دون سوى غير مثل عبر مقابل أثناء أثناء الفصل الباب الوحده الوحدة المحاضره المحاضرة الدرس السؤال اسئله أسئلة المراجعه المراجعة مللي فولت متر مترا نانومتر ثانيه ثانية دقيقه دقيقة ساعه ساعة زوج زوجا نسبه نسبة testing example thing things process method result case type part group kind such also however therefore').split(/\s+/).filter(Boolean));

  const LETTER = /[\p{L}\p{N}]/u;

  /* Source bullets and numbering: "- ", "3) ", "أ) ", "• " */
  const LIST_MARK = /^(?:[-–—•*·]+\s*|\d{1,2}\s*[).\-]\s*|[\u0621-\u064A]\s*[)\-]\s*)+/;

  /* A heading is not a sentence a student can revise from. */
  const HEAD_RE = /^(?:ال)?(?:فصل|باب|وحده|وحدة|محاضره|محاضرة|درس|ملاحظات|تمارين|اسئله|أسئلة|مراجعه|مراجعة|مقدمه|مقدمة|خاتمه|خاتمة|اهداف|أهداف)(?=\s|$)/;
  const ASK_RE = /^(?:علل|اذكر|اذكرى|قارن|وضح|اشرح|احسب|عدد|عرف|عرّف|لماذا|كيف|ماذا|اكتب|حدد|صنف|بين|اذكر)(?=\s|:|$)/;

  function isHeading(s) {
    const w = words(s).length;
    if (w > 14) return false;
    if (/[:：]\s*$/.test(s)) return true;
    const t = String(s).replace(/^[^\p{L}]+/u, '');
    return HEAD_RE.test(t) && w <= 10;
  }
  function isPrompt(s) {
    const t = String(s).replace(/^[^\p{L}]+/u, '');
    if (ASK_RE.test(t)) return true;
    // a question marker further in, e.g. a heading glued to "علل: …"
    return /(?:^|\s)(?:علل|قارن|اذكر|وضح|اشرح|احسب|عدد|عرّف|لماذا|كيف|ماذا)(?=\s*:)/.test(t.slice(0, 90));
  }

  /* Words that flip a statement's meaning — used to build a false
     true/false item that still reads like Arabic, instead of a
     nonsense word swap. */
  const ANTONYMS = [
    ['يزيد', 'يقل'], ['يزداد', 'يقل'], ['يرتفع', 'ينخفض'], ['يرتفع', 'يقل'],
    ['أكبر', 'أصغر'], ['أعلى', 'أقل'], ['أعلى', 'أدنى'], ['داخل', 'خارج'],
    ['قبل', 'بعد'], ['موجب', 'سالب'], ['موجبًا', 'سالبًا'], ['سالب', 'موجب'], ['سالبًا', 'موجبًا'],
    ['سريع', 'بطيء'], ['يفتح', 'يغلق'], ['تنقبض', 'تنبسط'], ['يقوي', 'يضعف'],
    ['ينشط', 'يثبط'], ['مركزي', 'طرفي'], ['إرادي', 'لا إرادي'], ['إرادية', 'لا إرادية'],
    ['حسية', 'حركية'], ['يمتص', 'يعكس'], ['يوسع', 'يضيق'], ['يتسع', 'يضيق'],
    ['increase', 'decrease'], ['higher', 'lower'], ['before', 'after'], ['positive', 'negative'],
    ['inside', 'outside'], ['open', 'close'], ['fast', 'slow'], ['more', 'less']
  ];

  function flipSentence(sent) {
    for (const pair of ANTONYMS) {
      for (const [from, to] of [pair, [pair[1], pair[0]]]) {
        const re = new RegExp('(^|[^\\p{L}])(' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=[^\\p{L}]|$)', 'iu');
        if (re.test(sent)) return sent.replace(re, (m, pre) => pre + to);
      }
    }
    return null;
  }

  function words(text) {
    return (text.match(/[\p{L}\p{N}'’-]+/gu) || []);
  }

  function isStop(w) {
    const lw = w.toLowerCase();
    return AR_STOP.has(w) || AR_STOP.has(lw) || EN_STOP.has(lw) || w.length < 3;
  }

  function clean(text) {
    return String(text || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00AD/g, '')
      .replace(/[ \t\u00A0]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /* Sentence split that respects Arabic punctuation, decimals and
     very short fragments (which get merged into the next sentence). */
  function sentences(text) {
    const t = clean(text);
    if (!t) return [];
    const rough = t
      .replace(/([.!?؟]+)\s+/g, '$1\u0001')
      .replace(/[؛]+/g, '\u0001')
      .replace(/\n+/g, '\u0001')
      .split('\u0001');
    const out = [];
    let carry = '';
    for (let s of rough) {
      s = s.trim().replace(LIST_MARK, '');
      if (!s) continue;
      const merged = (carry ? carry + ' ' : '') + s;
      const wc = words(merged).length;
      if (wc < 4) { carry = merged; continue; }
      out.push(merged.replace(/\s+/g, ' '));
      carry = '';
    }
    if (carry) {
      if (out.length) out[out.length - 1] += ' ' + carry;
      else out.push(carry);
    }
    return out;
  }

  /* ───────────── extractive summarizer ───────────── */

  function termStats(text) {
    const counts = new Map();
    for (const w of words(text)) {
      const k = w.toLowerCase();
      if (isStop(k)) continue;
      if (GENERIC.has(k) || GENERIC.has(DICT.normAr(k))) continue;
      if (k.length < 4) continue;
      // Arabic verb shape (يت/تن/ين/يس…) makes a useless key term
      if (!k.startsWith('ال') && /^[\u064A\u062A\u0646][\u0621-\u064A]{3,}$/.test(k)) continue;
      // conjunction / preposition glued to the front, or a pronoun suffix
      if (!k.startsWith('ال') && /^[وفبكل][\u0621-\u064A]{3,}$/.test(k)) continue;
      if (k.length >= 4 && /(ه|ها|هم|هما|كم|نا)$/.test(k) && !/(اة|اه)$/.test(k)) continue;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return counts;
  }

  function summarize(text, size) {
    const all = sentences(text);
    const kept = all.filter((s) => !isHeading(s) && !isPrompt(s));
    const sents = kept.length >= 3 ? kept : all;
    if (!sents.length) return null;
    const counts = termStats(text);
    let max = 1;
    counts.forEach((v) => { if (v > max) max = v; });
    const topTerms = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);

    const ratio = size === 'short' ? 0.14 : size === 'long' ? 0.42 : 0.26;
    const want = Math.max(1, Math.min(sents.length, Math.round(sents.length * ratio) || 2));

    const scored = sents.map((s, i) => {
      const ws = words(s).filter((w) => !isStop(w.toLowerCase()));
      if (!ws.length) return { s, i, score: 0, ws };
      let sum = 0;
      const seen = new Set();
      for (const w of ws) {
        const k = w.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        sum += (counts.get(k) || 0) / max;
      }
      let score = sum / Math.sqrt(ws.length);
      if (i === 0) score *= 1.28;
      else if (i < 3) score *= 1.12;
      if (i === sents.length - 1) score *= 1.05;
      if (ws.length < 5) score *= 0.7;
      if (ws.length > 45) score *= 0.8;
      return { s, i, score, ws: [...seen] };
    });

    const picked = [];
    for (const cand of [...scored].sort((a, b) => b.score - a.score)) {
      if (picked.length >= want) break;
      const dup = picked.some((p) => {
        const shared = p.ws.filter((w) => cand.ws.includes(w)).length;
        return shared / Math.max(3, Math.min(p.ws.length, cand.ws.length)) > 0.62;
      });
      if (!dup) picked.push(cand);
    }
    picked.sort((a, b) => a.i - b.i);

    const summary = picked.map((p) => p.s).join(' ');
    const wordCount = words(text).length;
    const sumWords = words(summary).length;

    return {
      summary,
      points: picked.slice(0, 6).map((p) => p.s),
      terms: topTerms.slice(0, 10).map(([w, c]) => ({ w, c })),
      stats: {
        words: wordCount,
        sentences: sents.length,
        readMin: Math.max(1, Math.round(wordCount / 190)),
        compression: wordCount ? Math.round((1 - sumWords / wordCount) * 100) : 0
      }
    };
  }

  /* Study pack: summary + terms with their defining sentence + flashcards */
  function blankTerm(sent, term) {
    const esc = String(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('(^|[^\\p{L}])(' + esc + ')(?=[^\\p{L}]|$)', 'iu');
    if (!re.test(sent)) return '';
    return sent.replace(re, (m, pre) => pre + '\u200F____\u200F');
  }

  function studyPack(text) {
    const base = summarize(text, 'mid');
    if (!base) return null;
    const sents = sentences(text);
    const cards = [];
    const used = new Set();
    const pool = base.terms.map((t) => String(t.w)).filter((w) => w.length >= 4);
    const usedTerms = new Set();
    for (const sent of sents) {
      if (cards.length >= 8) break;
      if (words(sent).length <= 5) continue;
      const inSent = pool
        .filter((w) => !usedTerms.has(norm(w)))
        .filter((w) => new RegExp('(^|[^\\p{L}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\p{L}]|$)', 'iu').test(sent))
        .sort((a, b) => b.length - a.length);
      if (!inSent.length) continue;
      const term = inSent[0];
      const front = blankTerm(sent, term);
      if (!front || front.length > 220) continue;
      usedTerms.add(norm(term));
      cards.push({ front, back: term, ctx: sent });
    }
    return { ...base, cards };
  }

  /* ───────────── quiz generation ───────────── */

  const norm = (s) => String(s).toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .trim();

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* An item is only usable if the sentence it came from is a real clause
     (it carries a verb) and the blanked word is something the text defines. */
  const EN_VERB = /^(is|are|was|were|be|been|has|have|had|can|could|will|would|use|uses|used|rise|rises|open|opens|prevent|prevents|release|releases|trigger|triggers|maintain|maintains|damage|damages|slow|slows|travel|travels|conduct|conducts|produce|produces|begin|begins|move|moves|bind|binds|allow|allows|depend|depends|carry|carries|make|makes|cause|causes|block|blocks|increase|increases|decrease|decreases|include|includes|contain|contains|need|needs|require|requires|show|shows|occur|occurs|happen|happens)$/i;

  function hasVerb(sent) {
    const ws = words(sent);
    if (!/[\u0600-\u06FF]/.test(sent)) {
      for (const w of ws) {
        if (EN_VERB.test(w)) return true;
        if (w.length > 4 && /(ed|ing)$/i.test(w)) return true;
      }
      return false;
    }
    for (const w of ws) {
      if (/^(كان|كانت|يكون|تكون|هو|هي|يتم|تتم|تم|تمت|يوجد|توجد|يحدث|تحدث)$/.test(w)) return true;
      if (!w.startsWith('ال') && /^[\u064A\u062A\u0646][\u0621-\u064A]{3,}$/.test(w)) return true;
    }
    return false;
  }

  function definedTerms(text) {
    const set = new Set();
    for (const s of sentences(text)) {
      const add = (head) => {
        const h = String(head || '').trim();
        if (h.length < 3) return;
        set.add(norm(h));
        for (const w of words(h)) if (w.length >= 4) set.add(norm(w));
      };
      const m1 = s.match(/^(.{3,50}?)\s*[:\uFF1A]\s+/);
      if (m1) add(m1[1]);
      const m2 = s.match(/^(.{3,40}?)\s+(?:هو|هي)\s/);
      if (m2) add(m2[1]);
      const m3 = s.match(/^(.{3,45}?)\s+(?:is|are|means|refers to)\s/i);
      if (m3) add(m3[1]);
    }
    return set;
  }

  const wordShape = (w) => (/^ال/.test(w) ? 'd' : 'b') + (/(ة)$/.test(w) ? 'f' : '') + (/(ون|ات|ين)$/.test(w) ? 'p' : '');

  function makeQuiz(text, count) {
    const all = sentences(text).filter((s) => {
      const n = words(s).length;
      return n >= 7 && n <= 34 && !isHeading(s) && !isPrompt(s);
    });
    if (all.length < 3) return null;
    // full statements beat list fragments: prefer sentences that open on a
    // definite noun ("الجهاز العصبي…") when there are enough of them
    const solid = all.filter((s) => /^\s*ال/.test(s));
    const sents = solid.length >= Math.min(6, count) ? solid : all;

    const counts = termStats(text);
    const defined = definedTerms(text);
    const pool = [...counts.entries()]
      .filter(([w]) => w.length >= 3)
      .sort((a, b) => b[1] - a[1])
      .map(([w]) => w);

    if (pool.length < 4) return null;

    const usedSent = new Set();
    const questions = [];
    const types = ['mcq', 'blank', 'tf'];
    let guard = 0;

    while (questions.length < count && guard < 400) {
      guard++;
      const si = Math.floor(Math.random() * sents.length);
      if (usedSent.has(si) && usedSent.size < sents.length) continue;
      const sent = sents[si];

      // pick a term that actually appears in this sentence
      const inSent = pool.filter((t) => {
        const re = new RegExp('(^|[^\\p{L}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\p{L}]|$)', 'iu');
        return re.test(sent);
      });
      if (!inSent.length) continue;
      const midSent = inSent.filter((t) => !new RegExp('^\\s*' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu').test(sent));
      const pickFrom = midSent.length ? midSent : inSent;
      const term = pickFrom[Math.floor(Math.random() * Math.min(4, pickFrom.length))];
      const reTerm = new RegExp('(^|[^\\p{L}])(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')([^\\p{L}]|$)', 'iu');
      if (!reTerm.test(sent)) continue;

      const type = types[questions.length % types.length];
      if (!hasVerb(sent)) continue;
      const termDefined = defined.has(norm(term)) || (counts.get(term) || 0) >= 3;
      if (type !== 'tf' && !termDefined) continue;

      if (type === 'tf') {
        const flipped = Math.random() < 0.5 ? flipSentence(sent) : null;
        if (flipped && flipped !== sent) {
          questions.push({
            type: 'tf', prompt: flipped, answer: false,
            answerText: 'false', source: sent
          });
        } else {
          questions.push({
            type: 'tf', prompt: sent, answer: true,
            answerText: 'true', source: sent
          });
        }
        usedSent.add(si);
        continue;
      }

      const blanked = sent.replace(reTerm, (m, a, b, c) => a + '____' + c);

      if (type === 'blank') {
        questions.push({
          type: 'blank', prompt: blanked, answer: term,
          answerText: term, source: sent
        });
        usedSent.add(si);
        continue;
      }

      const inSentSet = new Set(inSent.map(norm));
      const lo = Math.max(4, Math.round(term.length * 0.6));
      const hi = Math.round(term.length * 1.9);
      const arabicTerm = /[\u0600-\u06FF]/.test(term);
      const nice = pool.filter((t) => norm(t) !== norm(term) && !inSentSet.has(norm(t))
        && /[\u0600-\u06FF]/.test(t) === arabicTerm
        && t.length >= lo && t.length <= hi);
      const sameShape = nice.filter((t) => wordShape(t) === wordShape(term));
      const distractors = sameShape.length >= 2
        ? shuffle(sameShape).slice(0, 3)
        : shuffle(nice.length >= 2 ? nice : pool.filter((t) => norm(t) !== norm(term))).slice(0, 2);
      if (distractors.length < 2) continue;
      const options = shuffle([term, ...distractors]);
      questions.push({
        type: 'mcq', prompt: blanked, options,
        answer: options.indexOf(term), answerText: term, source: sent
      });
      usedSent.add(si);
    }

    return questions.length >= Math.min(3, count) ? questions : null;
  }

  /* ───────────── offline translation ───────────── */

  const AR_RE = /[\u0600-\u06FF]/;

  function detectLang(text) {
    const ar = (text.match(/[\u0600-\u06FF]/g) || []).length;
    const la = (text.match(/[A-Za-z]/g) || []).length;
    return ar >= la ? 'ar' : 'en';
  }

  function morphLookup(word, dir) {
    if (dir === 'ar') {
      const n = DICT.normAr(word);
      if (DICT.ar2en[n]) return DICT.ar2en[n];
      const stripped = [];
      if (n.startsWith('ال') && n.length > 3) stripped.push(n.slice(2));
      if (/^[وبلكف]/.test(n) && n.length > 3) stripped.push(n.slice(1));
      if (n.startsWith('وال') && n.length > 4) stripped.push(n.slice(3));
      for (const suf of ['ها', 'هم', 'هما', 'نا', 'كم', 'كن', 'ي', 'ه', 'ات', 'ين', 'ون']) {
        if (n.length > suf.length + 2 && n.endsWith(suf)) stripped.push(n.slice(0, -suf.length));
      }
      for (const s of stripped) {
        if (DICT.ar2en[s]) return DICT.ar2en[s];
        if (s.startsWith('ال') && DICT.ar2en[s.slice(2)]) return DICT.ar2en[s.slice(2)];
      }
      return null;
    }
    const n = DICT.normEn(word);
    if (DICT.en2ar[n]) return DICT.en2ar[n];
    const stems = [];
    for (const suf of ['ies', 'es', 's', 'ing', 'ed', 'ly', 'er', 'est']) {
      if (n.length > suf.length + 2 && n.endsWith(suf)) {
        stems.push(n.slice(0, -suf.length));
        if (suf === 'ies') stems.push(n.slice(0, -3) + 'y');
        if (suf === 'ing' || suf === 'ed') stems.push(n.slice(0, -suf.length) + 'e');
      }
    }
    for (const s of stems) if (DICT.en2ar[s]) return DICT.en2ar[s];
    return null;
  }

  function translateOffline(text, from) {
    const dir = from || detectLang(text);
    const to = dir === 'ar' ? 'en' : 'ar';
    const parts = String(text).split(/([^\p{L}\p{N}'’-]+)/u);
    const tokens = parts.filter((p) => p && LETTER.test(p));
    const gloss = [];
    const missing = [];
    let out = '';
    let i = 0;

    // walk the split parts; phrase matching over consecutive word tokens
    const table = dir === 'ar' ? DICT.arPhrases : DICT.enPhrases;
    const normWord = (w) => (dir === 'ar' ? DICT.normAr(w) : DICT.normEn(w));

    for (let p = 0; p < parts.length; p++) {
      const part = parts[p];
      if (!part) continue;
      if (!LETTER.test(part)) { out += part; continue; }

      // collect up to 4 consecutive word parts (allowing single spaces)
      let phrase = null;
      for (let n = 4; n >= 2; n--) {
        const idxs = [];
        let j = p;
        let built = '';
        let ok = true;
        while (idxs.length < n) {
          if (j >= parts.length) { ok = false; break; }
          const q = parts[j];
          if (q && LETTER.test(q)) { idxs.push(j); built += (built ? ' ' : '') + normWord(q); }
          else if (q && /^\s+$/.test(q)) { /* skip spaces between words */ }
          else if (q) { ok = false; break; }
          j++;
        }
        if (!ok || idxs.length < n) continue;
        for (let t = 0; t < table.length; t++) {
          if (table[t][0] === built) { phrase = { out: table[t][1], end: idxs[idxs.length - 1] }; break; }
        }
        if (phrase) break;
      }

      if (phrase) {
        out += phrase.out;
        const pw = [];
        for (let q = p; q <= phrase.end; q++) {
          if (parts[q] && LETTER.test(parts[q])) pw.push(parts[q]);
        }
        if (pw.length) gloss.push({ src: pw.join(' '), dst: phrase.out });
        p = phrase.end;
        continue;
      }

      const hit = morphLookup(part, dir);
      if (hit) {
        out += hit;
        gloss.push({ src: part, dst: hit });
      } else {
        out += part;
        missing.push(part);
        gloss.push({ src: part, dst: null });
      }
      i++;
    }

    return {
      dir, to, out: out.replace(/\s+/g, ' ').trim(),
      gloss: gloss.slice(0, 40), missing,
      total: gloss.length, known: gloss.length - missing.length
    };
  }

  /* ───────────── file readers ───────────── */

  async function inflateBytes(bytes, format) {
    if (typeof DecompressionStream === 'undefined') throw new Error('no-inflate');
    let end = bytes.length;
    while (end > 0 && (bytes[end - 1] === 0x0a || bytes[end - 1] === 0x0d || bytes[end - 1] === 0x20)) end--;
    const variants = [bytes];
    if (end > 0 && end !== bytes.length) variants.push(bytes.subarray(0, end));
    let lastErr = null;
    for (const v of variants) {
      try {
        const ds = new DecompressionStream(format);
        const stream = new Blob([v]).stream().pipeThrough(ds);
        return new Uint8Array(await new Response(stream).arrayBuffer());
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('inflate');
  }

  function hexToUnicode(hex) {
    let out = '';
    for (let i = 0; i + 4 <= hex.length; i += 4) {
      const code = parseInt(hex.substr(i, 4), 16);
      if (code) out += String.fromCharCode(code);
    }
    if (!out && hex.length <= 4) {
      const code = parseInt(hex, 16);
      if (code) out += String.fromCharCode(code);
    }
    return out;
  }

  function parseCMap(txt, map) {
    let m;
    const reChar = /beginbfchar([\s\S]*?)endbfchar/g;
    while ((m = reChar.exec(txt)) !== null) {
      const pairs = m[1].match(/<[0-9A-Fa-f]+>\s*<[0-9A-Fa-f]+>/g) || [];
      for (const pr of pairs) {
        const g = pr.match(/<[0-9A-Fa-f]+>/g);
        if (!g || g.length < 2) continue;
        map[g[0].slice(1, -1).toLowerCase()] = hexToUnicode(g[1].slice(1, -1));
      }
    }
    const reRange = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = reRange.exec(txt)) !== null) {
      const re = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([\s\S]*?)\])/g;
      let r;
      while ((r = re.exec(m[1])) !== null) {
        const width = r[1].length;
        const lo = parseInt(r[1], 16);
        const hi = parseInt(r[2], 16);
        if (hi < lo) continue;
        if (r[3]) {
          const base = r[3];
          const span = Math.min(hi - lo, 65535);
          for (let k = 0; k <= span; k++) {
            const v = (parseInt(base, 16) + k).toString(16).padStart(base.length, '0');
            map[(lo + k).toString(16).padStart(width, '0').toLowerCase()] = hexToUnicode(v);
          }
        } else if (r[4]) {
          const items = r[4].match(/<([0-9A-Fa-f]+)>/g) || [];
          items.forEach((it, k) => {
            map[(lo + k).toString(16).padStart(width, '0').toLowerCase()] = hexToUnicode(it.slice(1, -1));
          });
        }
      }
    }
  }

  function decodeWithCMap(hex, map) {
    const clean = hex.replace(/[^0-9A-Fa-f]/g, '');
    if (!clean) return null;
    let best = null;
    for (const width of [4, 2]) {
      if (clean.length < width) continue;
      let out = '';
      let hit = 0;
      let miss = 0;
      for (let i = 0; i + width <= clean.length; i += width) {
        const ch = map[clean.substr(i, width).toLowerCase()];
        if (ch !== undefined) { out += ch; hit++; } else { miss++; }
      }
      if (!hit || miss > hit) continue;
      if (!best || hit > best.hit) best = { out, hit };
    }
    return best ? best.out : null;
  }

  function bytesToStr(bytes) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return s;
  }

  function hexToStr(hex) {
    let s = '';
    const clean = hex.replace(/[^0-9A-Fa-f]/g, '');
    for (let i = 0; i + 1 < clean.length; i += 2) {
      s += String.fromCharCode(parseInt(clean.substr(i, 2), 16));
    }
    return s;
  }

  /* Turn one PDF content stream into text. */
  function pdfStreamToText(src, cmap) {
    const out = [];
    let pending = [];
    let i = 0;
    const n = src.length;
    let lastNums = [];
    let guard = 0;
    let inArray = false;

    while (i < n && guard < 4e6) {
      guard++;
      const c = src[i];

      if (c === '%') { while (i < n && src[i] !== '\n') i++; continue; }

      if (c === '(') {
        let str = '', depth = 1;
        i++;
        while (i < n && depth > 0) {
          const ch = src[i];
          if (ch === '\\') {
            const nx = src[i + 1];
            if (nx === 'n') { str += '\n'; i += 2; continue; }
            if (nx === 'r') { str += '\r'; i += 2; continue; }
            if (nx === 't') { str += '\t'; i += 2; continue; }
            if (nx === 'b') { i += 2; continue; }
            if (nx === 'f') { i += 2; continue; }
            if (nx === '(' || nx === ')' || nx === '\\') { str += nx; i += 2; continue; }
            if (nx === '\n') { i += 2; continue; }
            if (nx >= '0' && nx <= '7') {
              let oct = '';
              let j = i + 1;
              while (j < n && oct.length < 3 && src[j] >= '0' && src[j] <= '7') { oct += src[j]; j++; }
              str += String.fromCharCode(parseInt(oct, 8));
              i = j;
              continue;
            }
            str += nx || '';
            i += 2;
            continue;
          }
          if (ch === '(') { depth++; str += ch; i++; continue; }
          if (ch === ')') { depth--; if (depth === 0) { i++; break; } str += ch; i++; continue; }
          str += ch;
          i++;
        }
        pending.push(str);
        continue;
      }

      if (c === '<' && src[i + 1] !== '<') {
        let hex = '';
        i++;
        while (i < n && src[i] !== '>') { hex += src[i]; i++; }
        i++;
        let decoded = cmap ? decodeWithCMap(hex, cmap) : null;
        if (decoded === null) decoded = hexToStr(hex).replace(/\u0000/g, '');
        pending.push(decoded);
        continue;
      }

      if (c === '[') { inArray = true; i++; continue; }
      if (c === ']') { inArray = false; i++; continue; }
      if (c === '{' || c === '}') { i++; continue; }

      if (/[A-Za-z'"*]/.test(c)) {
        let op = '';
        while (i < n && /[A-Za-z'"*]/.test(src[i])) { op += src[i]; i++; }
        if (op === 'Tj' || op === 'TJ' || op === "'" || op === '"') {
          if (pending.length) out.push(pending.join(''));
          pending = [];
          if (op === "'" || op === '"') out.push('\n');
        } else if (op === 'T*' || op === 'ET') {
          out.push('\n');
        } else if (op === 'Td' || op === 'TD') {
          const dy = lastNums.length ? lastNums[lastNums.length - 1] : 0;
          out.push(Math.abs(dy) > 0.5 ? '\n' : ' ');
        } else if (op === 'Tm') {
          out.push('\n');
        } else if (op === 'BT') {
          if (out.length) out.push('\n');
        }
        lastNums = [];
        continue;
      }

      if (/[-+0-9.]/.test(c)) {
        let num = '';
        while (i < n && /[-+0-9.]/.test(src[i])) { num += src[i]; i++; }
        const val = parseFloat(num) || 0;
        lastNums.push(val);
        if (lastNums.length > 8) lastNums.shift();
        if (inArray && val < -90 && pending.length) pending.push(' ');
        continue;
      }

      i++;
    }
    if (pending.length) out.push(pending.join(''));
    return out.join('');
  }

  function looksLikeText(t) {
    if (!t || t.length < 6) return false;
    const toks = t.split(/\s+/).filter(Boolean);
    if (!toks.length) return false;
    const avg = toks.reduce((a, b) => a + b.length, 0) / toks.length;
    return textQuality(t) > 0.5 && avg < 24;
  }

  function textQuality(s) {
    if (!s) return 0;
    const letters = (s.match(/[\p{L}]/gu) || []).length;
    const spaces = (s.match(/\s/g) || []).length;
    return (letters + spaces) / Math.max(1, s.length);
  }

  function arDictHits(line) {
    let hits = 0;
    for (const w of words(line)) {
      const k = DICT.normAr(w);
      if (k.length < 3) continue;
      if (DICT.ar2en[k]) { hits++; continue; }
      if (k.startsWith('ال') && DICT.ar2en[k.slice(2)]) { hits++; continue; }
      for (const pre of ['و', 'ب', 'ل', 'ك', 'ف']) {
        if (k.startsWith(pre) && DICT.ar2en[k.slice(1)]) { hits++; break; }
      }
    }
    return hits;
  }

  function fixVisualOrder(text) {
    const lines = text.split('\n');
    const scored = lines.map((line) => {
      const ar = (line.match(/[\u0600-\u06FF]/g) || []).length;
      const rev = [...line].reverse().join('');
      const a = arDictHits(line);
      const b = arDictHits(rev);
      return { line, rev, ar, better: ar >= 6 && b >= 2 && b > a * 1.25 };
    });
    const arabicLines = scored.filter((x) => x.ar >= 6).length;
    const better = scored.filter((x) => x.better).length;
    const wholeDoc = arabicLines > 0 && better / arabicLines >= 0.4;
    return scored.map((x) => (x.ar >= 6 && (wholeDoc || x.better) ? x.rev : x.line)).join('\n');
  }

  async function pdfText(buf) {
    const bytes = new Uint8Array(buf);
    const raw = bytesToStr(bytes);
    const pieces = [];
    const re = /(?:^|[^A-Za-z])stream\r?\n/g;
    let m;
    let streams = 0;
    while ((m = re.exec(raw)) !== null) {
      const start = m.index + m[0].length;
      const end = raw.indexOf('endstream', start);
      if (end < 0) continue;
      streams++;
      const slice = bytes.subarray(start, end);
      if (!slice.length) continue;

      let text = null;
      for (const fmt of ['deflate', 'deflate-raw']) {
        try {
          text = bytesToStr(await inflateBytes(slice, fmt));
          break;
        } catch (e) { /* next format */ }
      }
      if (!text) {
        const s2 = bytesToStr(slice);
        if (/BT\s/.test(s2) && /T[Jj]/.test(s2)) text = s2;
      }
      if (text) pieces.push(text);
      re.lastIndex = end;
    }

    const cmap = Object.create(null);
    for (const pc of pieces) {
      if (pc.indexOf('beginbfchar') >= 0 || pc.indexOf('beginbfrange') >= 0) parseCMap(pc, cmap);
    }
    const hasCMap = Object.keys(cmap).length > 0;

    const join = (map) => {
      const chunks = [];
      for (const pc of pieces) {
        if (!/BT\s|[Tt][Jj]/.test(pc)) continue;
        if (pc.indexOf('beginbfchar') >= 0) continue;
        let t = pdfStreamToText(pc, map);
        t = t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
        const letters = (t.match(/[\p{L}]/gu) || []).length;
        if (letters >= 2 && looksLikeText(t)) chunks.push(t);
      }
      return clean(chunks.join('\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' '));
    };

    let joined = join(null);
    let q = textQuality(joined);
    let usedCMap = false;
    if (hasCMap) {
      const alt = join(cmap);
      const q2 = textQuality(alt);
      const l1 = (joined.match(/[\p{L}]/gu) || []).length;
      const l2 = (alt.match(/[\p{L}]/gu) || []).length;
      if (alt && (q2 > q + 0.02 || l2 > l1 * 1.3)) { joined = alt; q = q2; usedCMap = true; }
    }
    const toks = joined.split(/\s+/).filter(Boolean);
    const short = toks.filter((t) => t.length <= 2).length;
    const frag = toks.length ? short / toks.length : 0;

    if (usedCMap) { try { joined = fixVisualOrder(joined); } catch (e) { /* keep order */ } }
    joined = joined.replace(/([.!?\u061F])(?=[A-Za-z\u0600-\u06FF])/g, '$1 ');
    return { text: joined, quality: q, streams, empty: joined.length < 10, usedCMap, frag };
  }

  /* Minimal ZIP reader for DOCX (central directory + stored/deflate). */
  async function zipRead(buf, wanted) {
    const b = new Uint8Array(buf);
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let eocd = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('zip-eocd');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);

    for (let k = 0; k < count; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const compSize = dv.getUint32(off + 20, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const commentLen = dv.getUint16(off + 32, true);
      const localOff = dv.getUint32(off + 42, true);
      const name = bytesToStr(b.subarray(off + 46, off + 46 + nameLen));
      off += 46 + nameLen + extraLen + commentLen;
      if (name !== wanted) continue;

      const lNameLen = dv.getUint16(localOff + 26, true);
      const lExtraLen = dv.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const data = b.subarray(dataStart, dataStart + compSize);
      if (method === 0) return bytesToStr(data);
      if (method === 8) return bytesToStr(await inflateBytes(data, 'deflate-raw'));
      throw new Error('zip-method');
    }
    throw new Error('zip-missing');
  }

  function xmlToText(xml) {
    return clean(
      xml
        .replace(/<w:tab[^>]*\/>/g, '\t')
        .replace(/<\/w:p>/g, '\n')
        .replace(/<w:br[^>]*\/>/g, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    );
  }

  function stripHtml(html) {
    return clean(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    );
  }

  async function readFile(file) {
    const name = file.name || 'file';
    const ext = (name.split('.').pop() || '').toLowerCase();
    const MAX = 25 * 1024 * 1024;
    if (file.size > MAX) throw new Error('too-big');

    if (ext === 'pdf') {
      const r = await pdfText(await file.arrayBuffer());
      if (r.empty) throw new Error('pdf-empty');
      if (r.quality < 0.55) throw new Error('pdf-bad');
      const glued = (r.text.match(/[\u0600-\u06FF][0-9]|[0-9][\u0600-\u06FF]/g) || []).length;
      if (r.usedCMap && (r.frag > 0.4 || glued / Math.max(1, r.text.length) > 0.008)) throw new Error('pdf-font');
      return { name, kind: 'pdf', text: r.text, quality: r.quality };
    }
    if (ext === 'docx') {
      const xml = await zipRead(await file.arrayBuffer(), 'word/document.xml');
      const text = xmlToText(xml);
      if (!text) throw new Error('docx-empty');
      return { name, kind: 'docx', text };
    }
    if (['txt', 'md', 'csv', 'json', 'rtf'].includes(ext) || file.type.startsWith('text/')) {
      let text = await file.text();
      if (ext === 'rtf') text = text.replace(/\\[a-z]+\d* ?/gi, ' ').replace(/[{}]/g, '');
      return { name, kind: 'text', text: clean(text) };
    }
    if (['html', 'htm'].includes(ext)) {
      return { name, kind: 'html', text: stripHtml(await file.text()) };
    }
    throw new Error('bad-type');
  }

  /* ───────────── online: translation ───────────── */

  async function translateOnline(text, from, to) {
    const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 480)) +
      '&langpair=' + from + '|' + to + '&de=mindy@instinct.local';
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('http-' + res.status);
    const data = await res.json();
    const out = data && data.responseData && data.responseData.translatedText;
    if (!out) throw new Error('no-translation');
    if (/MYMEMORY WARNING/i.test(out)) throw new Error('quota');
    return out;
  }

  /* ───────────── online: Gemini ───────────── */

  /* Only models that work for this project. gemini-2.5-flash 404s for new
     accounts and gemini-flash-latest sometimes 503s, so it is a fallback only. */
  const MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-latest'];
  let goodModel = null;
  let quotaUntil = 0;

  function nextReset() {
    // free-tier quota resets at midnight Pacific = 10:00 in Cairo
    const now = new Date();
    const reset = new Date(now);
    reset.setHours(10, 0, 0, 0);
    if (reset.getTime() <= now.getTime()) reset.setDate(reset.getDate() + 1);
    return reset.getTime();
  }

  function markQuota() { quotaUntil = nextReset(); }

  function geminiError(res, body) {
    const e = new Error('gemini-' + res.status);
    e.status = res.status;
    e.body = body;
    if (res.status === 429) { e.kind = 'quota'; markQuota(); }
    else if (res.status === 400 || res.status === 403) e.kind = 'key';
    else e.kind = 'net';
    return e;
  }

  async function geminiCall(key, prompt, system) {
    if (quotaUntil > Date.now()) { const e = new Error('gemini-quota'); e.kind = 'quota'; throw e; }
    const order = goodModel ? [goodModel, ...MODELS.filter((m) => m !== goodModel)] : MODELS;
    let lastErr = null;
    for (const model of order) {
      try {
        const res = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              systemInstruction: system ? { parts: [{ text: system }] } : undefined,
              generationConfig: { temperature: 0.6, maxOutputTokens: 1400 }
            })
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw geminiError(res, data);
        const text = (data.candidates && data.candidates[0] && data.candidates[0].content &&
          data.candidates[0].content.parts || []).map((p) => p.text || '').join('').trim();
        if (!text) throw new Error('empty');
        goodModel = model;
        return { text, model };
      } catch (e) {
        lastErr = e;
        if (e.kind === 'key' || e.kind === 'quota') break;
      }
    }
    throw lastErr || new Error('gemini-failed');
  }

  async function geminiStream(key, messages, system, onChunk) {
    if (quotaUntil > Date.now()) { const e = new Error('gemini-quota'); e.kind = 'quota'; throw e; }
    const order = goodModel ? [goodModel, ...MODELS.filter((m) => m !== goodModel)] : MODELS;
    let lastErr = null;
    for (const model of order) {
      try {
        const res = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':streamGenerateContent?alt=sse',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
              systemInstruction: system ? { parts: [{ text: system }] } : undefined,
              generationConfig: { temperature: 0.7, maxOutputTokens: 1600 }
            })
          }
        );
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw geminiError(res, body);
        }
        goodModel = model;
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buffer = '';
        let full = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += dec.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            try {
              const j = JSON.parse(payload);
              const t = (j.candidates && j.candidates[0] && j.candidates[0].content &&
                j.candidates[0].content.parts || []).map((p) => p.text || '').join('');
              if (t) { full += t; onChunk(t, full); }
            } catch (e) { /* partial json */ }
          }
        }
        if (!full.trim()) throw new Error('empty');
        return { text: full, model };
      } catch (e) {
        lastErr = e;
        if (e.kind === 'key' || e.kind === 'quota') break;
      }
    }
    throw lastErr || new Error('gemini-failed');
  }

  async function testKey(key) {
    const r = await geminiCall(key, 'Reply with the single word: ok', 'You are a health check. Answer with one word.');
    return r.model;
  }

  return {
    words, sentences, summarize, studyPack, makeQuiz, detectLang, isStop,
    translateOffline, translateOnline, readFile, pdfText,
    geminiCall, geminiStream, testKey, clean, norm, shuffle,
    isQuotaBlocked: () => quotaUntil > Date.now(),
    quotaUntil: () => quotaUntil,
    setQuotaUntil: (t) => { quotaUntil = Number(t) || 0; },
    nextReset,
    dictSize: () => DICT.size
  };
})();

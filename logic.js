'use strict';
// 改正分のルール。画面には触らないので、テストから全経路を歩ける。
globalThis.KaiseiLogic = (() => {
  const mulberry32 = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash = (text) => {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const pick = (rand, list) => list[Math.floor(rand() * list.length)];
  const shuffle = (rand, list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // ── 物語（本編・仕事始め） ──
  const isOpen = (choice, found) => !choice[5]?.need || found.includes(choice[5].need);
  // その選択の先で、実際にたどり着ける結末を集める。時刻と確認の有無で行き先が変わるので、状態ごと歩く。
  const endingsAhead = (book, choice, from, found) => {
    const memo = new Map();
    const follow = (c, s) => {
      const next = { time: s.time + c[2], approved: s.approved };
      const dest = book.resolve(c[3], next);
      if (dest.endsWith('_end')) return new Set([dest.slice(0, -4)]);
      if (dest === 'certify') next.approved = true;
      const key = `${dest}|${next.time}|${next.approved}`;
      if (!memo.has(key)) {
        const all = new Set();
        for (const nextChoice of book.choicesOf(dest)) {
          if (isOpen(nextChoice, found)) for (const e of follow(nextChoice, next)) all.add(e);
        }
        memo.set(key, all);
      }
      return memo.get(key);
    };
    return follow(choice, from);
  };

  // ── 窓口 ──
  const ACCEPT = '受理';
  const REJECT = '差戻し';
  const PASS = 'よそへ回す';
  const VERDICTS = [ACCEPT, REJECT, PASS];
  const DESK = { perWave: 4, maxMistakes: 3 };

  // 新しい規程ほど強い。最初に当てはまった規程だけを見て、なければ受理する。
  const judge = (doc, active) => {
    const rule = active.find((r) => r.when(doc)) ?? null;
    return { verdict: rule ? rule.verdict : ACCEPT, rule };
  };

  const RULES = [
    { id: 'seal', text: '印のない書類は、差し戻す。', verdict: REJECT, when: (d) => d.seal === 'なし' },
    { id: 'date', text: '日付が本日（12月28日）でない書類は、差し戻す。', verdict: REJECT, when: (d) => d.day !== 28 },
    { id: 'nap', text: '件名に「昼寝」を含む書類は、昼寝課へ回す。', verdict: PASS, when: (d) => d.category === '昼寝' },
    { id: 'count', text: '添付の数が記載と違う書類は、差し戻す。', verdict: REJECT, when: (d) => d.claimed !== d.attached },
    { id: 'paw', text: '肉球の印は、これ以上ない本人確認なので受理する。', verdict: ACCEPT, when: (d) => d.seal === '肉球' },
    { id: 'urgent', text: '「至急」の書類は、急いで書かれているので差し戻す。', verdict: REJECT, when: (d) => d.urgent },
    { id: 'beer', text: '件名に「麦酒」を含む書類は、何があっても受理する。', verdict: ACCEPT, when: (d) => d.category === '麦酒' },
    { id: 'meeting', text: '件名に「会議」を含む書類は、会議室へ回す。', verdict: PASS, when: (d) => d.category === '会議' },
    { id: 'boss', text: '課長の書類は、差し戻す。（提案者：課長）', verdict: REJECT, when: (d) => d.boss },
    { id: 'glasses', text: '眼鏡の申請者は、よく見て書いているので受理する。', verdict: ACCEPT, when: (d) => d.trait === '眼鏡' },
    { id: 'future', text: '未来の日付の書類は、将来性を認めて受理する。', verdict: ACCEPT, when: (d) => d.day > 28 },
    { id: 'heavy', text: '添付が4件以上届いた書類は、重いのでよそへ回す。', verdict: PASS, when: (d) => d.attached >= 4 },
    { id: 'none', text: '添付が1件も届いていない書類は、軽いので受理する。', verdict: ACCEPT, when: (d) => d.attached === 0 },
    { id: 'even', text: '様式番号が偶数の書類は、隣の窓口の担当なのでよそへ回す。', verdict: PASS, when: (d) => d.form % 2 === 0 },
    { id: 'complaint', text: '件名に「苦情」を含む書類は、苦情が増えるので差し戻す。', verdict: REJECT, when: (d) => d.category === '苦情' },
    { id: 'key', text: '件名に「鍵」を含む書類は、警備へ回す。鍵はない。', verdict: PASS, when: (d) => d.category === '鍵' },
    { id: 'hat', text: '帽子の申請者は、もう帰るところなので受理する。', verdict: ACCEPT, when: (d) => d.trait === '帽子' },
    { id: 'plain', text: '認印の書類は、認めるだけ認めて差し戻す。', verdict: REJECT, when: (d) => d.seal === '認印' },
  ];
  const rule = (id) => RULES.find((r) => r.id === id);

  // 通常受付の改正。昼寝課が昼寝に入る第5回だけ、廃止がある。
  const SHIFT = [
    { add: ['seal', 'date'], repeal: [] },
    { add: ['nap', 'count'], repeal: [] },
    { add: ['paw', 'urgent'], repeal: [] },
    { add: ['beer', 'meeting'], repeal: [] },
    { add: ['boss'], repeal: ['nap'] },
  ];

  const draftDoc = (rand, data, recent) => {
    // 前の人と続けて同じ顔にならないように、直前の申請者は外す。
    const person = pick(rand, data.people.filter((p) => p.name !== recent?.name));
    const category = pick(rand, Object.keys(data.subjects));
    const claimed = Math.floor(rand() * 5);
    return {
      name: person.name,
      boss: Boolean(person.boss),
      trait: pick(rand, ['眼鏡', '帽子', 'マフラー', 'なし', 'なし']),
      category,
      subject: pick(rand, data.subjects[category]),
      day: rand() < 0.72 ? 28 : pick(rand, [25, 26, 27, 29, 30, 31]),
      seal: pick(rand, ['公印', '公印', '認印', '認印', '肉球', 'なし']),
      claimed,
      attached: rand() < 0.75 ? claimed : (claimed + 1 + Math.floor(rand() * 3)) % 5,
      urgent: rand() < 0.2,
      form: 1 + Math.floor(rand() * 98),
      line: pick(rand, data.lines),
      look: Math.floor(rand() * 1000),
    };
  };
  // ただ乱数で作ると受理ばかりになるので、ねらった判定か、改正されたばかりの規程に当たるまで引き直す。
  const drawDoc = (rand, data, active, fresh, recent) => {
    const wantFresh = fresh.length > 0 && rand() < 0.5 ? pick(rand, fresh) : null;
    const wantVerdict = pick(rand, VERDICTS);
    let doc;
    for (let i = 0; i < 80; i++) {
      doc = draftDoc(rand, data, recent);
      const got = judge(doc, active);
      if (wantFresh ? got.rule?.id === wantFresh : got.verdict === wantVerdict) return doc;
    }
    return doc;
  };

  const amend = (s) => {
    let change;
    if (s.mode === 'shift') change = SHIFT[s.wave];
    else {
      const room = 6;
      const repeal = s.active.length >= room ? [pick(s.rand, s.active).id] : [];
      const usable = RULES.filter((r) => !s.active.includes(r) && !repeal.includes(r.id));
      change = { add: s.wave === 0 ? ['seal', 'date'] : [pick(s.rand, usable).id], repeal };
    }
    s.active = [...change.add.map(rule).reverse(), ...s.active.filter((r) => !change.repeal.includes(r.id))];
    s.fresh = change.add;
    s.notice = { add: change.add.map(rule), repeal: change.repeal.map(rule) };
  };
  const nextDoc = (s) => {
    s.doc = drawDoc(s.rand, s.data, s.active, s.fresh, s.doc);
  };

  // mode: shift＝決まった改正の20件、daily＝日付で決まる20件、endless＝始末書3枚まで
  const openDesk = (mode, seed, data) => {
    const s = {
      mode, data, rand: mulberry32(seed), wave: 0, inWave: 0, count: 0, correct: 0, streak: 0, best: 0,
      mistakes: 0, used: [], active: [], fresh: [], notice: null, doc: null, over: false,
    };
    amend(s);
    nextDoc(s);
    return s;
  };
  const deskTotal = (s) => (s.mode === 'endless' ? Infinity : SHIFT.length * DESK.perWave);

  const stamp = (s, verdict) => {
    const { verdict: expected, rule: by } = judge(s.doc, s.active);
    const ok = verdict === expected;
    const doc = s.doc;
    s.count++;
    s.inWave++;
    s.used.push(verdict);
    if (ok) {
      s.correct++;
      s.streak++;
      s.best = Math.max(s.best, s.streak);
    } else {
      s.mistakes++;
      s.streak = 0;
    }
    s.notice = null;
    s.over = s.mistakes >= DESK.maxMistakes || s.count >= deskTotal(s);
    if (!s.over) {
      if (s.inWave >= DESK.perWave) {
        s.wave++;
        s.inWave = 0;
        amend(s);
      }
      nextDoc(s);
    }
    return { ok, expected, rule: by, doc };
  };

  const deskEnding = (s) => {
    if (s.mistakes < DESK.maxMistakes) return s.mistakes === 0 ? 'w_flawless' : 'w_closed';
    if (s.mode === 'endless' && s.correct >= 30) return 'w_rulebook';
    if (s.used.every((v) => v === ACCEPT)) return 'w_kind';
    if (s.used.every((v) => v === REJECT)) return 'w_iron';
    if (s.used.every((v) => v === PASS)) return 'w_circle';
    return 'w_apology';
  };

  // ── 昼寝 ──
  // 札の枚数は画面に出す。運ではなく、残りの札を見て引き際を決める遊びにするため。
  const PLACES = [
    { id: 'desk', move: 0, calm: 5, noise: 3, boss: 2 },
    { id: 'pantry', move: 5, calm: 5, noise: 4, boss: 0 },
    { id: 'meeting', move: 5, calm: 7, noise: 0, boss: 2 },
    { id: 'archive', move: 10, calm: 8, noise: 2, boss: 1 },
    { id: 'roof', move: 5, calm: 6, noise: 3, boss: 0 },
    { id: 'nap', move: 15, calm: 8, noise: 4, boss: 0 },
  ];
  const NAP = { break: 60, unit: 5, wake: 2, maxCaught: 2 };
  const MOODS = ['sleepy', 'hungry', 'angry'];

  const openNap = (seed) => ({
    rand: mulberry32(seed), left: NAP.break, banked: 0, fresh: 0, noise: 0, caught: 0,
    place: null, deck: [], visited: [], mood: null, shared: false, over: false,
  });
  const endBreak = (s) => {
    s.banked += s.fresh;
    s.fresh = 0;
    s.place = null;
    s.mood = null;
    s.over = true;
  };
  const goTo = (s, id) => {
    const place = PLACES.find((p) => p.id === id);
    s.left = Math.max(0, s.left - place.move);
    s.visited.push(id);
    s.place = id;
    s.noise = 0;
    s.fresh = 0;
    s.deck = shuffle(s.rand, ['calm', 'noise', 'boss'].flatMap((k) => Array(place[k]).fill(k)));
    if (s.left === 0) endBreak(s);
  };
  const leavePlace = (s) => {
    s.place = null;
    s.fresh = 0;
    if (s.left === 0 || s.visited.length === PLACES.length) endBreak(s);
  };
  const doze = (s) => {
    const card = s.deck.pop();
    s.left -= NAP.unit;
    if (card === 'boss') {
      s.mood = pick(s.rand, MOODS);
      return 'boss';
    }
    if (card === 'noise' && ++s.noise >= NAP.wake) {
      leavePlace(s);
      return 'woken';
    }
    s.fresh += NAP.unit;
    if (s.left <= 0 || s.deck.length === 0) {
      s.banked += s.fresh;
      leavePlace(s);
    }
    return card;
  };
  const getUp = (s) => {
    s.banked += s.fresh;
    leavePlace(s);
  };
  const excuse = (s, mood) => {
    const ok = mood === s.mood;
    if (ok) {
      s.banked += s.fresh + NAP.unit;
      if (mood === 'sleepy') s.shared = true;
    } else s.caught++;
    s.mood = null;
    leavePlace(s);
    if (s.caught >= NAP.maxCaught) s.over = true;
    return ok;
  };
  const napOdds = (s) => {
    const n = s.deck.length || 1;
    const of = (k) => s.deck.filter((c) => c === k).length;
    return { calm: of('calm') / n, noise: of('noise') / n, boss: of('boss') / n };
  };
  const napEnding = (s) => {
    if (s.caught >= NAP.maxCaught) return 'n_moved';
    if (s.shared) return 'n_boss';
    if (s.banked >= 40) return 'n_perfect';
    if (s.banked >= 20) return 'n_fair';
    return s.banked > 0 ? 'n_short' : 'n_none';
  };

  // ── 顔色 ──
  // 値は公式の計測値（mm）。絵も同じ値から描くので、見ても読んでも同じ答えになる。
  const REST = { eye: 3, mouth: 0, brow: 0, ear: 0 };
  const EMOTIONS = [
    { id: 'joy', part: 'mouth', sign: 1 },
    { id: 'anger', part: 'brow', sign: 1 },
    { id: 'sleepy', part: 'eye', sign: -1 },
    { id: 'surprise', part: 'eye', sign: 1 },
    { id: 'hungry', part: 'ear', sign: -1 },
  ];
  const LEVELS = [1.4, 1.2, 1.1, 1.0, 0.9, 0.8, 0.7];
  const faceOf = (id, size) => {
    const e = EMOTIONS.find((x) => x.id === id);
    return e ? { ...REST, [e.part]: Number((REST[e.part] + e.sign * size).toFixed(1)) } : { ...REST };
  };
  const openFaces = (seed) => {
    const rand = mulberry32(seed);
    const targets = shuffle(rand, [...EMOTIONS, ...shuffle(rand, EMOTIONS).slice(0, LEVELS.length - EMOTIONS.length)]);
    const rounds = LEVELS.map((size, i) => {
      const target = targets[i].id;
      const others = shuffle(rand, EMOTIONS.filter((e) => e.id !== target)).slice(0, i < 2 ? 0 : i < 4 ? 1 : 2);
      const ids = [target, ...others.map((e) => e.id), null, null, null].slice(0, 4);
      return { target, faces: shuffle(rand, ids).map((id) => ({ id, ...faceOf(id, size) })) };
    });
    rounds.push({ target: 'leave', faces: Array.from({ length: 4 }, () => ({ id: 'leave', ...REST })) });
    return { rounds, at: 0, score: 0, over: false };
  };
  const pointAt = (s, i) => {
    const round = s.rounds[s.at];
    const ok = round.faces[i].id === round.target;
    if (ok) s.score++;
    s.at++;
    s.over = s.at >= s.rounds.length;
    return { ok, answer: round.faces.findIndex((f) => f.id === round.target), round };
  };
  const faceEnding = (s) => (s.score === s.rounds.length ? 'f_master' : s.score >= 4 ? 'f_mostly' : 'f_human');

  // ── 昇任 ──
  const RANKS = [
    [0, '見習い退庁者'], [3, '退庁係'], [8, '退庁主任'], [15, '退庁係長'],
    [23, '退庁課長'], [32, '退庁次長'], [41, '退庁長官'], [50, '無の大臣'],
  ];
  const rankOf = (count) => RANKS.findLast(([need]) => count >= need)[1];
  const nextRank = (count) => RANKS.find(([need]) => count < need) ?? null;

  return {
    mulberry32, hash, isOpen, endingsAhead,
    ACCEPT, REJECT, PASS, VERDICTS, DESK, RULES, SHIFT, judge, openDesk, deskTotal, stamp, deskEnding,
    PLACES, NAP, MOODS, openNap, goTo, doze, getUp, excuse, napOdds, napEnding,
    REST, EMOTIONS, openFaces, pointAt, faceEnding, RANKS, rankOf, nextRank,
  };
})();

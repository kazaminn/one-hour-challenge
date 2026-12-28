'use strict';
// 物語を読み進める画面。場面を移るたびに保存するので、途中で閉じても続きから読める。
(() => {
  const S = globalThis.LeaveStory;
  const { fox, office } = globalThis.LeaveArt;
  const el = (id) => document.getElementById(id);
  const root = el('content');
  const CHAPTER_NO = ['第一章', '第二章', '第三章', '第四章', '第五章', '第六章', '終章'];
  const REST = { eye: 3, mouth: 0, brow: 0, ear: 0 };

  // ── 保存 ── 以前の版と同じ場所を使い、画面の設定を引き継ぐ。
  const KEY = 'tibesuna-year-end-v1';
  const NEW_TALE = { at: null, f: {}, past: [], said: [], forks: {}, ends: [] };
  const FORKS = new Set(Object.values(S.endings).flatMap((e) => [e.fork, e.near]));
  let save = { theme: 'dark', motion: true, sound: false };
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (stored && typeof stored === 'object') save = { ...save, ...stored };
  } catch { /* 読めない記録は使わない */ }
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 保存できなくても読める */ }
  };
  const bookmark = () => {
    const p = { ...NEW_TALE, ...save.tale };
    return p.at === null || S.scenes[p.at] ? p : { ...p, at: null, past: [] };
  };
  const keep = (p) => { save.tale = p; persist(); };

  // ── 音 ── 既定は切。入れた人にだけ鳴らす。
  let audio;
  const TONES = { stamp: [[90, 0, 0.16, 'square'], [60, 0.02, 0.2, 'sine']], paper: [[1400, 0, 0.03, 'triangle']], voice: [[330, 0, 0.1, 'sine'], [262, 0.09, 0.2, 'sine']] };
  const play = (name) => {
    if (!save.sound) return;
    audio ??= new AudioContext();
    for (const [hz, at, len, type] of TONES[name]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const t = audio.currentTime + at;
      osc.type = type;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + len);
    }
  };

  // ── 部品 ──
  const button = (key, label, note, no, tag) =>
    `<button type="button" class="choice" data-key="${key}"><span class="ordinal" aria-hidden="true">${no}</span><span class="desc"><b>${label}</b>${note ? `<small>${note}</small>` : ''}${tag ? `<small class="tag">${tag}</small>` : ''}</span></button>`;
  const buttons = (list) => list.map(([key, label, note, tag], i) => button(key, label, note, i + 1, tag)).join('');
  const head = (chapter, title) => `<p class="chapter">${chapter}</p><h2 tabindex="-1">${title}</h2>`;
  const url = (name) => `/leave-office/art/${name}.webp`;
  // 挿絵は飾り。場所と出来事は、見出しと本文で分かる。
  const illustration = (name) => `<img class="picture" src="${url(name)}" alt="" width="1280" height="853" decoding="async">`;
  const windows = ({ lit, alt, clock }) => `<div class="night" role="img" aria-label="${alt}">${office(lit, clock)}</div>`;
  const sheet = ({ head: top, title, rows = [], text = '', foot = '' }) => `<div class="paper"><p class="paper-head">${top}</p><p class="paper-title">${title}</p>${
    rows.length ? `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}${text ? `<p class="paper-text">${text}</p>` : ''}${foot ? `<p class="paper-foot">${foot}</p>` : ''}</div>`;
  const PARTS = [['eye', '目'], ['mouth', '口角'], ['brow', '眉間'], ['ear', '耳']];
  const measured = (f) => PARTS.map(([k, name]) => `<i>${name}${f[k] > 0 && k !== 'eye' ? '+' : ''}${f[k].toFixed(1)}</i>`).join(' ');
  const gauge = ({ who, ...face }) => `<div class="gauge"><div class="portrait">${fox({ ...S.cast[who], ...face })}</div><p>${who}の計測値（ミリ）<br><b>${measured(face)}</b><br><small>平常時は ${measured(REST)}</small></p></div>`;
  const talk = ({ who, said }) => `<div class="say${who === 'あなた' ? ' mine' : ''}">${S.cast[who] ? `<div class="portrait">${fox(S.cast[who])}</div>` : ''}<div class="quote"><span>${who}</span>${said.map((t) => `<p>${t}</p>`).join('')}</div></div>`;
  const novel = (lines) => {
    const blocks = [];
    for (const line of lines) {
      if (typeof line === 'string') blocks.push(`<p>${line}</p>`);
      else if (line.paper) blocks.push(sheet(line.paper));
      else if (line.gauge) blocks.push(gauge(line.gauge));
      else {
        const last = blocks.at(-1);
        if (last?.who === line[0]) last.said.push(line[1]);
        else blocks.push({ who: line[0], said: [line[1]] });
      }
    }
    return blocks.map((b) => (typeof b === 'string' ? b : talk(b))).join('');
  };
  const chapterName = (n) => `${CHAPTER_NO[n]}「${S.chapters[n]}」`;
  const given = (value, f) => (typeof value === 'function' ? value(f) : value);
  const on = (key, run) => { const b = root.querySelector(`[data-key="${key}"]`); if (b) b.onclick = run; };
  const turnPage = () => {
    root.querySelector('h2')?.focus();
    window.scrollTo(0, 0);
  };

  // ── 分かれ道 ── 通った分かれ道は、そのときの選び方ごと覚えておく。
  // まだ読んでいない道には、選んだ直後の場面から入る。読んだ場面は、もう一度通らない。
  const reach = (p, fork) => ({ ...p, ...p.forks[fork], at: fork });
  const roads = (p) => Object.entries(S.endings).filter(([id, e]) => e.fork && !p.ends.includes(id)).flatMap(([id, e]) => {
    const from = p.forks[e.fork] ? e.fork : e.near;
    if (!p.forks[from]) return [];
    const choice = S.scenes[from].choices.find(([, , to]) => e.via.includes(to));
    return [{ id, from, choice }];
  });
  const roadList = (p) => (roads(p).length ? `<section class="roads"><h3>選ばなかった道</h3>
      <p>選んだところから、すぐ始まります。前の話を読み直す必要はありません。</p>
      <div class="choices">${roads(p).map(({ id, from, choice: [label] }) => button(`road_${id}`, label, `${chapterName(S.scenes[from].ch)}　${S.scenes[from].title}`, '↪')).join('')}</div></section>` : '');
  const wireRoads = (p) => roads(p).forEach(({ id, from, choice: [, , to, set] }) => on(`road_${id}`, () => {
    const at = reach(p, from);
    open(enter({ ...at, f: { ...at.f, ...set }, past: [...at.past, { at: from, f: at.f }] }, to));
  }));

  // ── 表紙 ──
  const cover = () => {
    const p = bookmark();
    const reading = p.at !== null;
    const read = Object.entries(S.endings).filter(([id]) => p.ends.includes(id));
    const finished = p.ends.includes('all');
    document.body.dataset.view = 'cover';
    root.innerHTML = `<div class="page"><h2 class="sr-only" tabindex="-1">表紙</h2>${windows(finished ? S.dark : S.cover)}
      <p>仕事は終わった。上着も着た。あとは、帰るだけ。</p>
      <div class="choices">${buttons([...(reading ? [['resume', '続きから読む', `${chapterName(S.scenes[p.at].ch)}　${S.scenes[p.at].title}`]] : []), ['new', reading || read.length ? '最初から読む' : '読みはじめる', '']])}</div>
      <p class="note">最後まで十五分ほど。途中の分かれ道は、それぞれ短い別の結末に続きます。読み終えたら分かれ道に戻って、続きを読めます。</p>
      ${finished || !reading ? roadList(p) : ''}
      ${read.length ? `<section class="roads"><h3>読んだ結末</h3><ul>${read.map(([, e]) => `<li>${e.name}</li>`).join('')}</ul></section>` : ''}</div>`;
    on('resume', () => open(p));
    on('new', () => open(enter({ ...NEW_TALE, forks: p.forks, ends: p.ends }, S.first)));
    if (finished || !reading) wireRoads(p);
  };

  // ── 本文 ──
  const enter = (p, to) => ({
    ...p, at: to,
    forks: FORKS.has(to) ? { ...p.forks, [to]: { f: p.f, said: p.said, past: p.past } } : p.forks,
  });
  // 一度どこかの結末まで読んだ人にだけ、まだ読んでいない道を知らせる。
  const unread = (p, to) => p.ends.length > 0 && Object.entries(S.endings).some(([id, e]) => e.via?.includes(to) && !p.ends.includes(id));
  const page = (p) => {
    keep(p);
    const { at, f, past, said } = p;
    const s = S.scenes[at];
    const before = S.scenes[past.at(-1)?.at];
    const picture = s.lit ? windows({ ...s, clock: given(s.time, f) }) : s.art && s.art !== before?.art ? illustration(s.art) : '';
    document.body.dataset.view = 'story';
    root.innerHTML = `<div class="page"><p class="where">${[given(s.time, f), given(s.place, f)].filter(Boolean).join('　')}</p>${head(chapterName(s.ch), s.title)}${picture}
      <div class="lines">${novel(s.lines(f, said.length))}</div>
      <div class="${s.verdict ? 'verdicts' : 'choices'}" role="group" aria-label="${s.verdict ? '判定' : 'あなたの行動'}">${buttons(s.choices.map(([label, note, to], i) => [i, given(label, f), note, s.choices.length > 1 && unread(p, to) ? 'まだ読んでいない道' : '']))}</div>
      ${s.ask ? `<div id="ask">${button('ask', '「お先に失礼します」と言ってみる', '', 0)}</div>` : ''}
      ${past.length ? '<div class="actions"><button type="button" id="back">↩ 一つ前の場面に戻る</button></div>' : ''}</div>`;
    s.choices.forEach(([, , to, set], i) => on(i, () => {
      play(s.verdict ? 'stamp' : 'paper');
      const next = { ...bookmark(), f: { ...f, ...set }, past: [...past, { at, f }] };
      if (to.startsWith('fin:')) finish(next, to.slice(4));
      else page(enter(next, to));
    }));
    on('ask', () => {
      play('voice');
      const now = bookmark();
      if (!now.said.includes(at)) keep({ ...now, said: [...now.said, at] });
      el('ask').innerHTML = `<div class="answer" tabindex="-1">${novel(s.ask(f))}</div>`;
      el('ask').querySelector('.answer').focus();
    });
    if (past.length) el('back').onclick = () => page({ ...bookmark(), ...past.at(-1), past: past.slice(0, -1) });
    turnPage();
    preload(s);
  };
  // 次の場面の絵を先に読んでおく。スマホで、絵だけ遅れて出るのを防ぐ。
  const preload = (s) => {
    if (typeof Image === 'undefined') return;
    for (const [, , to] of s.choices) {
      const art = S.scenes[to]?.art;
      if (art && art !== s.art) new Image().src = url(art);
    }
  };
  const finish = (p, id) => {
    const e = S.endings[id];
    const ends = p.ends.includes(id) ? p.ends : [...p.ends, id];
    // 最後の結末をまだ読んでいなければ、しおりを分かれ道に置く。閉じても「続きから読む」で戻れる。
    const more = !ends.includes('all');
    const next = more ? { ...reach(p, e.fork), ends } : { ...NEW_TALE, forks: p.forks, ends };
    keep(next);
    document.body.dataset.view = 'story';
    root.innerHTML = `<div class="page">${head(e.fork ? '結末' : '最後の結末', e.name)}${e.fork ? '' : windows(S.dark)}${sheet({ head: '庁舎管理 第50号', title: '消灯記録簿', rows: e.rows })}
      ${more ? `<p>この話は、ここで終わりです。分かれ道に戻ると、続きが読めます。</p>
      <div class="choices">${button('return', '分かれ道に戻る', `${chapterName(S.scenes[e.fork].ch)}　${S.scenes[e.fork].title}`, 1)}</div>`
    : `<p>${roads(next).length ? 'お疲れさまでした。' : 'お疲れさまでした。全部の道を読み終えました。'}</p>${roadList(next)}`}
      <div class="actions"><a class="button" href="#">表紙へ</a></div></div>`;
    if (more) on('return', () => page(next));
    else wireRoads(next);
    play('stamp');
    turnPage();
  };

  // ── 画面の切りかえ ── ブラウザーの「戻る」で表紙に帰れるように、ハッシュで持つ。
  const STORY = '#yomu';
  const open = (p) => {
    page(p);
    if (location.hash !== STORY) location.hash = STORY;
  };
  const show = () => {
    const p = bookmark();
    if (location.hash === STORY && p.at !== null) page(p);
    else cover();
  };
  window.addEventListener('hashchange', () => {
    if (location.hash === STORY && document.body.dataset.view === 'story') return;
    show();
    turnPage();
  });

  // ── 設定 ──
  const settings = {
    sound: () => [`音：${save.sound ? 'ON' : 'OFF'}`, save.sound],
    motion: () => [`演出：${save.motion ? 'ON' : 'OFF'}`, save.motion],
  };
  const showSettings = () => {
    document.documentElement.dataset.theme = save.theme;
    document.body.classList.toggle('motion-off', !save.motion);
    el('theme').textContent = save.theme === 'dark' ? '☀ ライト' : '☾ ダーク';
    for (const [id, read] of Object.entries(settings)) {
      const [label, pressed] = read();
      el(id).textContent = label;
      el(id).setAttribute('aria-pressed', String(pressed));
    }
  };
  const change = (key, value) => () => {
    save[key] = value();
    persist();
    showSettings();
    if (key === 'sound') play('stamp');
  };
  el('theme').onclick = change('theme', () => (save.theme === 'dark' ? 'light' : 'dark'));
  el('sound').onclick = change('sound', () => !save.sound);
  el('motion').onclick = change('motion', () => !save.motion);
  el('skip').onclick = (e) => {
    e.preventDefault();
    root.focus();
  };
  // 数字キーは、本文の中にフォーカスがあるときだけ受け取る。0 は「お先に失礼します」。
  root.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^[0-9]$/.test(e.key)) return;
    if (e.key === '0') root.querySelector('[data-key="ask"]')?.click();
    else [...root.querySelectorAll('.choices > .choice, .verdicts > .choice')].filter((b) => !b.closest('.roads'))[Number(e.key) - 1]?.click();
  });

  showSettings();
  show();
})();

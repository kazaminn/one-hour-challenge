'use strict';
// 業務一覧と、本編・窓口・昼寝・顔色の画面。物語の進行は index.html、判定は logic.js が受け持つ。
(() => {
  const L = globalThis.KaiseiLogic;
  const K = globalThis.Kaisei;
  const S = globalThis.KaiseiStory;
  const { fox, office } = globalThis.KaiseiArt;
  const T = window.TibesunaDesk;
  const { el, escape, announce, persist, save } = T;
  const mode = el('mode');
  const hub = el('hub');
  const pickAny = (list) => list[Math.floor(Math.random() * list.length)];
  const seedNow = () => Math.floor(Math.random() * 2 ** 32);
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const focusHeading = (root) => root.querySelector('h2')?.focus();
  // 番号はCSSのカウンターに任せない。書類だけ差し替えたとき、判定ボタンの番号が数字キーとずれるため。
  const buttons = (list) => list.map(([key, label, note = ''], i) =>
    `<button type="button" class="choice" data-key="${key}"><span class="ordinal" aria-hidden="true">${i + 1}</span><span class="desc"><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span></button>`).join('');
  const stat = (label, value) => `<div class="stat"><small>${label}</small><b>${value}</b></div>`;
  const head = (chapter, title) => `<div class="chapter">${chapter}</div><h2 tabindex="-1">${title}</h2>`;
  // Illustrations are decorative: adjacent work titles and text convey the information.
  const illustration = (name, className = 'work-scene') => `<img class="${className}" src="${T.art[name]}" alt="" decoding="async"${className === 'work-art' ? ' loading="lazy"' : ''}>`;

  // ── 音 ── 既定は切。入れた人にだけ鳴らす。
  let audio;
  const TONES = { stamp: [[90, 0, 0.16, 'square'], [60, 0.02, 0.2, 'sine']], paper: [[1400, 0, 0.03, 'triangle']], good: [[660, 0, 0.08, 'sine'], [990, 0.08, 0.12, 'sine']], bad: [[220, 0, 0.14, 'sawtooth'], [165, 0.12, 0.22, 'sawtooth']], sleep: [[330, 0, 0.25, 'sine'], [262, 0.2, 0.35, 'sine']] };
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
  globalThis.KaiseiSound = play;
  const showSound = () => {
    el('sound').textContent = `音：${save.sound ? 'ON' : 'OFF'}`;
    el('sound').setAttribute('aria-pressed', String(save.sound));
  };
  el('sound').onclick = () => {
    save.sound = !save.sound;
    persist();
    showSound();
    play('stamp');
  };

  // ── 辞令と表彰 ──
  const TOTAL = Object.keys(T.allEndings).length;
  const seen = () => save.ends.filter((id) => T.allEndings[id]).length;
  let medals = T.medalsGot();
  globalThis.KaiseiAfterEnding = (fresh) => {
    if (seen() >= TOTAL / 2) T.keepDoc('d29');
    if (seen() >= TOTAL) T.keepDoc('d30');
    const now = T.medalsGot();
    const gained = K.medals.filter((m) => now.has(m.id) && !medals.has(m.id));
    medals = now;
    const lines = gained.map((m) => `表彰「${m.name}」　${m.text}`);
    if (fresh && L.rankOf(seen()) !== L.rankOf(seen() - 1)) lines.unshift(`辞令「${L.rankOf(seen())}」に任ずる。仕事は、増える。`);
    const body = (mode.hidden ? el('scene') : mode).querySelector('.end-body');
    if (lines.length && body) body.insertAdjacentHTML('afterbegin', `<ul class="orders">${lines.map((l) => `<li>${escape(l)}</li>`).join('')}</ul>`);
    T.renderCollection();
    if (!hub.hidden) showHub();
  };

  // ── 画像の証明書 ──
  const wrap = (ctx, text, width) => {
    const lines = [''];
    for (const ch of text) {
      if (ch === '\n' || ctx.measureText(lines.at(-1) + ch).width > width) lines.push('');
      if (ch !== '\n') lines[lines.length - 1] += ch;
    }
    return lines;
  };
  const loadImage = (src) => new Promise((ok, ng) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = ng;
    img.src = src;
  });
  globalThis.KaiseiCertificate = async ({ title, result, rows }, file) => {
    const W = 1200;
    const H = 1200;
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = canvas.getContext('2d');
    const serif = '"Yu Mincho","Hiragino Mincho ProN","Noto Serif JP",serif';
    ctx.fillStyle = '#f7f1e3';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#a17a3e';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 50, W - 100, H - 100);
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#25353a';
    let y = 100;
    const put = (text, size, weight, gap, width = W - 200) => {
      ctx.font = `${weight} ${size}px ${serif}`;
      for (const line of wrap(ctx, text, width)) {
        ctx.fillText(line, 100, y);
        y += size * 1.6;
      }
      y += gap;
    };
    put(`チベスナ王国　${title}`, 30, 400, 20);
    put(result.name, 58, 800, 16);
    put(result.text, 30, 400, 20);
    put(result.line, 32, 700, 24);
    for (const [k, v] of rows) put(`${k}：${v}`, 27, 400, 0, W - 520);
    const face = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(fox({ look: save.runs }).replace('<svg ', '<svg width="400" height="444" '))}`);
    ctx.drawImage(face, W - 370, H - 390, 270, 300);
    ctx.save();
    ctx.translate(240, H - 170);
    ctx.rotate(-0.07);
    ctx.font = `800 44px ${serif}`;
    const w = ctx.measureText(result.stamp).width + 60;
    ctx.strokeStyle = '#8f3c2c';
    ctx.fillStyle = '#8f3c2c';
    ctx.lineWidth = 6;
    ctx.strokeRect(-130, -20, w, 90);
    ctx.fillText(result.stamp, -100, 0);
    ctx.restore();
    canvas.toBlob((blob) => {
      T.saveBlob(blob, file);
      announce('画像を保存しました');
    }, 'image/png');
  };

  // ── 結果画面（窓口・昼寝・顔色で共通） ──
  const showResult = ({ id, chapter, title, rows, note = '', marks = '', again }) => {
    const result = T.allEndings[id];
    const fresh = T.keepEnding(id);
    const all = [['案件番号', T.caseNumber('年特-2026-')], ...rows, ['結果', result.name], ['麦酒の状況', result.beer], ['職員の感情', '無']];
    mode.innerHTML = `<div class="panel">${head(`${chapter}　${result.code}${fresh ? '<span class="tag">新しい結末・窓が一つ消えた</span>' : ''}`, escape(result.name))}
      <div class="end-body">${illustration(result.art)}<p class="narrative">${escape(result.text)}</p><div class="quote"><span>王国民</span>${escape(result.line)}</div>
      ${note}${T.reportCard(result, all, title)}
      <div class="actions"><button type="button" class="primary" id="again">もう一度</button><button type="button" id="copy">報告書をコピー</button><button type="button" id="download">報告書を保存</button><button type="button" id="image">画像で保存</button><button type="button" id="print">印刷</button><a class="button" href="#ichiran">業務一覧へ</a></div></div></div>`;
    el('again').onclick = again;
    T.wireReport({
      text: () => [`チベスナ王国　${title}`, ...all.map(([k, v]) => `${k}：${v}`), ...(marks ? [marks] : []), '', result.text, '', `【${result.stamp}】`].join('\n'),
      file: `チベスナ王国-${title}-${result.code}`,
      image: () => ({ title, result, rows }),
    });
    play('stamp');
    announce(`結末 ${result.name}`);
    focusHeading(mode);
    globalThis.KaiseiAfterEnding(fresh);
  };

  // ── 窓口 ──
  const DESK_TITLES = { shift: '通常受付', daily: '本日の窓口', endless: '無限残業' };
  const deskMenu = () => {
    const done = save.stats.dailyDate === today();
    mode.innerHTML = `<div class="panel">${head('第二号業務', '窓口を、閉めさせてください。')}
      ${illustration('counter')}
      <div class="counter"><div class="portrait">${fox({ look: 1, trait: '眼鏡' })}</div><div class="quote"><span>前任者の引継ぎメモ</span>「書類を見て、規程を見て、判を押す。それだけです。規程は、増えます。」</div></div>
      <p class="narrative">持ち込まれた書類を「受理」「差戻し」「よそへ回す」に分ける仕事です。規程は四件ごとに改正され、新しい規程ほど強くなります。間違えると始末書。三枚で、窓口ごと反省します。\n制限時間はありません。</p>
      <div class="choices" role="group" aria-label="受付の種類">
        ${buttons([
          ['shift', '通常受付', `二十件。改正は五回。${save.stats.desk ? `最高 ${save.stats.desk}/20件` : ''}`],
          ['daily', '本日の窓口', done ? `きょうの記録 ${save.stats.dailyBest}/20件。何度でも挑めます。` : '二十件。日付で中身が決まり、きょうは全国民が同じ書類をさばく。'],
          ['endless', '無限残業', `規程が増えたり消えたりしながら、始末書三枚まで続く。${save.stats.endless ? `最高 ${save.stats.endless}件` : ''}`],
        ])}
      </div></div>`;
    for (const key of Object.keys(DESK_TITLES)) mode.querySelector(`[data-key="${key}"]`).onclick = () => runDesk(key);
  };

  const SEAL_MARK = {
    公印: '<span class="ink round">王国<br>之印</span>', 認印: '<span class="ink oval">認</span>',
    肉球: '<span class="ink paw"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 19c7 0 11 6 11 11 0 6-6 5-11 5S9 36 9 30c0-5 4-11 11-11Z"/><circle cx="8" cy="17" r="4.5"/><circle cx="16" cy="9" r="4.5"/><circle cx="26" cy="9" r="4.5"/><circle cx="33" cy="17" r="4.5"/></svg></span>',
    なし: '<span class="ink blank"></span>',
  };
  const sheets = (n) => `<span class="sheets" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
  const paper = (d) => `<div class="counter"><div class="portrait">${fox({ look: d.look, trait: d.trait })}</div><div class="quote"><span>${escape(d.name)}</span>${escape(d.line)}</div></div>
    <article class="paper"><div class="paper-head"><span>様式 第${d.form}号</span>${d.urgent ? '<strong class="urgent">至急</strong>' : ''}</div>
      <h3 id="doc-title" tabindex="-1">${escape(d.subject)}</h3>
      <dl><dt>申請者</dt><dd>${escape(d.name)}${d.trait === 'なし' ? '' : `（${d.trait}）`}</dd><dt>日付</dt><dd>12月${d.day}日</dd><dt>添付</dt><dd>記載 ${d.claimed}件／届いたもの ${d.attached}件${sheets(d.attached)}</dd><dt>印</dt><dd>${d.seal}</dd></dl>
      <div class="seal-box" aria-hidden="true">${SEAL_MARK[d.seal]}</div></article>`;
  const article = (r) => `第${L.RULES.indexOf(r) + 1}条`;

  const runDesk = (kind) => {
    const s = L.openDesk(kind, kind === 'daily' ? L.hash(today()) : seedNow(), K.desk);
    const marks = [];
    let last = '<p>きょうの日付は、12月28日です。</p>';
    mode.innerHTML = `<div class="panel desk">${head(`第二号業務　${DESK_TITLES[kind]}`, '次の方、どうぞ。')}
      <div class="stats" id="desk-stats"></div><div class="feedback" id="desk-last"></div>
      <div class="desk-grid"><div id="desk-doc"></div>
        <section class="rules" aria-labelledby="rules-title"><h3 id="rules-title">現在の規程</h3><p class="tiny">上から順に見て、最初に当てはまった規程に従う。どれにも当てはまらなければ、受理。</p><ol id="desk-rules"></ol></section></div>
      <div class="verdicts" id="desk-verdicts" role="group" aria-label="判定">${buttons(L.VERDICTS.map((v) => [v, v]))}</div></div>`;

    const paint = () => {
      const total = L.deskTotal(s);
      el('desk-stats').innerHTML = stat('受付', `${s.count + 1}${total === Infinity ? '件目' : `/${total}`}`) + stat('始末書', `${s.mistakes}/${L.DESK.maxMistakes}`) + stat('連続で適正', s.streak);
      el('desk-last').innerHTML = last;
      el('desk-rules').innerHTML = s.active.map((r) => `<li>${s.fresh.includes(r.id) ? '<span class="tag">新</span>' : ''}<b>${article(r)}</b> ${r.text}</li>`).join('');
      el('desk-verdicts').hidden = Boolean(s.notice);
      if (!s.notice) {
        el('desk-doc').innerHTML = paper(s.doc);
        return;
      }
      const text = kind === 'shift' ? K.desk.notices[s.wave] : { title: s.wave === 0 ? '受付開始' : `改正第${s.wave + 1}号`, text: s.wave === 0 ? K.desk.notices[0].text : K.desk.laterNotice };
      el('desk-doc').innerHTML = `<div class="notice"><h3 id="notice-title" tabindex="-1">${text.title}</h3><p>${text.text}</p><ul>${s.notice.add.map((r) => `<li><span class="tag">新</span>${r.text}</li>`).join('')}${s.notice.repeal.map((r) => `<li><span class="tag gone">廃止</span><s>${r.text}</s></li>`).join('')}</ul>${buttons([['open', '規程を読んだ。窓口を開ける']])}</div>`;
      mode.querySelector('[data-key="open"]').onclick = () => {
        s.notice = null;
        paint();
        el('doc-title').focus();
      };
    };

    const press = (verdict) => {
      const r = L.stamp(s, verdict);
      marks.push(r.ok ? '◯' : '✕');
      const why = r.rule ? `${article(r.rule)}「${r.rule.text}」` : 'どの規程にも当てはまらない書類';
      last = r.ok
        ? `<p class="ok"><b>◯ 適正</b>　${verdict}。${pickAny(K.desk.thanks[verdict])}</p>`
        : `<p class="ng"><b>✕ 始末書</b>　正しくは「${r.expected}」。${why}でした。</p>`;
      play(r.ok ? 'stamp' : 'bad');
      if (!r.ok) T.keepDoc('d20');
      if (s.wave >= 4) T.keepDoc('d19');
      if (s.over) return finishDesk(kind, s, marks);
      paint();
      // 規程まで読み進めた位置のままだと、次の書類が画面の上に隠れる。
      if (el('desk-last').getBoundingClientRect().top < 0) el('desk-last').scrollIntoView({ block: 'start' });
      const outcome = r.ok ? '適正。' : `始末書。正しくは${r.expected}。${why}。`;
      if (s.notice) el('notice-title').focus();
      announce(s.notice ? `${outcome}規程が改正されました。` : `${outcome}次の書類、${s.doc.subject}。`);
    };
    for (const v of L.VERDICTS) mode.querySelector(`[data-key="${v}"]`).onclick = () => press(v);
    paint();
    el('notice-title').focus();
  };

  const finishDesk = (kind, s, marks) => {
    const st = save.stats;
    st.streak = Math.max(st.streak, s.best);
    if (kind === 'shift') st.desk = Math.max(st.desk, s.correct);
    if (kind === 'endless') st.endless = Math.max(st.endless, s.correct);
    if (kind === 'daily') {
      st.dailyBest = st.dailyDate === today() ? Math.max(st.dailyBest, s.correct) : s.correct;
      st.dailyDate = today();
      if (s.mistakes === 0) st.dailyClean++;
    }
    const line = marks.join('');
    showResult({
      id: L.deskEnding(s), chapter: '窓口業務　終了通知', title: `${DESK_TITLES[kind]}　実施報告書`,
      rows: [...(kind === 'daily' ? [['受付日', today()]] : []), ['適正に処理した書類', `${s.correct}件`], ['始末書', `${s.mistakes}枚`], ['連続で適正', `${s.best}件`]],
      note: `<p class="marks" role="img" aria-label="判定の並び。適正${s.correct}件、始末書${s.mistakes}枚">${line}</p>`, marks: line, again: () => runDesk(kind),
    });
  };

  // ── 昼寝 ──
  const napMenu = () => {
    mode.innerHTML = `<div class="panel">${head('第三号業務', '昼寝を、させてください。')}
      ${illustration('nap')}
      <div class="counter"><div class="portrait">${fox({ asleep: true, look: 2 })}</div><div class="quote"><span>昼寝課</span>「休憩は六十分です。寝る場所は、各自でご用意ください。」</div></div>
      <p class="narrative">場所を選び、「あと五分」を何回言えるかの勝負です。起きて移動すれば、そこまでの昼寝が記録されます。物音が二回で目が覚め、その場所のぶんは記録されません。課長に二度見つかると、異動です。\n次に何が起きるかの割合は、いつも画面に出ています。</p>
      <div class="choices">${buttons([['go', '休憩に入る', save.stats.nap ? `最高記録 ${save.stats.nap}分` : 'まだ、誰も寝ていない。']])}</div></div>`;
    mode.querySelector('[data-key="go"]').onclick = runNap;
  };

  const percent = (n) => `${Math.round(n * 100)}%`;
  const runNap = () => {
    const s = L.openNap(seedNow());
    let story = '休憩の合図が鳴った。廊下を、無表情が静かに、しかし速く歩いている。';
    T.keepDoc('d24');

    const choosing = () => `<p class="narrative">${escape(story)}</p><div class="choices" role="group" aria-label="昼寝の場所">${buttons(L.PLACES.filter((p) => !s.visited.includes(p.id)).map((p) => [p.id, K.nap.places[p.id].name, `${K.nap.places[p.id].text}<br>移動${p.move}分・安眠${p.calm}／物音${p.noise}／課長${p.boss}`]))}</div>
      <div class="actions"><button type="button" data-key="finish">休憩を切り上げる</button></div>`;
    const sleeping = () => {
      const o = L.napOdds(s);
      return `<div class="counter"><div class="portrait">${fox({ asleep: true, look: 2 })}</div><p class="narrative">${escape(story)}</p></div>
        <div class="odds"><p>次の五分：安眠 ${percent(o.calm)}・物音 ${percent(o.noise)}・課長 ${percent(o.boss)}</p><div class="odds-bar" aria-hidden="true"><i class="calm" style="flex:${o.calm}"></i><i class="noise" style="flex:${o.noise}"></i><i class="boss" style="flex:${o.boss}"></i></div><p class="tiny">この場所での物音：${s.noise}/${L.NAP.wake}　まだ記録していない昼寝：${s.fresh}分</p></div>
        <div class="choices">${buttons([['doze', 'あと五分', '目を閉じる。'], ['up', s.fresh ? `起きて、${s.fresh}分を記録する` : 'やっぱり起きる', '場所を変える。']])}</div>`;
    };
    const caught = () => {
      const shown = { sleepy: { eye: 2.2 }, hungry: { ear: -0.8 }, angry: { brow: 0.9 } }[s.mood];
      return `<div class="counter"><div class="portrait">${fox({ look: 5, ...shown })}</div><div><p class="narrative">${escape(K.nap.boss)}</p><p class="clue">よく見ると、${escape(K.nap.moods[s.mood])}</p></div></div>
        <div class="choices" role="group" aria-label="課長への言い訳">${buttons(L.MOODS.map((m) => [m, escape(K.nap.excuses[m].label)]))}</div>`;
    };
    const on = (key, fn) => {
      const b = mode.querySelector(`[data-key="${key}"]`);
      if (b) b.onclick = () => { fn(); next(); };
    };
    const next = () => {
      if (s.over) {
        save.stats.nap = Math.max(save.stats.nap, s.banked);
        return showResult({
          id: L.napEnding(s), chapter: '昼寝業務　終了通知', title: '昼寝業務　実施報告書',
          rows: [['昼寝の合計', `${s.banked}分`], ['使った場所', s.visited.map((v) => K.nap.places[v].name).join('、') || 'なし'], ['課長に見つかった回数', `${s.caught}回`]],
          note: `<p class="clue">${escape(story)}</p>`, again: runNap,
        });
      }
      const place = s.place && K.nap.places[s.place].name;
      mode.innerHTML = `<div class="panel">${head(`第三号業務　${place ?? '廊下'}`, s.mood ? '課長である。' : place ? `${place}で、寝ている。` : '次は、どこで寝よう。')}
        <div class="stats">${stat('休憩の残り', `${s.left}分`)}${stat('記録した昼寝', `${s.banked}分`)}${stat('見つかった', `${s.caught}/${L.NAP.maxCaught}`)}</div>
        ${s.mood ? caught() : s.place ? sleeping() : choosing()}</div>`;
      for (const p of L.PLACES) on(p.id, () => { L.goTo(s, p.id); story = `${K.nap.places[p.id].name}に着いた。横になると、天井も無表情である。`; });
      on('finish', () => { story = '時計を見て、静かに自席へ戻った。'; s.over = true; });
      on('doze', () => {
        const at = s.place;
        const got = L.doze(s);
        story = got === 'boss' ? '' : pickAny(K.nap[got]);
        if (got === 'calm' && s.over) story += '休憩の終わりを告げる音がした。';
        if (at === 'nap') T.keepDoc('d15');
        play(got === 'calm' ? 'sleep' : got === 'noise' ? 'paper' : 'bad');
      });
      on('up', () => { const got = s.fresh; L.getUp(s); story = got ? `${got}分を記録した。頬に、書類の跡がついている。` : '一分も寝ずに、起き上がった。'; });
      for (const m of L.MOODS) on(m, () => {
        const ok = L.excuse(s, m);
        story = K.nap.excuses[m][ok ? 'win' : 'lose'] + (ok ? '昼寝は、五分おまけして記録された。' : 'ここでの昼寝は、記録されなかった。');
        T.keepDoc('d25');
        play(ok ? 'good' : 'bad');
      });
      focusHeading(mode);
      announce(story);
    };
    next();
  };

  // ── 顔色 ──
  const faceMenu = () => {
    mode.innerHTML = `<div class="panel">${head('第四号業務', '顔色を、うかがわせてください。')}
      ${illustration('faces')}
      <div class="counter"><div class="portrait">${fox({ look: 3 })}</div><div class="quote"><span>表情計測係</span>「こちらが、満面の笑みです。」</div></div>
      <p class="narrative">王国民の表情は、ほとんど変わりません。変わるのは、〇コンマ数ミリです。四名の中から、言われた気持ちの一名を見つけてください。全八問。\n見た目で難しければ「計測値を表示」を押すと、数字でも見分けられます。</p>
      <div class="choices">${buttons([['go', '計測を始める', save.stats.faces ? `最高 ${save.stats.faces}/8問` : '']])}</div></div>`;
    mode.querySelector('[data-key="go"]').onclick = runFaces;
  };

  const PARTS = [['eye', '目'], ['mouth', '口角'], ['brow', '眉間'], ['ear', '耳']];
  const measured = (f) => PARTS.map(([k, name]) => `${name}${f[k] > 0 && k !== 'eye' ? '+' : ''}${f[k].toFixed(1)}`).join(' ');
  const runFaces = () => {
    const s = L.openFaces(seedNow());
    T.keepDoc('d26');
    const ask = () => {
      const round = s.rounds[s.at];
      const e = K.faces.emotions[round.target];
      const look = s.at;
      mode.innerHTML = `<div class="panel">${head(`第四号業務　第${s.at + 1}問／全${s.rounds.length}問`, `この中で、${e.name}のは誰？`)}
        <div class="feedback" id="face-feedback"><p>見分け方：${e.word}のときは、${e.chart}。</p></div>
        <div class="lineup" role="group" aria-label="四名の王国民">${round.faces.map((f, i) => `<button type="button" class="face" data-key="${i}" aria-label="${i + 1}番。計測値、${measured(f)}">${fox({ ...f, look })}<span class="face-no">${i + 1}番</span><span class="measure" ${save.measure ? '' : 'hidden'}>${measured(f)}</span></button>`).join('')}</div>
        <div class="reference"><div class="portrait small">${fox({ look })}</div><p class="tiny">平常時の顔（${measured(L.REST)}）</p></div>
        <div class="actions"><button type="button" id="measure" aria-pressed="${save.measure}">計測値を表示：${save.measure ? 'ON' : 'OFF'}</button></div></div>`;
      el('measure').onclick = () => {
        save.measure = !save.measure;
        persist();
        for (const m of mode.querySelectorAll('.measure')) m.hidden = !save.measure;
        el('measure').setAttribute('aria-pressed', String(save.measure));
        el('measure').textContent = `計測値を表示：${save.measure ? 'ON' : 'OFF'}`;
      };
      round.faces.forEach((_, i) => { mode.querySelector(`[data-key="${i}"]`).onclick = () => reveal(i); });
      focusHeading(mode);
    };
    const reveal = (i) => {
      const r = L.pointAt(s, i);
      const all = r.round.target === 'leave';
      const text = all ? K.faces.finale : `${pickAny(r.ok ? K.faces.right : K.faces.wrong)}${r.ok ? '' : `正解は${r.answer + 1}番でした。`}`;
      mode.querySelectorAll('.face').forEach((b, n) => {
        b.disabled = true;
        const f = r.round.faces[n];
        if (all || n === r.answer) b.classList.add('answer');
        b.querySelector('.measure').hidden = false;
        b.querySelector('.face-no').textContent = `${n + 1}番　${f.id ? K.faces.emotions[f.id].word : '平常'}`;
      });
      el('face-feedback').innerHTML = `<p class="${r.ok ? 'ok' : 'ng'}"><b>${r.ok ? '◯' : '✕'}</b>　${text}</p>`;
      el('measure').parentElement.innerHTML = `<button type="button" class="primary" id="face-next">${s.over ? '結果を見る' : '次の問題へ'}</button>`;
      el('face-next').onclick = () => {
        if (!s.over) return ask();
        save.stats.faces = Math.max(save.stats.faces, s.score);
        T.keepDoc('d27');
        showResult({ id: L.faceEnding(s), chapter: '顔色業務　終了通知', title: '表情計測業務　実施報告書', rows: [['見分けた数', `${s.score}/${s.rounds.length}問`]], again: runFaces });
      };
      play(r.ok ? 'good' : 'bad');
      announce(text);
      el('face-next').focus();
    };
    ask();
  };

  // ── 本編 ── 場面を移るたびに保存するので、途中で閉じても続きから読める。
  const CHAPTER_NO = ['第一章', '第二章', '第三章', '第四章', '第五章', '第六章', '第七章', '終章'];
  const NEW_STORY = { at: null, f: {}, past: [], marks: [], done: false };
  const bookmark = () => {
    const p = { ...NEW_STORY, ...save.story };
    return p.at === null || S.scenes[p.at] ? p : { ...NEW_STORY, done: p.done };
  };
  const keepStory = (p) => { save.story = p; persist(); };
  const chapterName = (n) => `${CHAPTER_NO[n]}「${S.chapters[n]}」`;
  const windows = ({ lit, alt }) => `<div class="work-scene night" role="img" aria-label="${alt}">${office(lit)}</div>`;
  const sheet = ({ head: top, title, rows = [], text = '', foot = '' }) => `<div class="paper"><div class="paper-head"><span>${top}</span></div><p class="paper-title">${title}</p>
    ${rows.length ? `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}${text ? `<p class="paper-text">${text}</p>` : ''}${foot ? `<p class="paper-foot">${foot}</p>` : ''}</div>`;
  const gaugeOf = ({ who, ...face }) => `<div class="counter gauge"><div class="portrait">${fox({ ...S.cast[who], ...face })}</div><p>${who}の計測値<br><b>${measured(face)}</b><br><span class="tiny">平常時は ${measured(L.REST)}</span></p></div>`;
  const talk = ({ who, said }) => `<div class="say">${S.cast[who] ? `<div class="portrait">${fox(S.cast[who])}</div>` : ''}<div class="quote${who === 'あなた' ? ' mine' : ''}"><span>${who}</span>${said.map((t) => `<p>${t}</p>`).join('')}</div></div>`;
  const novel = (lines) => {
    const blocks = [];
    for (const line of lines) {
      if (typeof line === 'string') blocks.push(`<p>${line}</p>`);
      else if (line.paper) blocks.push(sheet(line.paper));
      else if (line.gauge) blocks.push(gaugeOf(line.gauge));
      else {
        const last = blocks.at(-1);
        if (last?.who === line[0]) last.said.push(line[1]);
        else blocks.push({ who: line[0], said: [line[1]] });
      }
    }
    return blocks.map((b) => (typeof b === 'string' ? b : talk(b))).join('');
  };
  const storyMenu = () => {
    const p = bookmark();
    const reading = p.at !== null;
    const reached = p.marks.map((m, n) => m && ['mark' + n, chapterName(n), 'ここから読み直す。選んだことは、そのときのまま。']).filter(Boolean);
    mode.innerHTML = `<div class="panel novel">${head('本編', S.title)}${windows(S.scenes.c1leave)}
      <p>${S.lead}</p><p>${S.note}</p>
      <div class="choices">${buttons([...(reading ? [['resume', '続きから読む', chapterName(S.scenes[p.at].ch)]] : []), ['new', reading || p.done ? '最初から読む' : '読みはじめる', reading ? '読みかけの続きは、消えます。' : '']])}</div>
      ${reached.length > 1 ? `<details class="chapters"><summary>章を選ぶ</summary><div class="choices">${buttons(reached)}</div></details>` : ''}</div>`;
    if (reading) mode.querySelector('[data-key="resume"]').onclick = () => page(p);
    mode.querySelector('[data-key="new"]').onclick = () => enter({ ...NEW_STORY, done: p.done, marks: p.marks }, S.first);
    p.marks.forEach((m, n) => {
      const b = mode.querySelector(`[data-key="mark${n}"]`);
      if (b) b.onclick = () => page({ ...p, at: m.at, f: m.f, past: [] });
    });
  };
  const enter = (p, to) => {
    const { ch } = S.scenes[to];
    const marks = [...p.marks];
    if (p.at === null || S.scenes[p.at].ch !== ch) marks[ch] = { at: to, f: p.f };
    page({ ...p, at: to, marks });
  };
  const page = (p) => {
    keepStory(p);
    const { at, f, past } = p;
    const s = S.scenes[at];
    const before = S.scenes[past.at(-1)?.at];
    const picture = s.lit ? windows(s) : s.art && s.art !== before?.art ? illustration(s.art) : '';
    const time = typeof s.time === 'function' ? s.time(f) : s.time;
    mode.innerHTML = `<div class="panel novel"><p class="where">${[time, s.place].filter(Boolean).join('　')}</p>${head(`本編　${chapterName(s.ch)}`, s.title)}${picture}
      <div class="lines">${novel(s.lines(f))}</div>
      <div class="${s.verdict ? 'verdicts' : 'choices'}" role="group" aria-label="${s.verdict ? '判定' : 'あなたの行動'}">${buttons(s.choices.map(([label, note], i) => [i, label, s.verdict ? '' : note]))}</div>
      ${past.length ? '<div class="actions"><button type="button" id="story-back">↩ 一つ前の場面に戻る</button></div>' : ''}</div>`;
    s.choices.forEach(([, , to, set], i) => {
      mode.querySelector(`[data-key="${i}"]`).onclick = () => {
        play(s.verdict ? 'stamp' : 'paper');
        const next = { ...p, f: { ...f, ...set }, past: [...past, { at, f }] };
        if (to === S.end) closeStory(next);
        else enter(next, to);
      };
    });
    if (past.length) el('story-back').onclick = () => page({ ...p, ...past.at(-1), past: past.slice(0, -1) });
    turnPage();
  };
  const closeStory = (p) => {
    keepStory({ ...NEW_STORY, marks: p.marks, done: true });
    const c = S.closing;
    mode.innerHTML = `<div class="panel novel">${head(`本編　${S.title}`, 'おわり')}${windows(c)}${sheet({ head: '庁舎管理 第50号', title: c.title, text: c.text })}
      <p>お疲れさまでした。</p>
      <div class="actions"><a class="button" href="#ichiran">業務一覧へ</a><button type="button" id="story-again">章を選んで読み直す</button></div></div>`;
    el('story-again').onclick = () => { storyMenu(); turnPage(); };
    play('stamp');
    turnPage();
  };
  const turnPage = () => {
    focusHeading(mode);
    window.scrollTo(0, 0);
  };

  // ── 業務一覧 ──
  const WORKS = [
    { hash: 'honpen', kind: 'E', no: '第一号業務', title: '退庁させてください。', text: 'もしも、あの日に別の道を選んでいたら。寄り道だらけの二十の結末。', art: 'office' },
    { hash: 'madoguchi', kind: 'W', no: '第二号業務', title: '窓口を、閉めさせてください。', text: '増えていく規程を見ながら、書類をさばく。', art: 'counter' },
    { hash: 'hirune', kind: 'N', no: '第三号業務', title: '昼寝を、させてください。', text: '休憩六十分。「あと五分」を何回言えるか。', art: 'nap' },
    { hash: 'kaoiro', kind: 'F', no: '第四号業務', title: '顔色を、うかがわせてください。', text: '全員、無表情。一人だけ、怒っている。', art: 'faces' },
    { hash: 'shigotohajime', kind: 'Y', no: '第五号業務', title: '登庁したくありません。', text: '一月四日の朝。去年の結末が、机の上で待っている。', art: 'newyear', locked: () => !save.ends.some((e) => T.allEndings[e]?.code[0] === 'E') },
  ];
  const showHub = () => {
    const n = seen();
    const done = n >= TOTAL;
    const all = Object.entries(T.allEndings).sort((a, b) => a[1].code.localeCompare(b[1].code));
    const next = L.nextRank(n);
    const progress = (kind) => {
      const mine = all.filter(([, v]) => v.code[0] === kind);
      return `${mine.filter(([k]) => save.ends.includes(k)).length}/${mine.length}`;
    };
    const p = bookmark();
    const reading = p.at === null ? (p.done ? '読了' : `全${S.chapters.length}章`) : `読みかけ　${chapterName(S.scenes[p.at].ch)}`;
    hub.innerHTML = `<div class="panel main-story">${illustration('office', 'work-art')}<div><div class="chapter">本編　${reading}</div><h2 tabindex="-1">${S.title}</h2><p>${S.lead}</p><a class="button go" href="#monogatari">${p.at !== null ? '続きを読む' : p.done ? '読み直す' : '読みはじめる'}</a></div></div>
      <div class="panel hub-top"><div class="hub-office" role="img" aria-label="庁舎の窓。${TOTAL}のうち${n}が消灯">${office(all.map(([k]) => !save.ends.includes(k)))}</div>
      <div><div class="chapter">年末特別業務　大改正</div><h2 tabindex="-1">${done ? K.finale.title : 'まだ、明かりがついている。'}</h2>
        <p class="narrative">${done ? escape(K.finale.text) : `庁舎の窓は${TOTAL}。結末を一つ見つけるたびに、誰かが帰って一つ消えます。どの業務からでも、飲みながらでも、できます。`}</p>
        ${done ? `<div class="quote"><span>課長</span>${escape(K.finale.line)}</div>` : ''}
        <div class="stats">${stat('消灯', `${n}/${TOTAL}`)}${stat('現在の役職', L.rankOf(n))}${next ? stat('次の辞令まで', `あと${next[0] - n}`) : ''}</div></div></div>
      <ul class="works">${WORKS.map((w) => {
        const inner = `${illustration(w.art, 'work-art')}<div><small>${w.no}　結末 ${progress(w.kind)}</small><h3>${w.title}</h3>`;
        return w.locked?.()
          ? `<li class="work locked">${inner}<p>第一号業務の結末を、一つ見ると始まります。</p></div></li>`
          : `<li><a class="work" href="#${w.hash}">${inner}<p>${w.text}</p></div></a></li>`;
      }).join('')}</ul>`;
  };

  // ── 画面の切りかえ ── ブラウザーの「戻る」で業務一覧に帰れるように、ハッシュで持つ。
  const story = (book) => () => { if (T.getState().book !== book) T.start(false, book); };
  const VIEWS = {
    ichiran: { sub: '最後の出勤日。仕事が終われば、ビールが待っている。', open: showHub, root: hub },
    monogatari: { sub: S.lead, open: storyMenu, root: mode },
    honpen: { sub: '最後の出勤日。仕事が終われば、ビールが待っている。', open: story('leave'), root: el('main') },
    shigotohajime: { sub: '一月四日。まだ、行かなくてもよいのでは。', open: story('newyear'), root: el('main') },
    madoguchi: { sub: '規程は、増えます。', open: deskMenu, root: mode },
    hirune: { sub: '休憩は、六十分。', open: napMenu, root: mode },
    kaoiro: { sub: '全員、無表情です。', open: faceMenu, root: mode },
  };
  const show = (name, focus) => {
    const locked = WORKS.find((w) => w.hash === name)?.locked?.();
    const key = locked ? 'ichiran' : name;
    const view = VIEWS[key];
    mode.innerHTML = '';
    for (const root of [hub, mode, el('main')]) root.hidden = root !== view.root;
    document.body.dataset.view = view.root.id;
    el('subtitle').textContent = view.sub;
    el('to-hub').hidden = key === 'ichiran';
    view.open();
    T.renderCollection();
    if (focus) {
      focusHeading(view.root);
      window.scrollTo(0, 0);
    }
  };
  window.addEventListener('hashchange', () => {
    const name = location.hash.slice(1);
    if (VIEWS[name]) show(name, true);
  });
  el('skip').onclick = (e) => {
    e.preventDefault();
    el('content').focus();
  };
  // 数字キーは、本文の中にフォーカスがあるときだけ受け取る。
  el('content').addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
    const root = [hub, mode, el('main')].find((r) => !r.hidden);
    [...root.querySelectorAll('.choice, .face')].filter((b) => !b.closest('[hidden]'))[Number(e.key) - 1]?.click();
  });

  showSound();
  show(VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'ichiran', false);
})();

import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const read = (name) => fs.readFileSync(new URL(`../public/leave-office/${name}`, import.meta.url), 'utf8');
const html = read('index.html');
const inline = html.match(/<script>([\s\S]*?)<\/script>/)[1];

const boot = ({ withModes = false } = {}) => {
  const elements = new Map();
  const make = (id) => ({
    id, innerHTML: '', textContent: '', dataset: {}, classList: { toggle() {} }, setAttribute() {}, focus() {},
    querySelectorAll: () => [], querySelector: () => make('child'), addEventListener() {},
  });
  const document = {
    documentElement: make('html'), body: make('body'), querySelectorAll: () => [], createElement: make,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, make(id));
      return elements.get(id);
    },
  };
  const storage = {};
  const location = { hash: '' };
  const listeners = {};
  const context = vm.createContext({
    document, localStorage: { getItem: (k) => storage[k] ?? null, setItem: (k, v) => { storage[k] = v; } },
    window: { addEventListener: (name, fn) => { listeners[name] = fn; }, scrollTo() {} }, location, confirm: () => true, console,
  });
  for (const code of [read('logic.js'), read('content.js'), read('art.js'), read('story.js'), inline]) vm.runInContext(code, context);
  if (withModes) vm.runInContext(read('modes.js'), context);
  return {
    navigate: (hash) => { location.hash = '#' + hash; listeners.hashchange(); },
    element: (id) => document.getElementById(id),
    S: context.KaiseiStory, L: context.KaiseiLogic, K: context.Kaisei, art: context.KaiseiArt, game: context.window.__tibesunaDebug,
    desk: context.window.TibesunaDesk, html: (id) => document.getElementById(id).innerHTML,
  };
};

// 開始場面から全経路を歩いて、結末ごとの最短の選び方を返す。
const walk = ({ K, game }, book, found) => {
  const { start, time } = K.books[book];
  const routes = new Map();
  const visited = new Set();
  let paths = 0;
  let missedTrain = 0;
  const step = (id, s, path) => {
    assert.ok(path.length < 25, `loop: ${id}`);
    visited.add(id);
    const approved = s.approved || id === 'certify';
    game.choicesOf(id).forEach((c, i) => {
      if (c[5]?.need && !found.includes(c[5].need)) return;
      const next = { time: s.time + c[2], approved };
      const dest = game.resolve(c[3], next);
      const taken = [...path, i];
      if (!dest.endsWith('_end')) return step(dest, next, taken);
      paths++;
      if (c[3] === 'time_end' && dest === 'train_end') missedTrain++;
      const end = dest.slice(0, -4);
      assert.ok(game.allEndings[end], end);
      if (!routes.has(end) || routes.get(end).length > taken.length) routes.set(end, taken);
    });
  };
  step(start, { time, approved: false }, []);
  return { routes, visited, paths, missedTrain };
};

const BASE = ['perfect', 'silent', 'meeting', 'file', 'train', 'monarch', 'brewery', 'overtime', 'key', 'report', 'unofficial'];
const byKind = (all, kind) => Object.keys(all).filter((k) => all[k].code[0] === kind).sort();

test('改正後の本編と仕事始めは、行き止まりがなく、すべての結末に届く', () => {
  const g = boot();
  const leave = walk(g, 'leave', []);
  const newyear = walk(g, 'newyear', BASE);
  assert.deepEqual([...leave.routes.keys()].sort(), byKind(g.game.allEndings, 'E'));
  assert.deepEqual([...newyear.routes.keys()].sort(), byKind(g.game.allEndings, 'Y'));
  assert.deepEqual([...leave.visited, ...newyear.visited].sort(), Object.keys(g.game.allScenes).sort());
  assert.ok(leave.paths > 157, `${leave.paths} routes`);
  assert.ok(leave.missedTrain > 0, '寄り道をしすぎると、最終便に遅れることがある');
});

test('物語の結末は、実際に選んでも同じ結末になり、差し戻しで直前に戻れる', () => {
  const g = boot();
  for (const book of ['leave', 'newyear']) {
    for (const [end, path] of walk(g, book, BASE).routes) {
      if (book === 'newyear') for (const b of BASE) if (!g.desk.save.ends.includes(b)) g.desk.save.ends.push(b);
      g.game.start(false, book);
      path.forEach((i) => g.game.choose(i));
      assert.equal(g.game.getState().end, end);
      assert.ok(g.html('scene').includes(g.game.allEndings[end].name));
      g.game.undo();
      assert.equal(g.game.getState().end, null);
      assert.equal(g.game.getState().count, path.length - 1);
      g.game.choose(path.at(-1));
      assert.equal(g.game.getState().end, end);
    }
  }
});

test('封のある選択肢は、もとになる結末を見るまで選べない', () => {
  const g = boot();
  const locked = walk(g, 'newyear', []);
  const open = walk(g, 'newyear', BASE);
  assert.ok(locked.routes.size < open.routes.size);
  g.game.start(false, 'newyear');
  const sealed = g.game.choicesOf('y_start').findIndex((c) => c[5]?.need);
  g.game.choose(sealed);
  assert.equal(g.game.getState().scene, 'y_start');
});

test('「この先に未発見の結末」は、総当たりの結果と一致する', () => {
  const g = boot();
  const book = { choicesOf: g.game.choicesOf, resolve: g.game.resolve };
  const all = new Set();
  for (const c of g.game.choicesOf('start')) for (const e of g.L.endingsAhead(book, c, { time: 992, approved: false }, [])) all.add(e);
  assert.deepEqual([...all].sort(), byKind(g.game.allEndings, 'E'));
});

test('文章のデータに欠けがない', () => {
  const { K, game } = boot();
  const codes = Object.values(game.allEndings).map((e) => e.code);
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(codes.length, 50);
  assert.deepEqual(Object.keys(K.hints).sort(), Object.keys(game.allEndings).sort());
  assert.equal(Object.keys(game.allDocs).length, 30);
  for (const [id, scene] of Object.entries(game.allScenes)) {
    for (const c of game.choicesOf(id)) {
      if (c[4]) assert.ok(game.allDocs[c[4]], `${id}: ${c[4]}`);
      if (c[5]) assert.ok(BASE.includes(c[5].need), `${id}: ${c[5].need}`);
      assert.ok(Number.isInteger(c[2]) && c[2] >= 0);
    }
    assert.ok(Object.hasOwn(game.art, scene.art), `${id}: ${scene.art}`);
  }
  for (const e of Object.values(game.allEndings)) {
    for (const k of ['name', 'stamp', 'text', 'line', 'beer', 'art']) assert.ok(e[k], `${e.code}: ${k}`);
    assert.ok(Object.hasOwn(game.art, e.art), `${e.code}: ${e.art}`);
  }
});

const playDesk = (L, K, mode, seed, choose) => {
  const s = L.openDesk(mode, seed, K.desk);
  while (!s.over && s.count < 80) L.stamp(s, choose(s, L.judge(s.doc, s.active).verdict));
  return s;
};

test('窓口：新しい規程が優先し、廃止された規程は使われない', () => {
  const { L } = boot();
  const rule = (id) => L.RULES.find((r) => r.id === id);
  const doc = { seal: 'なし', day: 28, category: '麦酒', claimed: 0, attached: 0, urgent: false, trait: 'なし', form: 1, boss: false };
  assert.equal(L.judge(doc, [rule('beer'), rule('seal')]).verdict, L.ACCEPT);
  assert.equal(L.judge(doc, [rule('seal'), rule('beer')]).verdict, L.REJECT);
  assert.equal(L.judge({ ...doc, seal: '公印' }, [rule('seal')]).rule, null);
});

test('窓口：件名の言葉と分類が食い違わない', () => {
  const { K } = boot();
  const words = ['昼寝', '麦酒', '会議', '鍵', '苦情'];
  for (const [category, subjects] of Object.entries(K.desk.subjects)) {
    for (const s of subjects) for (const w of words) assert.equal(s.includes(w), w === category, `${category}: ${s}`);
  }
});

test('窓口：三つの判定がどれも出番を持ち、七つの結末すべてに届く', () => {
  const { L, K } = boot();
  const seen = { 受理: 0, 差戻し: 0, よそへ回す: 0 };
  const ends = new Set();
  for (let seed = 0; seed < 300; seed++) {
    for (const mode of ['shift', 'daily', 'endless']) {
      const s = playDesk(L, K, mode, seed, (_, right) => { seen[right]++; return right; });
      if (mode !== 'endless') {
        assert.equal(s.count, 20);
        assert.equal(L.deskEnding(s), 'w_flawless');
      }
    }
    for (const v of L.VERDICTS) ends.add(L.deskEnding(playDesk(L, K, 'shift', seed, () => v)));
    const wrong = (right) => L.VERDICTS.find((v) => v !== right);
    ends.add(L.deskEnding(playDesk(L, K, 'shift', seed, (s, right) => (s.count === 3 ? wrong(right) : right))));
    ends.add(L.deskEnding(playDesk(L, K, 'shift', seed, (s, right) => (s.count % 3 === 0 ? wrong(right) : right))));
    ends.add(L.deskEnding(playDesk(L, K, 'endless', seed, (s, right) => (s.count >= 32 ? wrong(right) : right))));
  }
  const total = Object.values(seen).reduce((a, b) => a + b);
  for (const [v, n] of Object.entries(seen)) assert.ok(n / total > 0.15, `${v}: ${n}/${total}`);
  assert.deepEqual([...ends, 'w_flawless'].sort().filter((e, i, a) => a.indexOf(e) === i), Object.keys(K.endings).filter((k) => k.startsWith('w_')).sort());
});

test('本日の窓口は、同じ日付なら同じ書類になる', () => {
  const { L, K } = boot();
  const subjects = (day) => {
    const list = [];
    playDesk(L, K, 'daily', L.hash(day), (s, right) => { list.push(`${s.doc.subject}/${s.doc.form}/${right}`); return right; });
    return list.join();
  };
  assert.equal(subjects('2026-12-27'), subjects('2026-12-27'));
  assert.notEqual(subjects('2026-12-27'), subjects('2026-12-28'));
});

test('昼寝：休憩を超えて眠らず、画面の割合は残りの札と合い、六つの結末に届く', () => {
  const { L, K } = boot();
  const ends = new Set();
  let best = 0;
  for (let seed = 0; seed < 3000; seed++) {
    const rand = L.mulberry32(seed + 9999);
    const patience = 5 * Math.floor(rand() * 6);
    const s = L.openNap(seed);
    let bonus = 0;
    for (let guard = 0; !s.over; guard++) {
      assert.ok(guard < 100);
      if (!s.place) {
        const rest = L.PLACES.filter((p) => !s.visited.includes(p.id));
        L.goTo(s, rest[Math.floor(rand() * rest.length)].id);
      } else if (s.mood) {
        if (L.excuse(s, rand() < 0.5 ? s.mood : 'angry')) bonus += 5;
      } else if (s.fresh >= patience) L.getUp(s);
      else {
        const o = L.napOdds(s);
        assert.ok(Math.abs(o.calm + o.noise + o.boss - 1) < 1e-9);
        L.doze(s);
      }
    }
    assert.ok(s.banked <= L.NAP.break + bonus && s.left >= 0);
    best = Math.max(best, s.banked);
    ends.add(L.napEnding(s));
  }
  assert.ok(best >= 50);
  assert.deepEqual([...ends].sort(), Object.keys(K.endings).filter((k) => k.startsWith('n_')).sort());
});

test('顔色：答えは一人だけで計測値も違い、最後の一問だけ全員が正解', () => {
  const { L, K } = boot();
  for (let seed = 0; seed < 300; seed++) {
    const s = L.openFaces(seed);
    assert.equal(s.rounds.length, 8);
    s.rounds.forEach((r, n) => {
      const right = r.faces.filter((f) => f.id === r.target);
      assert.equal(right.length, n === 7 ? 4 : 1);
      if (n < 7) {
        const values = r.faces.filter((f) => f !== right[0]).map((f) => `${f.eye}/${f.mouth}/${f.brow}/${f.ear}`);
        assert.ok(!values.includes(`${right[0].eye}/${right[0].mouth}/${right[0].brow}/${right[0].ear}`));
      }
    });
    while (!s.over) assert.ok(L.pointAt(s, s.rounds[s.at].faces.findIndex((f) => f.id === s.rounds[s.at].target)).ok);
    assert.equal(L.faceEnding(s), 'f_master');
  }
  for (const [score, end] of [[8, 'f_master'], [4, 'f_mostly'], [3, 'f_human']]) {
    assert.equal(L.faceEnding({ score, rounds: Array(8) }), end);
    assert.ok(K.endings[end]);
  }
});

test('役職は窓の数で上がり、五十で最後の役職になる', () => {
  const { L } = boot();
  assert.equal(L.rankOf(0), '見習い退庁者');
  assert.equal(L.rankOf(50), '無の大臣');
  assert.equal(L.nextRank(50), null);
});

test('窓のSVGは、結末と同じ数の窓を描く', () => {
  const { art } = boot();
  const svg = art.office(Array.from({ length: 50 }, (_, i) => i >= 20));
  assert.equal(svg.match(/#f3c566/g).length, 30);
  assert.equal(svg.match(/fill="#16202a"/g).length, 20);
});


test('業務一覧と導入：全十六枚の挿絵が存在し、五業務に対応している', () => {
  const g = boot({ withModes: true });
  assert.equal(Object.keys(g.game.art).length, 16);
  for (const url of Object.values(g.game.art)) {
    const image = fs.readFileSync(new URL(`../public${url}`, import.meta.url));
    assert.equal(image.subarray(0, 4).toString(), 'RIFF', url);
    assert.equal(image.subarray(8, 12).toString(), 'WEBP', url);
  }
  const hub = g.html('hub');
  // The story and the five cards; the locked work remains non-interactive.
  assert.equal((hub.match(/class="work-art"/g) ?? []).length, 6);
  for (const art of ['office', 'counter', 'nap', 'faces', 'newyear']) assert.ok(hub.includes(g.game.art[art]));
  assert.ok(hub.includes('class="work locked"'));
  assert.ok(!hub.includes('href="#shigotohajime"'));
  assert.equal((hub.match(/#f3c566/g) ?? []).length, 50);
  for (const [hash, art] of [['madoguchi', 'counter'], ['hirune', 'nap'], ['kaoiro', 'faces']]) {
    g.navigate(hash);
    assert.ok(g.html('mode').includes(`class="work-scene" src="${g.game.art[art]}" alt=""`));
  }
  g.desk.save.ends.push('perfect');
  g.navigate('shigotohajime');
  assert.equal(g.element('hero-img').src, g.game.art.newyear);
});

// 選んでいない項目を本文が参照したら落とす。
const strict = (f) => new Proxy(f, { get: (o, k) => { assert.ok(Object.hasOwn(o, k), `未設定の選択: ${String(k)}`); return o[k]; } });

test('本編：全場面に届き、どう選んでも一つの結末で終わり、章はさかのぼらない', () => {
  const { S, L, game } = boot();
  const visited = new Set();
  for (let seed = 0; seed < 3000; seed++) {
    const rand = L.mulberry32(seed);
    const f = {};
    let at = S.first;
    let chapter = 0;
    for (let n = 0; at !== S.end; n++) {
      assert.ok(n < 400, '終わらない');
      const s = S.scenes[at];
      assert.ok(s, at);
      assert.ok(s.ch >= chapter && s.ch <= chapter + 1, `${at}: 章の順番`);
      chapter = s.ch;
      visited.add(at);
      if (s.art) assert.ok(Object.hasOwn(game.art, s.art), at);
      if (s.lit) assert.ok(s.lit.length === 50 && s.alt, at);
      for (const line of s.lines(strict(f))) {
        const text = typeof line === 'string' ? line : JSON.stringify(line);
        assert.ok(text && !text.includes('undefined'), `${at}: ${text}`);
      }
      const [, , to, set] = s.choices[Math.floor(rand() * s.choices.length)];
      Object.assign(f, set);
      at = to;
    }
    assert.equal(chapter, S.chapters.length - 1);
  }
  assert.deepEqual([...visited].sort(), Object.keys(S.scenes).sort());
});

test('本編：読みかけの場所から再開し、記録が壊れていても最初から読める', () => {
  const g = boot({ withModes: true });
  g.desk.save.story = { at: 'c6d', f: { letter: 'read' }, past: [], marks: [], done: false };
  g.navigate('ichiran');
  assert.ok(g.html('hub').includes('第六章'));
  g.navigate('monogatari');
  assert.ok(g.html('mode').includes('data-key="resume"'));
  g.desk.save.story = { at: 'なくなった場面', done: true };
  g.navigate('monogatari');
  assert.ok(!g.html('mode').includes('data-key="resume"'));
  assert.ok(g.html('mode').includes('data-key="new"'));
});


test('新規挿絵：本編の事件と寄り道の挿絵に使われ、窓の情報や麦酒判定は残る', () => {
  const { S, game } = boot();
  const scenes = {
    c2b: 'potato', c4a: 'audit', c5a: 'corridor', c6b: 'keeper',
    c7a: 'switch', c7d: 'feast', c8a: 'epilogue',
  };
  for (const [id, art] of Object.entries(scenes)) assert.equal(S.scenes[id].art, art);
  assert.equal(game.allScenes.k_pantry.art, 'coffee');
  assert.equal(game.allEndings.coffee.art, 'coffee');
  assert.equal(game.allEndings.imo.art, 'potato');
  assert.equal(game.allEndings.audit.art, 'audit');
  assert.equal(game.allEndings.audit_home.art, 'beer');
  for (const id of ['c1leave', 'c6a', 'c7b']) {
    assert.equal(S.scenes[id].lit.length, 50);
    assert.ok(S.scenes[id].alt);
    assert.equal(S.scenes[id].art, undefined);
  }
  assert.equal(S.scenes.c1leave.lit.filter(Boolean).length, 1);
  assert.equal(S.scenes.c7b.lit.filter(Boolean).length, 0);
});

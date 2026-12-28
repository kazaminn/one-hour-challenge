import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const dir = new URL('../public/leave-office/', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, dir), 'utf8');
const KEY = 'tibesuna-year-end-v1';

// ブラウザーの代わり。ボタンは描かれたHTMLから拾い、押したら onclick を呼ぶ。
const boot = (stored = {}, hash = '') => {
  const store = { ...stored };
  const listeners = {};
  const make = () => {
    let html = '';
    let found = new Map();
    const node = {
      dataset: {}, attrs: {}, textContent: '', on: {},
      classList: { toggle() {} },
      get innerHTML() { return html; },
      set innerHTML(v) { html = v; found = new Map(); },
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(type, run) { this.on[type] = run; },
      focus() {},
      click() { this.onclick?.({ preventDefault() {} }); },
      has: (sel) => {
        const key = sel.match(/^\[data-key="(\w+)"\]$/);
        return key ? html.includes(`data-key="${key[1]}"`) : true;
      },
      querySelector(sel) {
        if (!node.has(sel)) return null;
        if (!found.has(sel)) found.set(sel, make());
        return found.get(sel);
      },
      querySelectorAll() {
        return [...html.matchAll(/data-key="(\d+)"/g)].map(([, k]) => Object.assign(node.querySelector(`[data-key="${k}"]`), { closest: () => null }));
      },
    };
    return node;
  };
  const elements = new Map();
  const el = (id) => elements.get(id) ?? elements.set(id, make()).get(id);
  const location = { hash };
  const context = vm.createContext({
    document: { getElementById: el, documentElement: make(), body: make() },
    window: { addEventListener: (type, run) => { listeners[type] = run; }, scrollTo() {} },
    location, console,
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
  });
  for (const name of ['art.js', 'story.js', 'game.js']) vm.runInContext(read(name), context);
  const content = el('content');
  return {
    S: context.LeaveStory, store, content, el,
    tale: () => JSON.parse(store[KEY] ?? '{}').tale,
    press: (key) => { const b = content.querySelector(`[data-key="${key}"]`); assert.ok(b, `ボタン ${key}`); b.click(); },
    type: (key) => content.on.keydown({ key }),
    go: (h) => { location.hash = h; listeners.hashchange(); },
  };
};
const ended = (g) => g.content.innerHTML.includes('消灯記録簿');

test('物語：どの場面からも続きがあり、すべての場面と結末に届く', () => {
  const { S } = boot();
  const visited = new Set();
  const ends = new Set();
  const queue = [S.first];
  while (queue.length) {
    const at = queue.pop();
    if (visited.has(at)) continue;
    visited.add(at);
    const s = S.scenes[at];
    assert.ok(s.title && s.choices.length >= 1 && s.choices.length <= 4, at);
    assert.ok(S.chapters[s.ch], at);
    if (s.art) assert.ok(fs.existsSync(new URL(`art/${s.art}.webp`, dir)), `${at}: ${s.art}`);
    if (s.lit) assert.ok(s.alt && s.lit.length === 50, at);
    for (const [, , to] of s.choices) {
      if (to.startsWith('fin:')) ends.add(to.slice(4));
      else {
        assert.ok(S.scenes[to], `${at} → ${to}`);
        assert.ok(S.scenes[to].ch >= s.ch, `${at} → ${to} で章が戻る`);
        queue.push(to);
      }
    }
  }
  assert.deepEqual([...visited].sort(), Object.keys(S.scenes).sort());
  assert.deepEqual([...ends].sort(), Object.keys(S.endings).sort());
});

test('分かれ道：別の結末へは、ほかの道に出てこない場面だけを通る', () => {
  const { S } = boot();
  const own = Object.values(S.endings).flatMap((e) => (e.fork ? e.via.filter((id) => id[0] === 'x') : []));
  assert.equal(new Set(own).size, own.length);
  for (const [id, e] of Object.entries(S.endings)) {
    if (!e.fork) continue;
    const mine = e.via.filter((v) => v[0] === 'x');
    assert.ok(S.scenes[e.fork].choices.some(([, , to]) => to === mine[0]), id);
    for (const [at, s] of Object.entries(S.scenes)) {
      if (at !== e.fork && !mine.includes(at)) assert.ok(!s.choices.some(([, , to]) => mine.includes(to)), at);
    }
    assert.ok(mine.length <= 2, `${id} の寄り道が長い`);
  }
});

test('結末：一度最後まで読めば、残りは選んだ直後から直接読める。同じ場面は二度通らない', () => {
  const g = boot();
  const S = g.S;
  g.press('new');
  const count = {};
  const step = (i) => { count[g.tale().at] = (count[g.tale().at] ?? 0) + 1; g.press(String(i)); };
  // 途中の結末に行かない道で、最後まで読む。
  const main = (at) => S.scenes[at].choices.findIndex(([, , to]) => to[0] !== 'x' && to !== 'd5');
  while (!ended(g)) step(main(g.tale().at));
  assert.deepEqual(g.tale().ends, ['all']);
  for (const [id, e] of Object.entries(S.endings)) {
    if (!e.fork) continue;
    g.go('');
    g.press(`road_${id}`);
    while (!ended(g)) {
      const { at } = g.tale();
      step(S.scenes[at].choices.findIndex(([, , to]) => e.via.includes(to) || to === `fin:${id}`));
    }
    assert.ok(g.tale().ends.includes(id));
    assert.equal(g.tale().at, null);
  }
  assert.equal(g.tale().ends.length, Object.keys(S.endings).length);
  g.go('');
  assert.ok(!g.content.innerHTML.includes('選ばなかった道'));
  assert.deepEqual(Object.keys(count).sort(), Object.keys(S.scenes).sort());
  assert.ok(Object.values(count).every((n) => n === 1));
});

test('結末：途中の結末から分かれ道に戻ると、選んだことを残して続きが読める', () => {
  const g = boot();
  g.press('new');
  while (g.tale().at !== 'a5') g.press('0');
  const { f } = g.tale();
  g.press('2');
  g.press('0');
  g.press('0');
  assert.ok(ended(g));
  g.press('return');
  assert.equal(g.tale().at, 'a5');
  assert.deepEqual(g.tale().f, f);
  g.press('0');
  assert.equal(g.tale().at, 'b1');
  assert.ok(g.content.innerHTML.includes('一つ前の場面に戻る'));
});

test('物語：選び方を変えて400回読んでも、欠けた文がなく結末まで届く', () => {
  const g = boot();
  g.press('new');
  for (let run = 0; run < 400; run++) {
    let pages = 0;
    while (!ended(g)) {
      assert.ok(!/undefined|NaN|\[object/.test(g.content.innerHTML), g.tale().at);
      const { choices, ask } = g.S.scenes[g.tale().at];
      if (ask && run % 2) g.type('0');
      g.type(String(1 + Math.floor(Math.random() * choices.length)));
      assert.ok(++pages <= Object.keys(g.S.scenes).length);
    }
    assert.ok(g.tale().ends.length > 0);
    g.go('');
    g.press('new');
  }
});

test('「お先に失礼します」：話は進まず、言った場面の数が課長のせりふに出る', () => {
  const g = boot();
  g.press('new');
  g.type('0');
  assert.equal(g.tale().at, g.S.first);
  assert.ok(g.el('ask').innerHTML.includes('お先、とは。'));
  assert.deepEqual(g.tale().said, [g.S.first]);
  const toast = (n) => JSON.stringify(g.S.scenes.f5.lines({}, n));
  assert.ok(toast(0).includes('一度も'));
  assert.ok(toast(1).includes('一回') && !toast(1).includes('多いです'));
  assert.ok(toast(12).includes('十二回') && toast(12).includes('多いです'));
  const most = Object.values(g.S.scenes).filter((s) => s.ask).length;
  assert.ok(most > 8);
  assert.equal(g.S.kanji(most).length > 0, true);
});

test('物語の筋：課長の顔は第一章と第四章で同じ。白い封筒の絵は、見つかるまで出さない', () => {
  const { S } = boot();
  const face = (id) => JSON.stringify(S.scenes[id].lines({ read: 'none' }, 0).find((l) => l.gauge));
  assert.equal(face('a3'), face('d1'));
  const order = Object.keys(S.scenes);
  assert.equal(order.find((id) => S.scenes[id].art === 'audit'), 'c6');
  assert.equal(S.scenes.f3.lit.filter(Boolean).length, 0);
  assert.equal(S.scenes.e1.lit.filter(Boolean).length, 1);
});

test('保存：続きから読める。以前の版の記録と設定は残り、壊れた記録でも始められる', () => {
  const old = { ends: ['perfect'], theme: 'light', story: { at: 'c1a' } };
  const g = boot({ [KEY]: JSON.stringify(old) });
  assert.ok(!g.content.innerHTML.includes('data-key="resume"'));
  g.press('new');
  for (let i = 0; i < 6; i++) g.type('1');
  const { at } = g.tale();
  assert.deepEqual(JSON.parse(g.store[KEY]).ends, ['perfect']);
  assert.equal(JSON.parse(g.store[KEY]).theme, 'light');
  assert.ok(boot(g.store, '#yomu').content.innerHTML.includes(g.S.scenes[at].title));
  const back = boot(g.store);
  assert.ok(back.content.innerHTML.includes('続きから読む'));
  back.press('resume');
  assert.equal(back.tale().at, at);
  for (const broken of ['{', '{"tale":{"at":"なくなった場面"}}', 'null', '3']) {
    const b = boot({ [KEY]: broken }, '#yomu');
    b.press('new');
    assert.equal(b.tale().at, b.S.first);
  }
});

import assert from "node:assert/strict";
import { test } from "node:test";
import "../public/no-chimney/logic.js";

const G = globalThis.NoChimney;
const play = (items, route) => {
  let s = G.newGame(items);
  let last;
  for (const ids of route) {
    if (last) s = G.travel(s).state;
    for (const id of ids) {
      last = G.choose(s, id);
      s = last.state;
    }
  }
  return { s, over: last.over, last };
};
const bags = () => {
  const ids = G.ITEMS.map((i) => i.id);
  return ids.flatMap((a, i) =>
    ids.slice(i + 1).flatMap((b, j) => ids.slice(i + j + 2).map((c) => [a, b, c])),
  );
};
// Chance of each ending for someone who picks among the remaining choices at random.
export const odds = (items) => {
  const total = {};
  const memo = new Map();
  const walk = (s) => {
    const key = JSON.stringify([s.stop, s.minutes, s.sus, s.tried, s.used, s.flags]);
    if (memo.has(key)) return memo.get(key);
    const out = {};
    const options = G.choices(s);
    assert.ok(options.length > 0, `stuck at ${key}`);
    for (const c of options) {
      const r = G.choose(s, c.id);
      let part;
      if (r.over) part = { [G.ending(r.state, r.over).id]: 1 };
      else if (!r.ok) part = walk(r.state);
      else {
        const t = G.travel(r.state);
        part = t.over ? { [t.over]: 1 } : walk(t.state);
      }
      for (const [k, v] of Object.entries(part)) out[k] = (out[k] ?? 0) + v / options.length;
    }
    memo.set(key, out);
    return out;
  };
  return Object.assign(total, walk(G.newGame(items)));
};

test("56 bags, none of which can get stuck, and every ending stays reachable in each", () => {
  assert.equal(bags().length, 56);
  for (const bag of bags()) {
    const o = odds(bag);
    assert.ok(Math.abs(Object.values(o).reduce((a, b) => a + b) - 1) < 1e-9);
    for (const id of Object.keys(G.ENDINGS)) assert.ok(o[id] > 0, `${bag}: ${id}`);
  }
});

test("a careful Santa is never seen", () => {
  const r = play([], [["sleigh"], ["member"], ["photo"], ["wave"], ["tree"], ["sign"], ["door"]]);
  assert.equal(G.ending(r.s, r.over).id, "phantom");
});

test("seven points of suspicion bring the police, with Dad's card in hand", () => {
  const r = play([], [["name", "follow"], ["code"], ["photo"], ["wave"], ["card"], ["ring", "stomp"]]);
  assert.equal(r.over, "police");
  const e = G.ending(r.s, r.over);
  assert.match(e.lines[0], /総務部の方ですか/);
  assert.ok(e.feats.includes("office"));
});

test("the last delivery counts after sunrise, a failed one does not", () => {
  const s = { ...G.newGame(), stop: 6, minutes: 325 };
  assert.equal(G.choose(s, "door").over, "home");
  assert.equal(G.choose(s, "climb").over, "dawn");
});

test("the folding chimney works once, and does not work", () => {
  const s = { ...G.newGame(["chimney"]), stop: 1 };
  const r = G.choose(s, "fold");
  assert.equal(r.ok, false);
  assert.deepEqual(r.lines, ["屋根に煙突を設置した。", "煙突の下には屋根があった。", "それはそうである。"]);
  const next = G.travel(G.choose(r.state, "code").state).state;
  assert.ok(!G.choices(next).some((c) => c.id === "fold"));
  assert.ok(!G.choices({ ...G.newGame(), stop: 1 }).some((c) => c.id === "fold"));
});

test("items change what they say they change", () => {
  const at = (items, stop, more = {}) => ({ ...G.newGame(items), stop, ...more });
  assert.equal(G.choose(at(["phone"], 1), "member").min, 45);
  assert.equal(G.choose(at(["phone", "battery"], 1), "member").min, 15);
  assert.equal(G.choose(at(["battery"], 1), "member").min, 60);
  assert.equal(G.choose(at(["vest"], 0), "follow").sus, 1);
  assert.equal(G.choose(at(["glasses"], 3), "crawl").min, 20);
  assert.match(G.lead(at(["glasses"], 2)).join(""), /ほんとに置き配でいいです/);
  assert.equal(G.powder(at(["powder"], 2, { sus: 5 })).sus, 3);
  const once = G.powder(at(["powder"], 2, { sus: 5 }));
  assert.equal(G.powder(once), once);
});

test("the dog earns its pancake once", () => {
  const s = { ...G.newGame(), stop: 5, flags: { dog: true } };
  const first = G.choose(s, "ring");
  assert.equal(first.sus, 1);
  assert.equal(G.choose(first.state, "stomp").sus, 2);
});

test("the hour in the text follows the clock", () => {
  const r = G.choose({ ...G.newGame(), stop: 2, minutes: 115 }, "sign");
  assert.match(r.lines[0], /夜中の2時/);
});

test("the beer waits until the sleigh is parked", () => {
  const door = G.choose({ ...G.newGame(), stop: 6 }, "door");
  assert.equal(door.over, "home");
  assert.match(door.lines[0], /かえってから のんでね/);
  assert.match(G.beer(door.state)[0], /^そりを車庫に入れて/);
  assert.match(G.beer({ ...door.state, minutes: 335 }).join(""), /もう朝だが/);
  assert.match(G.beer({ ...door.state, flags: { card: true } }).join(""), /総務部/);
});

test("a second tight squeeze ends deliveries with six gifts delivered", () => {
  const route = [["sleigh"], ["vent", "code"], ["photo"], ["wave"], ["card"], ["sign"]];
  const r = play([], [...route, ["climb"]]);
  assert.equal(r.s.sus, 3);
  assert.equal(r.over, "rescue");
  assert.equal(r.s.records.length, 6);
  assert.match(G.ending(r.s, r.over).lines.join(""), /消防隊/);
  assert.equal(play([], [...route, ["door"]]).over, "home");
});

test("rescue needs a risky choice and three points, and takes priority on the roof", () => {
  const roof = { ...G.newGame(), stop: 6, sus: 2 };
  assert.equal(G.choose(roof, "climb").over, undefined);
  assert.equal(G.choose(G.choose(roof, "wait").state, "climb").over, "rescue");
  const wired = { ...roof, flags: { wired: true } };
  assert.equal(G.choose({ ...wired, sus: 1 }, "climb").over, undefined);
  assert.equal(G.choose({ ...wired, sus: 6, minutes: 325 }, "climb").over, "rescue");
});

test("the dog and laundry together turn two points into a neighborhood story", () => {
  const route = [["sleigh"], ["member"], ["photo"], ["cake"], ["card"], ["sign"], ["door"]];
  const { s, over } = play([], route);
  assert.equal(s.sus, 2);
  assert.equal(G.ending(s, over).id, "rumor");
  for (const flag of ["dog", "laundry"]) {
    assert.equal(G.ending({ ...s, flags: { [flag]: true } }, over).id, "veteran");
  }
});

test("late stomping after crawling ends the shift in an ambulance", () => {
  const r = play([], [["sleigh"], ["code"], ["photo"], ["crawl"], ["card"], ["stomp"]]);
  assert.equal(r.over, "ambulance");
  assert.equal(r.s.records.length, 5);
  assert.match(G.ending(r.s, r.over).lines.join(""), /救急車/);
  const atLamp = { ...G.newGame(), stop: 5, minutes: 165, flags: { soreBack: true } };
  const stomp = (changes) => G.choose({ ...atLamp, ...changes }, "stomp").over;
  assert.equal(stomp({}), "ambulance");
  assert.equal(stomp({ minutes: 164 }), undefined);
  assert.equal(stomp({ flags: {} }), undefined);
  assert.equal(stomp({ sus: 5 }), "police");
  assert.equal(stomp({ minutes: 315 }), "dawn");
});

test("waving on camera and wearing lights trigger a livestream after delivery", () => {
  const { s, over } = play([], [["sleigh"], ["code"], ["worry", "photo"], ["wave"], ["tree"], ["sign"], ["door"]]);
  assert.equal(over, "home");
  assert.equal(s.sus, 2);
  assert.equal(G.ending(s, over).id, "live");
  assert.equal(G.ending({ ...s, sus: 1 }, over).id, "veteran");
  assert.equal(G.ending({ ...s, flags: { wired: true } }, over).id, "veteran");
  assert.equal(G.ending({ ...s, flags: { waved: true } }, over).id, "veteran");
  assert.equal(G.ending({ ...s, sus: 5 }, over).id, "live");
});

test("the lights start a cryptid search only for a conspicuous laundry carrier", () => {
  const { s, over } = play([], [["sleigh"], ["code"], ["worry", "photo"], ["wave"], ["card"], ["ring"]]);
  assert.equal(over, "uma");
  assert.equal(s.records.length, 5);
  assert.match(G.ending(s, over).lines.join(""), /自衛隊/);
  const ring = (sus, laundry = true) =>
    G.choose({ ...G.newGame(), stop: 5, sus, flags: { laundry } }, "ring").over;
  assert.equal(ring(1), undefined);
  assert.equal(ring(2, false), undefined);
  assert.equal(ring(4), "uma");
  assert.equal(ring(5), "police");
});

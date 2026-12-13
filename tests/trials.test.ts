import { describe, expect, it } from "vitest";
import { act, chargesFor, choose, FLOORS, start, type Run, type Stats } from "../lib/trials";

const flat = (n: number): Stats => ({ str: n, dex: n, con: n, int: n, wis: n, cha: n });

/** A plain sensible player: guard when low, focus then strike otherwise, bread when hurt. */
function play(stats: Stats, seed: number): Run {
  let r = start(stats, seed);
  for (let t = 0; t < 400 && (r.state === "fight" || r.state === "boon"); t++) {
    if (r.state === "boon") { r = choose(r, (r.boons.find((b) => b.id === "heal") ?? r.boons[0]).id); continue; }
    const move = r.hp < r.max * 0.35 && r.breaths > 0 ? "con" : r.focus ? "str" : r.foe.hp > 12 ? "int" : "str";
    r = act(r, move);
  }
  return r;
}
const winRate = (stats: Stats) => { let w = 0; for (let s = 1; s <= 200; s++) if (play(stats, s).state === "won") w++; return w / 200; };

describe("ember trials", () => {
  it("starts on floor one with a foe and full health", () => {
    const r = start(flat(8), 42);
    expect(r.floor).toBe(1);
    expect(r.hp).toBe(r.max);
    expect(r.foe.hp).toBeGreaterThan(0);
  });
  it("is the same fight for the same seed", () => {
    expect(play(flat(8), 7).log).toEqual(play(flat(8), 7).log);
  });
  it("offers three boons after a win and goes one floor down", () => {
    let r = start(flat(14), 3);
    while (r.state === "fight") r = act(r, "str");
    expect(r.state).toBe("boon");
    expect(r.boons).toHaveLength(3);
    const next = choose(r, r.boons[0].id);
    expect(next.floor).toBe(2);
    expect(next.state).toBe("fight");
  });
  it("can be won by a newcomer but real attributes clearly help", () => {
    const fresh = winRate(flat(8)), strong = winRate(flat(13));
    expect(fresh).toBeGreaterThan(0.1);
    expect(fresh).toBeLessThan(0.7);
    expect(strong).toBeGreaterThan(fresh + 0.15);
  });
  it("gives one run a day plus one per real win, three for visitors", () => {
    expect(chargesFor(0)).toBe(1);
    expect(chargesFor(3)).toBe(4);
    expect(chargesFor(20)).toBe(6);
    expect(chargesFor(null)).toBe(3);
  });
  it("ends on floor five", () => expect(FLOORS).toBe(5));
});

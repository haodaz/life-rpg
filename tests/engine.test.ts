import { describe, expect, it } from "vitest";
import { levelFromXp, morningReport, play, splitTodos, trapMessage, type Ctx, type Player } from "../lib/engine";
import { parseWhen } from "../lib/when";
import { noWeather, toIntent } from "../lib/understand";

const at = (iso: string, roll = 0.9): Ctx => ({ now: new Date(iso), rng: () => roll });
const DAY1 = "2026-12-12T15:00:00Z";
const DAY2 = "2026-12-13T15:00:00Z";

function run(steps: [string, Ctx][]): { p: Player; out: string[][] } {
  let p: Player | null = null;
  const out: string[][] = [];
  for (const [msg, ctx] of steps) {
    const o = play(p, "hash1", msg, ctx);
    p = o.player;
    out.push(o.replies.map((r) => r.text));
  }
  return { p: p!, out };
}

describe("life rpg engine", () => {
  it("welcomes a new hero on START", () => {
    const { out } = run([["START", at(DAY1)]]);
    expect(out[0][0]).toContain("you are the hero");
  });

  it("wears the look the web sends with START, but keeps the people already chosen", () => {
    let o = play(null, "web", "START look elf wheat plum midnight", at(DAY1));
    expect(o.player.style?.race).toBe("elf");
    expect(o.replies[0].card?.hero.style?.race).toBe("elf");
    o = play(o.player, "web", "START look human chestnut forest crimson", at(DAY1));
    expect(o.player.style?.race).toBe("elf");
  });

  it("turns to-dos into monsters", () => {
    const { p, out } = run([["START", at(DAY1)], ["laundry, tax form, call mom", at(DAY1)]]);
    expect(out[1][0]).toContain("Three monsters appear");
    expect(out[1][0]).toContain("Laundry Golem Lv2");
    expect(out[1][0]).toContain("Tax Hydra Lv5");
    expect(out[1][0]).toContain("Spirit of Missing Lv1");
    expect(out[1][0]).toContain("· call mom"); // the playful name never hides the to-do
    expect(p.monsters).toHaveLength(3);
  });

  it("strikes a monster by name and by number, with XP and level up", () => {
    const { p, out } = run([
      ["laundry, tax form, call mom", at(DAY1)],
      ["laundry done", at(DAY1)],
      ["done 2", at(DAY1, 0.1)], // crit on the spirit (now #2)
    ]);
    expect(out[1][0]).toContain("You strike the Laundry Golem");
    expect(out[1][0]).toContain("+20 XP");
    expect(out[2][0]).toContain("Spirit of Missing");
    expect(out[2][0]).toContain("CRITICAL HIT");
    expect(p.monsters.map((m) => m.name)).toEqual(["Tax Hydra"]);
    expect(p.xp).toBe(35);
  });

  it("levels up and clears the board with confetti", () => {
    let p: Player | null = null;
    let last;
    for (const m of ["tax form, report", "tax done", "report done"]) {
      last = play(p, "h", m, at(DAY1));
      p = last.player;
    }
    expect(last!.replies[0].text).toContain("BOARD CLEARED");
    expect(last!.replies[0].effect?.name).toBe("confetti");
    expect(levelFromXp(p!.xp)).toBe(2);
  });

  it("wounds a big monster", () => {
    const { p, out } = run([["tax form", at(DAY1)], ["started tax", at(DAY1)]]);
    expect(out[1][0]).toContain("You cut a head off the Tax Hydra: Find last year's return");
    expect(out[1][0]).toContain("next: Gather this year's forms");
    expect(p.monsters[0].level).toBe(4);
    expect(p.monsters[0].cut).toBe(1);
  });

  it("asks which one when ambiguous, then accepts a number", () => {
    const { p, out } = run([
      ["laundry, dishes", at(DAY1)],
      ["done", at(DAY1)],
      ["2", at(DAY1)],
    ]);
    expect(out[1][0]).toContain("Which one");
    expect(out[2][0]).toContain("Dish Kraken");
    expect(p.monsters.map((m) => m.name)).toEqual(["Laundry Golem"]);
  });

  it("grows survivors overnight", () => {
    const { p, out } = run([["tax form, laundry", at(DAY1)], ["status", at(DAY2)]]);
    expect(out[1][0]).toContain("While you slept");
    expect(out[1][0]).toContain("Tax Hydra grew a second head (Lv6)");
    expect(p.monsters[0].level).toBe(6);
  });

  it("keeps a streak across days", () => {
    const { p } = run([["laundry", at(DAY1)], ["laundry done", at(DAY1)], ["dishes", at(DAY2)], ["dishes done", at(DAY2)]]);
    expect(p.streak).toBe(2);
  });

  it("counts an off-board victory", () => {
    const { p, out } = run([["laundry", at(DAY1)], ["done walk the dog", at(DAY1)]]);
    expect(out[1][0]).toContain("never even told me about");
    expect(p.slain).toBe(1);
  });

  it("honours STOP with no reply", () => {
    const o = play(null, "h", "STOP", at(DAY1));
    expect(o.replies).toHaveLength(0);
    expect(o.player.optedOut).toBe(true);
  });

  it("reads 'get taxes done' as a to-do", () => {
    const { p } = run([["START", at(DAY1)], ["get taxes done", at(DAY1)]]);
    expect(p.monsters[0].name).toBe("Tax Hydra");
  });

  it("splits lists in many shapes", () => {
    expect(splitTodos("- laundry\n- tax form\n3. call mom")).toEqual(["laundry", "tax form", "call mom"]);
    expect(splitTodos("dishes and gym; email Sam")).toEqual(["dishes", "gym", "email Sam"]);
  });

  it("opens with a classic main menu and navigates by number", () => {
    // first contact is one message with the tavern card; the menu comes when asked
    const { out } = run([["START", at(DAY1)], ["menu", at(DAY1)], ["3", at(DAY1)], ["1", at(DAY1)]]);
    expect(out[0]).toHaveLength(1);
    expect(out[1][0]).toContain("1. Quest board");
    expect(out[1][0]).toContain("Obvious exits");
    expect(out[1][0]).toContain("3. Merchant");
    expect(out[2][0]).toContain("THE MERCHANT");
    expect(out[3][0]).toContain("Focus Potion is 15g. You have 10g");
  });

  it("earns gold, buys and uses a focus potion that sets a real timer", () => {
    const { p, out } = run([
      ["tax form", at(DAY1)],
      ["tax done", at(DAY1)], // Lv5 → 25g loot, plus 10 starting
      ["buy potion", at(DAY1)],
      ["use potion", at(DAY1)],
    ]);
    expect(out[1][0]).toContain("+25g");
    expect(out[2][0]).toContain("You got Focus Potion");
    expect(out[3][0]).toContain("I'll text you at");
    expect(p.reminders!.some((r) => r.kind === "focus")).toBe(true);
    expect(p.bag!.potion).toBe(1); // started with one, bought one, used one
  });

  it("sets a trap from 'laundry at 7pm' after a yes, and springs it", () => {
    const { p, out } = run([["laundry at 7pm, dishes", at(DAY1)], ["yes", at(DAY1)]]);
    expect(out[0].at(-1)).toContain("Set a trap for the Laundry Golem at 7:00 PM today");
    expect(out[1][0]).toContain("Trap set");
    const r = p.reminders![0];
    expect(new Date(r.at).toISOString()).toBe("2026-12-13T00:00:00.000Z"); // 7pm ET
    const msg = trapMessage(p, r, at("2026-12-13T00:00:30Z"));
    expect(msg!.text).toContain("TRAP SPRUNG");
    expect(msg!.text).toContain("Laundry Golem");
  });

  it("sends a morning report once, from 8am", () => {
    const { p } = run([["tax form", at(DAY1)]]);
    expect(morningReport(p, at("2026-12-13T12:00:00Z"))).toBeNull(); // 7am ET
    const r = morningReport(p, at("2026-12-13T13:30:00Z"))!; // 8:30 ET
    expect(r.reply.text).toContain("A NEW DAY");
    expect(r.reply.text).toContain("second head");
    expect(morningReport(r.player, at("2026-12-13T14:00:00Z"))).toBeNull();
  });

  it("shows bars in replies", () => {
    const { out } = run([["laundry", at(DAY1)], ["laundry done", at(DAY1)]]);
    expect(out[0][0]).toContain("ENCOUNTER\n");
    expect(out[0][0]).toContain("Laundry Golem Lv2  ▰▰");
    expect(out[1][0]).toMatch(/XP ▰+▱+ 20\/50/);
  });
});

describe("time parser", () => {
  const now = new Date("2026-12-12T15:00:00Z"); // 10:00 ET
  const tz = "America/New_York";
  it("reads common times", () => {
    expect(parseWhen("laundry at 7pm", now, tz)!.label).toBe("7:00 PM today");
    expect(parseWhen("laundry at 7pm", now, tz)!.rest).toBe("laundry");
    expect(parseWhen("tax at 9", now, tz)!.label).toBe("9:00 PM today"); // 9am passed
    expect(parseWhen("gym tomorrow at 6:30am", now, tz)!.label).toBe("6:30 AM tomorrow");
    expect(parseWhen("call mom in 2 hours", now, tz)!.label).toBe("12:00 PM today");
    expect(parseWhen("dishes tonight", now, tz)!.label).toBe("8:00 PM today");
  });
  it("ignores bare numbers", () => {
    expect(parseWhen("call 2 people", now, tz)).toBeNull();
  });
});

describe("language and questions", () => {
  it("never turns a question into a monster", () => {
    const { p, out } = run([["START", at(DAY1)], ["how does this work?", at(DAY1)], ["what can I do", at(DAY1)]]);
    expect(p.monsters).toHaveLength(0);
    expect(out[1][0]).toContain("I only know quests"); // stays in character
  });

  it("answers '可以换语言吗' with the language picker, then switches", () => {
    const { p, out } = run([["START", at(DAY1)], ["可以换语言吗", at(DAY1)], ["2", at(DAY1)]]);
    expect(p.monsters).toHaveLength(0);
    expect(out[1].join("\n")).toContain("1. English");
    expect(out[2][0]).toContain("好的，接下来用中文");
    expect(out[2][0]).toContain("1. 任务板");
    expect(p.lang).toBe("zh");
    expect(p.langSet).toBe(true);
  });

  it("switches by name and back", () => {
    const { p, out } = run([["START", at(DAY1)], ["中文", at(DAY1)], ["English", at(DAY1)]]);
    expect(out[1][0]).toContain("任务板");
    expect(out[2][0]).toContain("English it is");
    expect(p.lang).toBe("en");
  });

  it("plays a full Chinese turn: spawn, heads, trap, done", () => {
    const { p, out } = run([
      ["晚上7点洗衣服，报税，给妈妈打电话", at(DAY1)],
      ["好", at(DAY1)],
      ["洗衣服做完了", at(DAY1)],
      ["砍 报税", at(DAY1)],
    ]);
    expect(p.lang).toBe("zh");
    expect(out[0][0]).toContain("出现了三只怪物");
    expect(out[0][0]).toContain("洗衣魔像");
    expect(out[0][0]).toContain("报税九头蛇");
    expect(out[0][0]).toContain("思念之灵");
    expect(out[0].join("\n")).toContain("找出去年的报税单");
    expect(out[0].at(-1)).toContain("今天晚上7:00");
    expect(out[0].at(-1)).toContain("给洗衣魔像设个陷阱");
    expect(out[1][0]).toContain("陷阱设好了");
    expect(out[2][0]).toContain("你一击命中洗衣魔像");
    expect(out[3][0]).toContain("你砍掉了报税九头蛇的一个头");
  });

  it("the welcome and the menu carry the tavern card", () => {
    const o = play(null, "h", "START", at(DAY1));
    expect(o.replies).toHaveLength(1);
    expect(o.replies[0].card?.kind).toBe("menu");
    const m = play(o.player, "h", "menu", at(DAY1));
    expect(m.replies[0].card?.lines).toContain("LANGUAGE");
  });

  it("reads Chinese times", () => {
    const now = new Date("2026-12-12T15:00:00Z"); // 10:00 ET
    const tz = "America/New_York";
    expect(parseWhen("晚上7点洗衣服", now, tz)!.rest).toBe("洗衣服");
    expect(parseWhen("晚上7点洗衣服", now, tz)!.at.toISOString()).toBe("2026-12-13T00:00:00.000Z");
    expect(parseWhen("明天上午9点半去健身", now, tz)!.at.toISOString()).toBe("2026-12-13T14:30:00.000Z");
    expect(parseWhen("2小时后给妈妈打电话", now, tz)!.at.toISOString()).toBe("2026-12-12T17:00:00.000Z");
    expect(parseWhen("给妈妈打电话", now, tz)).toBeNull();
  });

  it("maps model answers to moves", () => {
    expect(toIntent({ type: "todos", items: ["laundry at 7pm", "tax"] })!.intent).toEqual({ t: "todos", text: "laundry at 7pm\ntax" });
    expect(toIntent({ type: "command", command: "lang_ask" })!.intent).toEqual({ t: "lang", to: null });
    expect(toIntent({ type: "question", answer: "Text menu." })!.answer).toBe("Text menu.");
    expect(toIntent({ type: "nonsense" })).toBeNull();
  });

  it("uses the model's reading over the rules", () => {
    const o = play(null, "h", "ugh so much to do: laundry and also my taxes I guess", {
      ...at(DAY1), intent: { t: "todos", text: "laundry\ntaxes" },
    });
    expect(o.player.monsters.map((m) => m.name)).toEqual(["Laundry Golem", "Tax Hydra"]);
  });

  it("names the hero and raises attributes from real wins", () => {
    const { p, out } = run([["START", at(DAY1)], ["name Aria", at(DAY1)], ["call mom, tax form", at(DAY1)], ["call mom done", at(DAY1)], ["hit tax", at(DAY1)], ["status", at(DAY1)]]);
    expect(out[1][0]).toContain("Hail, Aria the Wanderer");
    expect(out[3][0]).toContain("CHA +1");
    expect(out[5][0]).toContain("CHARACTER SHEET");
    expect(out[5][0]).toContain("Aria · Lv1");
    expect(out[5][0]).toMatch(/【CHA】 9/);
    expect(out[5][0]).toMatch(/【WIS】 9/);
    expect(p.name).toBe("Aria");
  });

  it("does not read 'name' inside a to-do as a name", () => {
    const { p } = run([["START", at(DAY1)], ["rename the files, laundry", at(DAY1)]]);
    expect(p.name).toBeUndefined();
    expect(p.monsters).toHaveLength(2);
  });

  it("drops gear the hero wears, raising a stat, and sells a spare", () => {
    const { p, out } = run([
      ["tax form, paperwork", at(DAY1)],
      ["tax done", at(DAY1, 0.3)], // no crit (0.3 >= 0.2), drop (0.3 < 0.6)
      ["paperwork done", at(DAY1, 0.3)], // same helm slot, same bonus: sold
      ["status", at(DAY1)],
    ]);
    expect(out[1][0]).toContain("It dropped Hydra-Scale Helm! You put it on. STR +1");
    expect(out[2][0]).toContain("so you sell it: +5g");
    expect(p.gear).toEqual({ head: "hydra" });
    expect(out[3][0]).toContain("Wearing: Hydra-Scale Helm (STR +1)");
    expect(out[3][0]).toMatch(/【STR】11/); // 8 + 2 wins + 1 helm
  });

  it("drops nothing on an unlucky roll", () => {
    const { p } = run([["laundry", at(DAY1)], ["laundry done", at(DAY1, 0.9)]]);
    expect(p.gear ?? {}).toEqual({});
  });

  it("answers 'profile' with a private link placeholder, and 'new link' clears the old token", () => {
    const { p, out } = run([["START", at(DAY1)], ["profile", at(DAY1)]]);
    expect(out[1][0]).toContain("{{PROFILE_URL}}");
    expect(out[1][0]).toContain("nobody can change it");
    const withToken = { ...p, web: "abcdefghijklmnop" };
    const o = play(withToken, "hash1", "new link", at(DAY1));
    expect(o.intent).toBe("profile");
    expect(o.player.web).toBeUndefined();
  });

  it("hangs trophies by kind and lets the hero pick a look by text", () => {
    const { p, out } = run([["laundry, dishes", at(DAY1)], ["laundry done", at(DAY1)], ["dishes done", at(DAY1)], ["look", at(DAY1)], ["look 2", at(DAY1)]]);
    expect(p.trophies).toEqual({ golem: 1, kraken: 1 });
    expect(out[3][0]).toContain("look beastfolk fox snow river crimson"); // plain "look" explains look words
    expect(p.look).toBe("hero_f");
  });

  it("starts a web hero in the browser's time zone and names the date and zone before setting a trap", () => {
    const o = play(null, "h", "laundry at 7pm", { ...at(DAY1), tz: "America/Los_Angeles" });
    expect(o.player.tz).toBe("America/Los_Angeles");
    const q = o.replies.at(-1)!.text;
    expect(q).toContain("7:00 PM today, Sat, Dec 12 (PST)");
    expect(q).toContain("Wrong time zone?");
  });
});

describe("the world on the phone", () => {
  it("a win sends Hearthlight home and points to the new trophy", () => {
    const { out } = run([["START", at(DAY1)], ["laundry", at(DAY1)], ["laundry done", at(DAY1)]]);
    expect(out[2][0]).toContain("Hearthlight flows back");
    expect(out[2][0]).toContain("A new trophy hangs in your room upstairs: Laundry Golem");
  });
});

describe("plain text on the phone", () => {
  it("never sends emoji, whatever the turn", () => {
    const now = new Date("2026-12-13T17:00:00Z");
    let p: Parameters<typeof play>[0] = null;
    for (const msg of ["start", "menu", "laundry at 7pm, tax form, call mom", "yes", "laundry done", "hit tax", "2", "shop", "bag", "traps", "look", "中文", "菜单"]) {
      const o = play(p, "emoji-check", msg, { now, rng: () => 0.5 });
      p = o.player;
      for (const r of o.replies) expect(r.text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}]/u);
    }
  });
});

describe("the keeper never guesses the weather", () => {
  it("drops scenery after the first sentence", () => {
    expect(noWeather("I cannot see the weather, Hero. But the sky is quiet today. Tell me what you need to do.")).toBe("I cannot see the weather, Hero. Tell me what you need to do.");
    expect(noWeather("英雄，累了就歇一歇。今晚的月光很温柔。先告诉我你今天想完成什么？")).toBe("英雄，累了就歇一歇。先告诉我你今天想完成什么？");
  });
});

describe("mirror of rebirth", () => {
  it("is sold by the merchant and opens the race choice for a day", () => {
    const now = new Date("2026-12-13T17:00:00Z");
    let o = play(null, "mirror", "START", { now, rng: () => 0.5 });
    o.player.gold = 60;
    o = play(o.player, "mirror", "buy mirror", { now, rng: () => 0.5 });
    expect(o.replies[0].text).toContain("Mirror of Rebirth");
    o = play(o.player, "mirror", "use mirror", { now, rng: () => 0.5 });
    expect(o.replies[0].text).toContain("choose your people again");
    expect(new Date(o.player.rebirthUntil!).getTime()).toBe(now.getTime() + 24 * 3600_000);
  });
});

describe("your look on the phone", () => {
  const now = new Date("2026-12-13T17:00:00Z");
  const ctx = { now, rng: () => 0.5 };
  it("reads look words and writes them back the same", async () => {
    const { parseLook, lookWords } = await import("../lib/heroes");
    const s = parseLook("look beastfolk rabbit snow river crimson")!;
    expect(s).toMatchObject({ race: "beast", body: 3, fur: 1, tunic: 1, cloak: 0 });
    expect(lookWords(s)).toBe("beastfolk rabbit snow river crimson");
    expect(parseLook("elf wheat plum midnight")).toMatchObject({ race: "elf", hair: 2, tunic: 2, cloak: 1 });
    expect(parseLook("look shiny")).toBeNull();
  });
  it("saves a look by text, draws it on the card, and keeps the race unless reborn", () => {
    let o = play(null, "look", "START", ctx);
    o = play(o.player, "look", "look elf wheat plum midnight", ctx);
    expect(o.player.style).toMatchObject({ race: "elf", hair: 2 });
    expect(o.replies[0].card?.hero.style?.race).toBe("elf");
    o = play(o.player, "look", "look dragonborn crimson forest crimson", ctx);
    expect(o.replies[0].text).toContain("Mirror of Rebirth");
    expect(o.player.style?.race).toBe("elf");
    o = play(o.player, "look", "look elf frost river pine", ctx);
    expect(o.player.style).toMatchObject({ race: "elf", hair: 4 });
  });
});

describe("hearthkeeper pass and pet", () => {
  const now = new Date("2026-12-13T17:00:00Z");
  const ctx = { now, rng: () => 0.5, unlockWord: "ember42" };
  it("unlocks only with the receipt word, then an egg hatches on the next real win and grows", () => {
    let o = play(null, "pet", "START", ctx);
    o = play(o.player, "pet", "unlock nope", ctx);
    expect(o.player.full).toBeFalsy();
    o = play(o.player, "pet", "pet", ctx);
    expect(o.replies[0].text).toContain("Hearthkeeper Pass");
    o = play(o.player, "pet", "unlock EMBER42", ctx);
    expect(o.player.full).toBe(true);
    expect(o.player.pet?.wins).toBe(0);
    o = play(o.player, "pet", "name pet Pip", ctx);
    expect(o.player.pet?.name).toBe("Pip");
    o = play(o.player, "pet", "laundry", ctx);
    o = play(o.player, "pet", "laundry done", ctx);
    expect(o.replies[0].text).toContain("Your egg cracks: Pip");
    expect(o.player.pet?.wins).toBe(1);
  });
  it("never unlocks when no word is configured", () => {
    let o = play(null, "pet2", "START", { now, rng: () => 0.5 });
    o = play(o.player, "pet2", "unlock anything", { now, rng: () => 0.5 });
    expect(o.player.full).toBeFalsy();
  });
});

describe("expeditions", () => {
  it("move one stage per day with a real win and end on a boss made of the oldest quest", () => {
    const day = (n: number) => ({ now: new Date(Date.UTC(2026, 11, 13 + n, 17)), rng: () => 0.5, unlockWord: "ember42" });
    let o = play(null, "exp", "START", day(0));
    o = play(o.player, "exp", "tax form", day(0)); // the quest put off longest
    o = play(o.player, "exp", "unlock ember42", day(0));
    expect(o.player.expedition?.stage).toBe(0);
    o = play(o.player, "exp", "laundry", day(0));
    o = play(o.player, "exp", "laundry done", day(0));
    expect(o.replies[0].text).toContain("Expedition · The Whispering Woods 1/7");
    o = play(o.player, "exp", "dishes", day(0));
    o = play(o.player, "exp", "dishes done", day(0));
    expect(o.player.expedition?.stage).toBe(1); // same day counts once
    for (let n = 1; n <= 6; n++) {
      o = play(o.player, "exp", `walk ${n}`, day(n));
      o = play(o.player, "exp", `walk ${n} done`, day(n));
    }
    expect(o.player.expedition?.done).toBe(true);
    expect(o.replies[0].text).toContain('the Someday Wyrm. It wears the shape of "tax form"');
    o = play(o.player, "exp", "new expedition", day(6));
    expect(o.replies[0].text).toContain("The Iron Hills");
  });
});

describe("the hearth board", () => {
  it("counts Hearthlight earned this week and resets on Monday", () => {
    const sun = { now: new Date("2026-12-13T17:00:00Z"), rng: () => 0.5 };
    const mon = { now: new Date("2026-12-14T17:00:00Z"), rng: () => 0.5 };
    let o = play(null, "hb", "START", sun);
    o = play(o.player, "hb", "laundry", sun);
    o = play(o.player, "hb", "laundry done", sun);
    expect(o.player.week).toEqual({ key: "2026-W50", xp: 20 });
    o = play(o.player, "hb", "dishes", mon);
    o = play(o.player, "hb", "dishes done", mon);
    expect(o.player.week).toEqual({ key: "2026-W51", xp: 20 });
  });
  it("'rank' leaves a line for the turn runner to fill", async () => {
    const { RANK_LINE } = await import("../lib/engine");
    const o = play(null, "hb2", "rank", { now: new Date("2026-12-13T17:00:00Z"), rng: () => 0.5 });
    const r = play(o.player, "hb2", "rank", { now: new Date("2026-12-13T17:00:00Z"), rng: () => 0.5 });
    expect(r.replies[0].text).toContain(RANK_LINE);
  });
});

describe("plan my day and counsel (pass)", () => {
  const ctx = { now: new Date("2026-12-13T17:00:00Z"), rng: () => 0.5, unlockWord: "ember42" };
  it("plans three in order: today's trap, the quickest win, one head off the heaviest", () => {
    let o = play(null, "plan", "START", ctx);
    o = play(o.player, "plan", "plan", ctx);
    expect(o.replies[0].text).toContain("Hearthkeeper Pass");
    o = play(o.player, "plan", "unlock ember42", ctx);
    o = play(o.player, "plan", "laundry at 7pm, call mom, tax form", ctx);
    o = play(o.player, "plan", "yes", ctx);
    o = play(o.player, "plan", "plan", ctx);
    const t = o.replies[0].text;
    expect(t).toContain("TODAY'S PLAN");
    expect(t.indexOf("Laundry Golem")).toBeLessThan(t.indexOf("Spirit of Missing"));
    expect(t.indexOf("Spirit of Missing")).toBeLessThan(t.indexOf("Tax Hydra"));
    expect(t).toContain('text "hit tax');
  });
  it("sharing a worry is free and grows the hero once a day", async () => {
    const { COUNSEL_LINE } = await import("../lib/engine");
    let o = play(null, "c", "START", ctx);
    const xp0 = o.player.xp;
    o = play(o.player, "c", "talk I'm so tired today", ctx);
    expect(o.intent).toBe("counsel");
    expect(o.replies[0].text.startsWith(COUNSEL_LINE)).toBe(true);
    expect(o.replies[0].text).toContain("BURDEN SHARED");
    expect(o.replies[0].text).toContain("WIS +1 (now 9)");
    expect(o.player.xp).toBe(xp0 + 10);
    o = play(o.player, "c", "talk still tired", ctx); // the same day: kind words, no second reward
    expect(o.replies[0].text).toBe(COUNSEL_LINE);
    expect(o.player.feats?.wis).toBe(1);
  });
  it("the model's worry becomes counsel", () => {
    expect(toIntent({ type: "worry" })?.intent).toEqual({ t: "counsel", text: "" });
  });
  it("recognises a crisis in English and Chinese", async () => {
    const { isCrisis } = await import("../lib/counsel");
    expect(isCrisis("honestly I want to die")).toBe(true);
    expect(isCrisis("我真的不想活了")).toBe(true);
    expect(isCrisis("laundry is killing me lol")).toBe(false);
  });
});

import { isPlainList } from "../lib/game";
describe("plain lists", () => {
  it("knows a comma list is to-dos and a question is not", () => {
    expect(isPlainList("water plants, tax form, call grandma")).toBe(true);
    expect(isPlainList("洗衣服，报税，给妈妈打电话")).toBe(true);
    expect(isPlainList("what can I do, keeper?")).toBe(false);
    expect(isPlainList("I feel tired today")).toBe(false);
  });
});

describe("the week's Hollow Warlord", () => {
  it("summon boss binds today's monsters, each to-do cuts a head, the last fells it", () => {
    const { p, out } = run([
      ["START", at(DAY1)],
      ["laundry, tax form, call mom", at(DAY1)],
      ["summon boss", at(DAY1)],
      ["laundry done", at(DAY1)],
      ["call mom done", at(DAY1)],
    ]);
    expect(out[2][0]).toContain("THE WARLORD RISES");
    expect(out[2][0]).toContain("tax form");
    expect(out[3].join("\n")).toContain("loses a head");
    expect(out[4].join("\n")).not.toContain("WARLORD SLAIN");
    expect(p.boss?.ids.length).toBe(1);
    const o = play(p, "hash1", "tax form done", at(DAY1));
    expect(o.replies[0].text).toContain("WARLORD SLAIN");
    expect(o.player.boss).toBeNull();
    expect(o.player.bossesSlain).toBe(1);
    // once a week
    const again = play(o.player, "hash1", "summon boss", at(DAY1));
    expect(again.replies[0].text).toContain("already faced");
  });

  it("needs two monsters, and 'boss' explains itself when none stands", () => {
    const { out } = run([["START", at(DAY1)], ["boss", at(DAY1)], ["laundry", at(DAY1)], ["summon boss", at(DAY1)]]);
    expect(out[1][0]).toContain("summon boss");
    expect(out[3][0]).toContain("at least two");
  });

  it("gathers on its own at dawn from monsters that survived two nights, and the morning report says so", () => {
    let o = play(null, "hash1", "START", at(DAY1));
    o = play(o.player, "hash1", "laundry, call mom", at(DAY1));
    o = play(o.player, "hash1", "status", at("2026-12-13T15:00:00Z"));
    expect(o.player.boss ?? null).toBeNull(); // one night is not enough
    const r = morningReport(o.player, at("2026-12-14T14:00:00Z")); // 9am ET, two nights after
    expect(r?.reply.text).toContain("THE WARLORD RISES");
    expect(r?.player.boss?.ids.length).toBe(2);
  });

  it("the morning report counts yesterday's wins", () => {
    let o = play(null, "hash1", "START", at(DAY1));
    o = play(o.player, "hash1", "laundry, call mom, tax form", at(DAY1));
    o = play(o.player, "hash1", "laundry done", at(DAY1));
    const r = morningReport(o.player, at("2026-12-13T14:00:00Z"));
    expect(r?.reply.text).toContain("Yesterday 1 fell to you");
  });
});

describe("clear board", () => {
  it("takes every monster and its traps off the board without XP", () => {
    const { p, out } = run([["START", at(DAY1)], ["laundry, tax form", at(DAY1)], ["summon boss", at(DAY1)], ["clear board", at(DAY1)]]);
    expect(out[3][0]).toContain("take all 2 notices down");
    expect(p.monsters.length).toBe(0);
    expect(p.boss).toBeNull();
    expect(p.xp).toBe(0);
  });
});

it("a Warlord cleared away unbeaten can be summoned again", () => {
  const { out } = run([["START", at(DAY1)], ["laundry, tax form", at(DAY1)], ["summon boss", at(DAY1)], ["clear board", at(DAY1)], ["laundry, tax form", at(DAY1)], ["summon boss", at(DAY1)]]);
  expect(out[5][0]).toContain("THE WARLORD RISES");
});

import { describe, expect, it } from "vitest";
import { buildIcs, escapeText, foldLine, utcStamp } from "../lib/ics";
import { play, type Ctx } from "../lib/engine";

const enc = new TextEncoder();
const NOW = new Date("2026-12-14T15:00:00.000Z");

describe("calendar traps (.ics)", () => {
  it("folds at 75 octets, continuation lines included, without splitting emoji or Chinese", () => {
    const line = "SUMMARY:" + "陷阱🧺".repeat(40);
    const parts = foldLine(line).split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(enc.encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(line); // unfolding gives the line back
  });
  it("escapes TEXT values once", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\;c\\\\d\\ne");
  });
  it("writes valid UTC stamps even with milliseconds", () => {
    expect(utcStamp(new Date("2026-12-14T15:04:05.123Z"))).toBe("20261214T150405Z");
  });
  it("builds a calendar with an event and an alarm per trap, skipping past ones", () => {
    const ics = buildIcs(
      [{ id: 1, label: "laundry", at: "2026-12-14T19:00:00.000Z", monster: "Laundry Golem" }, { id: 2, label: "old", at: "2026-12-13T19:00:00.000Z" }],
      { calName: "Life RPG Traps", url: "https://example.test", now: NOW, skipPast: true },
    );
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:trap-1@life-rpg");
    expect(ics).toContain("DTSTART:20261214T190000Z\r\nDTEND:20261214T191500Z");
    expect(ics).toContain("DESCRIPTION:Monster: Laundry Golem\\nhttps://example.test");
    expect(ics).toContain("TRIGGER:-PT0M");
    expect(ics).not.toContain("trap-2@");
    expect(ics.split("\r\n").every((l) => enc.encode(l).length <= 75)).toBe(true);
  });
  it("an empty list is still a valid calendar", () => {
    const ics = buildIcs([], { calName: "x", now: NOW });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).not.toContain("BEGIN:VEVENT");
  });
  it("\"calendar\" answers with the private feed link", () => {
    const ctx: Ctx = { now: NOW, rng: () => 0.5 };
    let o = play(null, "c", "START", ctx);
    o = play(o.player, "c", "calendar", ctx);
    expect(o.intent).toBe("calendar");
    expect(o.replies[0].text).toContain("{{CALENDAR_URL}}");
  });
});

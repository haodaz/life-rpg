// A hero's reminder traps as an iCalendar (.ics) feed their phone calendar can subscribe to.
// The first version of this module was built with Shelled AI (Merry Shipmas Power-up); we reviewed it and fixed
// three RFC 5545 bugs: continuation lines were 1 octet too long, the newline before the link was escaped twice,
// and times with milliseconds made invalid stamps.

export type IcsTrap = { id: number; label: string; at: string /* ISO UTC */; monster?: string };
export type IcsOptions = { calName: string; url?: string; now?: Date; skipPast?: boolean };

const enc = new TextEncoder();
const octets = (s: string) => enc.encode(s).length;

/** Fold a content line at 75 octets (RFC 5545 §3.1): continuation lines start with a space, which counts. */
export function foldLine(line: string): string {
  const out: string[] = [];
  let chunk = "";
  for (const ch of line) { // for..of walks code points, so an emoji or a Chinese character is never split
    const limit = out.length === 0 ? 75 : 74;
    if (chunk && octets(chunk + ch) > limit) { out.push(chunk); chunk = ch; } else chunk += ch;
  }
  out.push(chunk);
  return out.join("\r\n ");
}

/** Escape a TEXT value (RFC 5545 §3.3.11). Real newlines become the two characters \n. */
export function escapeText(value: string): string {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** 2026-12-14T15:04:05.123Z → 20261214T150405Z */
export function utcStamp(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "Z").replace(/[-:]/g, "");
}

export function buildIcs(traps: IcsTrap[], opts: IcsOptions): string {
  const now = opts.now ?? new Date();
  const shown = opts.skipPast ? traps.filter((t) => new Date(t.at).getTime() >= now.getTime()) : traps;
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Life RPG//Calendar Traps//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(opts.calName)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
  ];
  for (const t of shown) {
    const start = new Date(t.at);
    if (Number.isNaN(start.getTime())) continue;
    const end = new Date(start.getTime() + 15 * 60 * 1000);
    const description = `Monster: ${t.monster ?? "a monster"}` + (opts.url ? `\n${opts.url}` : ""); // escaped once, below
    lines.push(
      "BEGIN:VEVENT", `UID:trap-${t.id}@life-rpg`, `DTSTAMP:${utcStamp(now)}`, `DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`,
      `SUMMARY:${escapeText(`Trap: ${t.label}`)}`, `DESCRIPTION:${escapeText(description)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(`Trap: ${t.label}`)}`, "TRIGGER:-PT0M", "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

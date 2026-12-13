// Turns the web addresses in a reply into links you can tap (the hero page link "profile" sends, for one).
import { Fragment } from "react";

export function Linkify({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g);
  return <>{parts.map((s, i) => (i % 2 ? <a key={i} href={s} target="_blank" rel="noreferrer">{s.replace(/^https?:\/\//, "")}</a> : <Fragment key={i}>{s}</Fragment>))}</>;
}

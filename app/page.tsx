import GameWorld from "./components/GameWorld";

export const dynamic = "force-dynamic";

// The site is the game world. The text below is for crawlers and screen readers; the world draws itself on load.
export default function Home() {
  const number = (process.env.NEXT_PUBLIC_LINQ_NUMBER || "").replace(/[^\d+]/g, "");
  const sms = number ? `sms:${number}?&body=START` : null;
  return (
    <main>
      <GameWorld sms={sms} />
      <section className="sr-only">
        <h1>Life RPG</h1>
        <p>Life is an RPG. But you are the hero. An iMessage text adventure where your real to-dos become monsters: big ones split into small first steps, the line texts you when it is time to strike, and every finished task makes you stronger.</p>
        {sms ? <a href={sms}>Text START to play</a> : null}
      </section>
    </main>
  );
}

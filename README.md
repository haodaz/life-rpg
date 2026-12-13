# Life RPG

> Life is an RPG. But you are the hero.

An iMessage text adventure where your real to-dos are the monsters. Built on [Linq](https://linqapp.com) for Merry Shipmas 2026.

Text `laundry at 7pm, tax form, call mom` and three monsters appear: a Laundry Golem, a Tax Hydra, a Spirit of Missing.
Big ones split into three small first steps. At 7 PM the line texts you first: the trap has sprung.
Do the task, text `laundry done`, and you strike: XP, gold, levels. Skip it and it grows overnight.

Like the text-message games we played before phones had app stores, it is a numbered menu, a shop, a bag, HP bars and pixel battle cards.
Except every quest is something you actually need to get done.

## The companion world

The website is a small walkable world: you wake in your own room upstairs at the Sleeping Dragon, choose your look, go down to the tavern where the Keeper explains the bargain, and step out into Hearthmoor. People speak first, then show you the quest board, the merchant, the Realm Gate, the wanted posters. Text "profile" to the line and your link opens the world in *your* room, with a trophy for every kind of monster you have really defeated and the gear you wear. The web only shows; only real deeds change it.

You make your hero in the mirror upstairs: Human, Elf, Beastfolk or Dragonborn, a pixel standee whose hair, fur, scales, tunic and cloak are recoloured live (`scripts/pixelize_hero.mjs` locks each figure to `lib/heroPalette.ts`). Under the Realm Gate, the Ember Trials (`lib/trials.ts`) are a five-floor roguelike fought with the attributes your real wins have earned; you get one run a day and one more for every real win, so the only way to get stronger, or to get more tries, is out in real life. `/?open=trials` opens them directly.

Built in code, after the approach of an earlier project: voxel props (`lib/voxel`, `lib/world3d/props.ts`), chibi sprite sheets made from generated turnarounds (`scripts/gen_hero.sh`, `scripts/build_sprite_sheet.mjs`), anime portraits for dialogue scenes.

## The Hearthkeeper Pass

A one-time $3 full version (Stripe payment link on the merchant's page; the receipt shows a word you text to the line as "unlock <word>"). It adds a hearthling pet that hatches and grows only with real wins (`lib/pet.ts`) expeditions, seven-day chapters advanced one stage per day with a real win (`lib/expedition.ts`), "plan" (today's three quests in order) and "talk" (the Keeper's counsel, `lib/counsel.ts`). Any message that sounds like a crisis, from any player, gets a fixed careful reply pointing to real people, never a monster or a model's improvisation. The game itself, everything a judge or new player meets, stays free.

## How it works

- `app/api/linq` receives Linq webhooks (Standard Webhooks signature check, 300 s replay guard, dedupe), answers in about 0.1 s, then sends the reply and a battle card image.
- `lib/engine.ts` is the game: pure, synchronous, tested. English and 中文.
- `lib/llm.ts` points every model call at Nebius Token Factory (`https://api.tokenfactory.nebius.com/v1`, model `Qwen/Qwen3-30B-A3B-Instruct-2507`); only the key comes from the environment (`LLM_API_KEY`). The practice table on the site shows a trace under each answer: the model name, Nebius Token Factory and the latency, or "Rules engine" when no model call was needed.
- `lib/understand.ts` asks an open model on Nebius (Qwen3-30B-A3B) what a messy message means: new to-dos, a finished task, a command, or a question. A question never becomes a monster. Rules are the fallback.
- `lib/steps.ts` has the same model write three first steps for big tasks; hand-written plans otherwise.
- `app/api/tick` springs reminder traps and sends an 8 AM report, only to players who texted first.
- `lib/card.tsx` renders the pixel battle cards with `next/og`.

## Endpoints

- `GET /api/health`
- `GET /api/turns`: the last five live turns, players shown only as a hash, numbers and links removed.
- `POST /api/brain` with `{"message": "laundry, tax form", "session": "any-id"}`: the same brain the line uses.

## Run it

```bash
npm install
cp .env.example .env.local   # fill in your own keys
npm run dev
npm test
```

## Privacy

Sender handles are stored only as HMAC-SHA256 hashes. The line never texts anyone who has not texted it first, and `STOP` silences it.

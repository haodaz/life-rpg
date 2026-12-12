# Life RPG

> Life is an RPG. But you are the hero.

An iMessage text adventure where your real to-dos are the monsters. Built on [Linq](https://linqapp.com) for Merry Shipmas 2026.

Text `laundry at 7pm, tax form, call mom` and three monsters appear: a Laundry Golem, a Tax Hydra, a Spirit of Missing.
Big ones split into three small first steps. At 7 PM the line texts you first: the trap has sprung.
Do the task, text `laundry done`, and you strike: XP, gold, levels. Skip it and it grows overnight.

Like the text-message games we played before phones had app stores, it is a numbered menu, a shop, a bag, HP bars and pixel battle cards.
Except every quest is something you actually need to get done.

## How it works

- `app/api/linq` receives Linq webhooks (Standard Webhooks signature check, 300 s replay guard, dedupe), answers in about 0.1 s, then sends the reply and a battle card image.
- `lib/engine.ts` is the game: pure, synchronous, tested. English and 中文.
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

# Life RPG · game loop (v2)

> Life is an RPG. But you are the hero.

You text your to-dos. They become monsters. The line does real work behind the game:
it **splits big tasks into first steps** and **texts you at the time you chose**. Doing the task wins the fight.

## Main menu: the tavern (old text-adventure style, reply a number)

A room, what is here, and the obvious exits, like the MUDs and SMS games of the 90s, in a light parchment look.
Text `name Aria` to name your hero. Real wins raise D&D attributes: CHA (calls, messages, family), DEX (chores), STR (taxes, deadlines, moves), INT (study, code, bills), WIS (steps cut), CON (streak, workouts, sleep).

```
━━ LIFE RPG ━━
🛡️ Hero Lv1 Wanderer · 💰 10g
1. ⚔️ Quest board   2. 🧍 Hero status   3. 🏪 Shop
4. 🎒 Bag           5. 🪤 Traps          6. 📖 How to fight   7. 🌐 Language 语言
```
Sent on START, and on `menu` / `0`, with a pixel menu card. A pending "which one?" question wins over menu numbers.

## The loop

| You text | What happens |
|---|---|
| `laundry at 7pm, tax form, call mom` | Encounter: three monsters with HP pips (level = HP). Big ones (Lv3+) get **3 heads = 3 small steps** (open model if configured, hand-written plan otherwise). Then: "⏰ Set a trap for the Laundry Golem at 7:00 PM today? (yes / no)" |
| `yes` | 🪤 Trap set. At 7:00 PM the line texts first: "━━ TRAP SPRUNG ━━ The Laundry Golem stirs!" with the first move. |
| `hit tax` | ✂️ Cut one head (one step done): −1 level, +10 XP, shows the next step. The last head kills it. |
| `laundry done` / `done 2` | ⚔️ Strike it down: XP = 10 × level (20% crit ×1.5), gold = 5 × level. |
| `skip tax` | Retreat; it grows tonight. |
| nothing | At 8:00 their time (only if active in the last 3 days): "━━ A NEW DAY ━━", overnight growth, the board, the easiest win. |
| `STOP` | Silence until they text again. |

## Gear

Five slots: head, body, hands, weapon, trinket. About a third of victories drop the monster's gear (more for big ones):
Tax Hydra → 🪖 Hydra-Scale Helm (STR +1), Laundry Golem → 👕 Freshly Laundered Tunic (DEX +1), Spirit of Missing → 📿 Locket of Missing (CHA +1), Deadline Dragon → 🗡️ Deadline Blade (STR +2).
Better gear is worn at once; a spare sells for 5g. No extra commands. Shown on the character sheet and under the card portrait.

## Shop (every item does something real)

| Item | Price | Effect |
|---|---|---|
| 🧪 Focus Potion | 15g | A real 25-minute focus timer; the line texts you when it ends. (New heroes start with one.) |
| 📜 Scroll of Splitting | 10g | Splits any monster into 3 steps. |
| 🛡️ Rest Shield | 20g | One monster won't grow tonight. Rest is allowed. |
| 🍩 Real Treat | 40g | A real-life reward. |

## Understanding and language

- Fast path: rules handle commands, numbers, "X done", times. Answers in milliseconds.
- When the rules would read a message as new to-dos or a question, an open model on Nebius (Qwen3-30B-A3B, ~1 s) says what it means: a clean to-do list, a done/hit/skip, a command, or a short honest answer. A question never becomes a monster. If the model is off or slow (3.5 s cap), the rules decide.
- The same model writes the 3 steps for big monsters, in the player's language.
- English and 中文: menu item 7, or text "中文" / "English". Writing in Chinese switches automatically unless a language was picked on purpose. Battle cards stay English (pixel font).

## Look

- Text: `━━ BANNERS ━━`, HP pips `▰▰▰`, XP bar `XP ▰▰▰▱▱▱▱▱▱▱ 30/50`, iMessage screen effects on crits, level-ups and cleared boards.
- Image: each encounter / victory / trap / status reply carries a pixel-art battle card (blue RPG windows, Press Start 2P font, monster sprites with HP pips, hero XP bar), uploaded to Linq and sent with the text.

## Privacy

- Sender handles are stored only as HMAC-SHA256 hashes; chats are addressed by Linq's opaque chat id.
- `/api/turns` shows the last five turns with the hash prefix only, and scrubs digits, emails and links.

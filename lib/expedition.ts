// Expeditions (Hearthkeeper Pass): a chapter of seven stages. Each real day with at least one real win takes the
// hero one stage deeper; the last stage is a boss made of the quest they have put off longest. Days, not
// clicks: you cannot rush an expedition, you can only keep showing up.

export type Expedition = { chapter: number; stage: number; lastDay: string | null; done: boolean };

type Chapter = { name: string; zh: string; beats: [string, string][]; boss: [string, string] };

export const CHAPTERS: Chapter[] = [
  {
    name: "The Whispering Woods", zh: "低语森林",
    beats: [
      ["You step past the last fence of Hearthmoor. The trees lean in to listen.", "你迈过炉心村最后一道篱笆。树木俯身，仿佛在倾听。"],
      ["Lanterns hang in the branches, unlit. One flickers awake as you pass.", "枝头挂着熄灭的灯笼。你经过时，有一盏亮了。"],
      ["A fox made of moonlight walks beside you for a while, then vanishes.", "一只月光做成的狐狸陪你走了一段，又消失了。"],
      ["You find a stone with old names carved on it. Heroes who kept going.", "你发现一块刻着旧名字的石头。都是坚持走下去的英雄。"],
      ["The path forks. Your feet already know: the harder way.", "小路分岔。你的脚已经知道该走哪边：难的那条。"],
      ["Deep in the woods, something large is breathing. It has been waiting.", "森林深处，有个庞然大物在呼吸。它等你很久了。"],
    ],
    boss: ["the Someday Wyrm", "「改天再说」巨龙"],
  },
  {
    name: "The Iron Hills", zh: "铁丘",
    beats: [
      ["The road climbs into the hills. Old mine carts rust in the heather.", "道路爬进山丘。旧矿车在石楠丛里生锈。"],
      ["A watchtower light blinks on as you arrive. Someone left it ready.", "你一到，瞭望塔的灯就亮了。有人替你备好了。"],
      ["You cross a rope bridge without looking down. Mostly.", "你走过吊桥，没往下看。基本没看。"],
      ["Miners' chalk marks on the wall: tallies of days they came back.", "岩壁上有矿工的粉笔记号：数着他们回来的日子。"],
      ["The air gets warm. Something below is still burning.", "空气变暖了。底下还有东西在燃烧。"],
      ["At the bottom of the deepest shaft, two eyes open.", "在最深的矿井底部，一双眼睛睁开了。"],
    ],
    boss: ["the Pile Golem", "「堆积如山」魔像"],
  },
];

export const STAGES = 7;

export function startExpedition(chapter = 0): Expedition {
  return { chapter: chapter % CHAPTERS.length, stage: 0, lastDay: null, done: false };
}

/**
 * The first real win of a day takes the hero one stage deeper. Returns the story beat to tell, or null when
 * today already counted or the chapter is over. `oldest` names the boss's real-world shape.
 */
export function advance(e: Expedition, today: string, oldest: string | null, zh: boolean): { line: string; finished: boolean } | null {
  if (e.done || e.lastDay === today) return null;
  e.lastDay = today;
  e.stage += 1;
  const ch = CHAPTERS[e.chapter];
  const head = zh ? `【远征 · ${ch.zh} ${e.stage}/${STAGES}】` : `[Expedition · ${ch.name} ${e.stage}/${STAGES}]`;
  if (e.stage < STAGES) return { line: `${head} ${ch.beats[e.stage - 1][zh ? 1 : 0]}`, finished: false };
  e.done = true;
  const boss = ch.boss[zh ? 1 : 0];
  const shape = oldest ? (zh ? `它长着「${oldest}」的样子。` : ` It wears the shape of "${oldest}".`) : "";
  return {
    line: zh
      ? `${head} 你直面${boss}。${shape}你在现实里一天天坚持下来，它挡不住你。远征完成！`
      : `${head} You face ${boss}.${shape} Seven days of real deeds stand behind you, and it cannot hold. Expedition complete!`,
    finished: true,
  };
}

export function status(e: Expedition, zh: boolean): string {
  const ch = CHAPTERS[e.chapter];
  if (e.done) return zh ? `${ch.zh}的远征已完成。发「新远征」开始下一章。` : `${ch.name} is complete. Text "new expedition" for the next chapter.`;
  const left = STAGES - e.stage;
  return zh
    ? `远征：${ch.zh}，第 ${e.stage}/${STAGES} 段。每天在现实里赢一次，就前进一段，还剩 ${left} 天。`
    : `Expedition: ${ch.name}, stage ${e.stage}/${STAGES}. Each day with a real win takes you one stage deeper: ${left} to go.`;
}

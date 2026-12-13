import type { Metadata } from "next";
import QuestKeeperChat from "../components/QuestKeeperChat";

export const metadata: Metadata = {
  title: "Quest Keeper · hire it in ASI:One",
  description: "An ASI:One agent that turns your to-do list into an RPG quest board. Try it here without logging in.",
};

// Quest Keeper's public page: a tester can try the same job without an ASI:One login (reviewer note), then hire it there.
export default function Page() {
  return <QuestKeeperChat />;
}

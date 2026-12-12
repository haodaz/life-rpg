// Live mirror of the last five real iMessage turns. Players appear as a hash prefix; numbers, emails and links are scrubbed.
import { recentTurns } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const turns = await recentTurns(5, "turns");
  return Response.json({ turns, note: "Last 5 live iMessage turns. Sender ids are HMAC-SHA256 hashes; text is redacted." });
}

// The Hearth Board, public: this week's top heroes by Hearthlight, under epithets (never names or tasks).
import { hearthBoard } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET() {
  const b = await hearthBoard(new Date(), undefined, 10);
  return Response.json({ week: b.week, rows: b.rows }, { headers: { "Cache-Control": "public, max-age=60" } });
}

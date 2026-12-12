// Sends one reply over iMessage: battle card image (when the reply has one) plus the text, in one message.
import type { Reply } from "./engine";
import { renderCard } from "./card";
import { sendReply, uploadPng } from "./linq";

export async function deliver(chatId: string, reply: Reply): Promise<boolean> {
  let attachment: string | null = null;
  if (reply.card && process.env.CARDS !== "off") {
    try {
      attachment = await uploadPng(await renderCard(reply.card));
    } catch (e) {
      console.error("card render failed", e);
    }
  }
  const res = await sendReply(chatId, reply, attachment);
  if (!res.ok) console.error("linq send failed", res.status, res.body);
  return res.ok;
}

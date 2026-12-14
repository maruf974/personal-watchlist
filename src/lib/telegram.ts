export async function tg(method: string, body: Record<string, unknown>) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    /* notifications are best effort */
  }
}

export async function send(chatId: string | number | null | undefined, text: string) {
  if (!chatId) return;
  await tg("sendMessage", { chat_id: chatId, text, disable_web_page_preview: true });
}

export const appUrl = () => (process.env.APP_URL ?? "").replace(/\/+$/, "");
export const videoLink = (id: string) => `${appUrl()}/v/${id}`;

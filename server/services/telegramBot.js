/**
 * "Ask Saakshi" on Telegram.
 *
 * Long polling: the server asks Telegram for new messages (getUpdates waits
 * up to 30 s for one to arrive), so no public URL or webhook is needed and it
 * runs from a laptop as well as from Render. Each question goes to the same
 * LangGraph agent the web chat uses, answered as the demo coordinator (the
 * account behind the login page's "Try as coordinator" button).
 *
 * Started from server.js only when TELEGRAM_BOT_TOKEN is set. Run one copy:
 * Telegram allows a single poller per bot token.
 */

const { eq } = require('drizzle-orm');
const { getDb } = require('../db');
const { users } = require('../db/schema');
const { callAiService, translateAiServiceError } = require('./aiServiceClient');
const logger = require('../utils/logger');

const MAX_CHARS = 4000; // Telegram's limit is 4096 per message

const demoEmail = () => (process.env.DEMO_COORDINATOR_EMAIL ?? '22ucc430@lnmiit.ac.in').toLowerCase().trim();

async function telegram(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`Telegram ${method} failed: ${data.description}`);
  return data.result;
}

// The agent answers in Markdown; send plain text so stray symbols in an
// answer can never make Telegram reject the message.
function toPlainText(markdown = '') {
  const text = String(markdown)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .trim();
  return text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}…` : text;
}

async function answer(chatId, question) {
  if (question === '/start') {
    return telegram('sendMessage', {
      chat_id: chatId,
      text: "Hi! I'm Saakshi. Ask me about the club, e.g. \"Who are the most active volunteers?\""
    });
  }

  await telegram('sendChatAction', { chat_id: chatId, action: 'typing' });
  try {
    const [user] = await getDb()
      .select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.email, demoEmail()))
      .limit(1);
    if (!user) throw new Error('demo coordinator account not found');

    const result = await callAiService('/agent/ask', { method: 'POST', user, body: { question }, timeoutMs: 90000 });
    await telegram('sendMessage', { chat_id: chatId, text: toPlainText(result.answer) || "Sorry, I couldn't find an answer." });
  } catch (err) {
    logger.error({ err }, 'telegram answer failed');
    await telegram('sendMessage', { chat_id: chatId, text: `Sorry, ${translateAiServiceError(err).message}` });
  }
}

async function startTelegramBot() {
  if (!process.env.TELEGRAM_BOT_TOKEN) return;
  logger.info('Telegram bot polling for messages');

  let offset = 0;
  for (;;) {
    try {
      const updates = await telegram('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
      for (const update of updates) {
        offset = update.update_id + 1;
        const text = update.message?.text?.trim();
        if (text) {
          answer(update.message.chat.id, text).catch((err) => logger.error({ err }, 'telegram reply failed'));
        }
      }
    } catch (err) {
      logger.error({ err }, 'telegram polling failed; retrying in 5 s');
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

module.exports = { startTelegramBot, toPlainText };

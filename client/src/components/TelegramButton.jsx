import { useLocation } from 'react-router-dom';

// Floating "Chat on Telegram" button: opens the Saakshi bot, which answers
// with the same agent as Ask Saakshi (server/services/telegramBot.js).
const BOT = import.meta.env.VITE_TELEGRAM_BOT || 'saakshingobot';

// Pages with their own bar pinned to the bottom of the screen.
const HIDDEN_ON = ['/ask', '/attendance', '/prep'];

export default function TelegramButton() {
  const { pathname } = useLocation();
  if (!BOT || HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  return (
    <a
      href={`https://t.me/${BOT}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Saakshi on Telegram"
      className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-[#229ED9] px-4 py-3 text-sm font-medium text-white shadow-lg transition-transform hover:scale-105"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
      </svg>
      Chat on Telegram
    </a>
  );
}

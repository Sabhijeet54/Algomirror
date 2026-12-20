import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** The platform's Telegram alerts bot (BotFather username, without the @). */
export const TELEGRAM_BOT_USERNAME = 'ctp_platform_alerts_bot';

const signature = (secret: string, userId: string): string =>
  createHmac('sha256', secret).update(`telegram-link:${userId}`).digest('hex').slice(0, 16);

/** One-tap link code for a user: `<userId>_<signature>` (Telegram allows letters, digits, _ and - only). */
export function linkCode(userId: string, secret: string): string {
  return `${userId}_${signature(secret, userId)}`;
}

/** Returns the user id when the code was made by linkCode() with the same secret, else null. */
export function parseLinkCode(code: string, secret: string): string | null {
  const cut = code.lastIndexOf('_');
  if (cut <= 0) return null;
  const userId = code.slice(0, cut);
  const given = code.slice(cut + 1);
  const want = signature(secret, userId);
  if (given.length !== want.length) return null;
  return timingSafeEqual(Buffer.from(given), Buffer.from(want)) ? userId : null;
}

/** Secret Telegram sends back on every webhook call (derived from the bot token, so no new setting is needed). */
export function webhookSecret(botToken: string): string {
  return createHash('sha256').update(`telegram-webhook:${botToken}`).digest('hex').slice(0, 48);
}

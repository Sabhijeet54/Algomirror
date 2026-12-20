import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import type { PrismaClient } from '@ctp/database';
import { fetch as undiciFetch } from 'undici';
import { PRISMA } from '../common/prisma/prisma.service';
import { API_CONFIG, ApiConfig } from '../config/config.module';
import { parseLinkCode, linkCode, TELEGRAM_BOT_USERNAME, webhookSecret } from './telegram-link';

export interface TelegramUpdate {
  message?: { text?: string; chat?: { id: number } };
}

@Injectable()
export class TelegramService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Telegram');

  constructor(
    @Inject(PRISMA) private readonly prisma: PrismaClient,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
  ) {}

  private api(method: string, body: unknown): Promise<Awaited<ReturnType<typeof undiciFetch>>> {
    return undiciFetch(`https://api.telegram.org/bot${this.config.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  /** Tells Telegram where to send the bot's messages. Runs once at start; a failure only logs a warning. */
  async onApplicationBootstrap(): Promise<void> {
    const token = this.config.TELEGRAM_BOT_TOKEN;
    if (!token) return;
    try {
      const url = `${this.config.API_PUBLIC_URL.replace(/\/$/, '')}/telegram/webhook`;
      const res = await this.api('setWebhook', { url, secret_token: webhookSecret(token), allowed_updates: ['message'] });
      this.logger.log(`Telegram webhook set (${res.status})`);
    } catch (err) {
      this.logger.warn(`Telegram webhook not set: ${(err as Error).message}`);
    }
  }

  /** The one-tap link for a user: opens the bot with a code that identifies that user. */
  linkUrl(userId: string): string {
    return `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${linkCode(userId, this.config.JWT_SECRET)}`;
  }

  /** Handles one update from Telegram: "/start <code>" stores this chat as the user's alerts chat. */
  async handle(update: TelegramUpdate): Promise<void> {
    const text = update.message?.text?.trim();
    const chatId = update.message?.chat?.id;
    if (!text || chatId === undefined || !text.startsWith('/start')) return;
    const param = text.split(/\s+/)[1];
    const userId = param ? parseLinkCode(param, this.config.JWT_SECRET) : null;
    if (!userId) {
      await this.send(chatId, 'Open the "Connect Telegram" button in the platform Settings to link this chat.');
      return;
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
    if (!user) {
      await this.send(chatId, 'This link is not valid any more. Open "Connect Telegram" in the platform again.');
      return;
    }
    await this.prisma.user.update({ where: { id: userId }, data: { telegramChatId: String(chatId) } });
    await this.send(chatId, `Connected to ${user.name}. Your trade and order alerts will come here.`);
  }

  private async send(chatId: number, text: string): Promise<void> {
    if (!this.config.TELEGRAM_BOT_TOKEN) return;
    await this.api('sendMessage', { chat_id: chatId, text }).catch((err) => this.logger.warn(`reply failed: ${(err as Error).message}`));
  }
}

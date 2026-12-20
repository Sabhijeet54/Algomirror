import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Post, UnauthorizedException } from '@nestjs/common';
import { CurrentUser, Public, RequestUser } from '../common/decorators/auth.decorators';
import { API_CONFIG, ApiConfig } from '../config/config.module';
import { Inject } from '@nestjs/common';
import { webhookSecret } from './telegram-link';
import { TelegramService, TelegramUpdate } from './telegram.service';

@Controller('telegram')
export class TelegramController {
  constructor(
    private readonly tg: TelegramService,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
  ) {}

  /** The signed-in user's one-tap "Connect Telegram" link. */
  @Get('link')
  link(@CurrentUser() user: RequestUser): { url: string } {
    return { url: this.tg.linkUrl(user.id) };
  }

  /** Called by Telegram for each bot message. Only accepts calls that carry the secret set at start-up. */
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('webhook')
  async webhook(@Headers('x-telegram-bot-api-secret-token') secret: string | undefined, @Body() update: TelegramUpdate): Promise<{ ok: true }> {
    const token = this.config.TELEGRAM_BOT_TOKEN;
    if (!token || secret !== webhookSecret(token)) throw new UnauthorizedException();
    await this.tg.handle(update ?? {});
    return { ok: true };
  }
}

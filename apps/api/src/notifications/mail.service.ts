import { Global, Inject, Injectable, Logger, Module } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import { API_CONFIG, ApiConfig } from '../config/config.module';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

/**
 * Outbound email. Uses SMTP when SMTP_HOST is configured.
 * Without SMTP: in APP_ENV=development the message is written to the API log so the
 * verification flow can be exercised locally; elsewhere the send is skipped with a warning.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly transporter: Transporter | null;

  constructor(@Inject(API_CONFIG) private readonly config: ApiConfig) {
    this.transporter = config.SMTP_HOST
      ? nodemailer.createTransport({
          host: config.SMTP_HOST,
          port: config.SMTP_PORT,
          secure: config.SMTP_PORT === 465,
          auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } : undefined,
        })
      : null;
  }

  async send(message: MailMessage): Promise<void> {
    if (this.transporter) {
      await this.transporter.sendMail({ from: this.config.MAIL_FROM, ...message });
      return;
    }
    if (this.config.APP_ENV === 'development') {
      this.logger.log(`[dev mail] to=${message.to} subject="${message.subject}"\n${message.text}`);
      return;
    }
    this.logger.warn(`SMTP not configured; email "${message.subject}" was not sent.`);
  }

  async sendEmailVerification(to: string, name: string, token: string): Promise<void> {
    const link = `${this.config.WEB_ORIGIN}/verify-email?token=${encodeURIComponent(token)}`;
    await this.send({
      to,
      subject: 'Verify your email address',
      text: `Hi ${name},\n\nConfirm your email address by opening this link (valid for 24 hours):\n${link}\n\nIf you did not create an account, ignore this email.`,
    });
  }

  /** Sent when an admin / sub-admin creates an account: where to sign in and with what. */
  async sendWelcome(to: string, name: string, password: string, opts: { staff: boolean; licenceDays?: number | null; demo?: boolean }): Promise<void> {
    const brand = this.brandName();
    const link = `${this.config.WEB_ORIGIN}${opts.staff ? '/master-login' : '/login'}`;
    const plan = opts.demo
      ? 'Your account is on a demo licence: paper trading only.'
      : opts.licenceDays
        ? `Your licence is active for ${opts.licenceDays} day${opts.licenceDays === 1 ? '' : 's'}.`
        : '';
    const lines = [
      `Hi ${name},`,
      '',
      `Your ${brand} account is ready.`,
      ...(plan ? [plan] : []),
      '',
      `Sign in: ${link}`,
      `Email: ${to}`,
      `Password: ${password}`,
      '',
      'Please change your password after your first sign-in (Settings → Password).',
      '',
      `— ${brand}`,
    ];
    const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1f2937;line-height:1.6;max-width:520px">
<p>Hi ${esc(name)},</p>
<p>Your <b>${esc(brand)}</b> account is ready.${plan ? `<br>${esc(plan)}` : ''}</p>
<table style="border-collapse:collapse;margin:12px 0">
<tr><td style="padding:4px 12px 4px 0;color:#6b7280">Email</td><td><b>${esc(to)}</b></td></tr>
<tr><td style="padding:4px 12px 4px 0;color:#6b7280">Password</td><td><b>${esc(password)}</b></td></tr>
</table>
<p><a href="${esc(link)}" style="display:inline-block;background:#6d28d9;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none">Sign in</a></p>
<p style="color:#6b7280;font-size:13px">Please change your password after your first sign-in (Settings → Password).</p>
<p>— ${esc(brand)}</p>
</div>`;
    await this.send({ to, subject: `Your ${brand} account is ready`, text: lines.join('\n'), html });
  }

  /** The display name of MAIL_FROM ("Sanchay Technologies <no-reply@…>" → "Sanchay Technologies"). */
  private brandName(): string {
    const m = /^\s*"?([^"<]+?)"?\s*</.exec(this.config.MAIL_FROM);
    return m?.[1]?.trim() || 'Trading Platform';
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class NotificationsModule {}

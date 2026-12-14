import { Global, Inject, Injectable, Logger, Module } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import { API_CONFIG, ApiConfig } from '../config/config.module';
import { Brand, BrandKey, brandInfo, DEFAULT_BRAND } from '../common/brand';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  cc?: string;
  bcc?: string;
}

/**
 * Outbound email. Uses SMTP when SMTP_HOST is configured.
 * Without SMTP: in APP_ENV=development the message is written to the API log so the
 * verification flow can be exercised locally; elsewhere the send is skipped with a warning.
 *
 * Several brands: each brand sends only from its own mailbox. Silverline mail goes out through the Silverline
 * mailbox; until its password is set that mail is skipped (logged), never sent from the main (Sanchay) mailbox.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly transporter: Transporter | null;
  private readonly brandTransporters = new Map<BrandKey, Transporter>();

  constructor(@Inject(API_CONFIG) private readonly config: ApiConfig) {
    const smtp = (user: string | undefined, pass: string | undefined) =>
      nodemailer.createTransport({
        host: config.SMTP_HOST,
        port: config.SMTP_PORT,
        secure: config.SMTP_PORT === 465,
        auth: user ? { user, pass } : undefined,
      });
    this.transporter = config.SMTP_HOST ? smtp(config.SMTP_USER, config.SMTP_PASSWORD) : null;
    if (config.SMTP_HOST && config.SILVERLINE_SMTP_PASSWORD) {
      this.brandTransporters.set('silverline', smtp(config.SILVERLINE_SMTP_USER, config.SILVERLINE_SMTP_PASSWORD));
    }
  }

  brand(key: string | null | undefined): Brand {
    return brandInfo(key, this.config);
  }

  /** The brand's own inbox, which gets a hidden copy of account mails (the enquiry inbox, else the sending mailbox). */
  copyAddress(brand: Brand): string | undefined {
    const main = /<([^>]+)>/.exec(this.config.MAIL_FROM)?.[1] ?? this.config.SMTP_USER;
    // The trader brand has no inbox yet: its account mails are never copied to another brand's address.
    if (brand.key === 'trader') return undefined;
    const addr = brand.key === 'silverline'
      ? this.config.SILVERLINE_ENQUIRY_NOTIFY_EMAIL || brand.mailbox
      : this.config.ENQUIRY_NOTIFY_EMAIL || main;
    return addr || undefined;
  }

  /** Sends as the given brand (default: the main brand). */
  async send(message: MailMessage, brandKey?: string | null): Promise<void> {
    const brand = this.brand(brandKey);
    const own = this.brandTransporters.get(brand.key);
    if (own && brand.mailbox) {
      await own.sendMail({ from: `${brand.name} <${brand.mailbox}>`, ...message });
      return;
    }
    // A brand with its own mailbox never borrows the main one: Silverline clients must not see Sanchay's address.
    if (brand.key !== DEFAULT_BRAND && this.transporter) {
      this.logger.warn(`${brand.name} mailbox password not set; email "${message.subject}" to ${message.to} was not sent.`);
      return;
    }
    if (this.transporter) {
      await this.transporter.sendMail({ from: this.config.MAIL_FROM, ...message });
      return;
    }
    if (this.config.APP_ENV === 'development') {
      this.logger.log(`[dev mail] brand=${brand.key} to=${message.to}${message.bcc ? ` bcc=${message.bcc}` : ''} subject="${message.subject}"\n${message.text}`);
      return;
    }
    this.logger.warn(`SMTP not configured; email "${message.subject}" was not sent.`);
  }

  /** Sent on self sign-up: welcome + the link that confirms the email address. */
  async sendEmailVerification(to: string, name: string, token: string, brandKey?: string | null): Promise<void> {
    const brand = this.brand(brandKey);
    const link = `${brand.appOrigin}/verify-email?token=${encodeURIComponent(token)}`;
    const text = [
      `Hi ${name},`,
      '',
      `Welcome to ${brand.name}. Your account has been created.`,
      '',
      'Confirm your email address by opening this link (valid for 24 hours):',
      link,
      '',
      `Sign in any time at ${brand.appOrigin}/login`,
      '',
      'If you did not create an account, ignore this email.',
      '',
      `— ${brand.name}`,
    ].join('\n');
    const html = layout(
      brand,
      `<p>Hi ${esc(name)},</p>
<p>Welcome to <b>${esc(brand.name)}</b>. Your account has been created.</p>
<p>Please confirm your email address (the link is valid for 24 hours):</p>
${button(link, 'Confirm my email')}
<p style="color:#6b7280;font-size:13px">Sign in any time at <a href="${esc(brand.appOrigin)}/login">${esc(brand.appOrigin.replace(/^https?:\/\//, ''))}/login</a>.<br>If you did not create an account, ignore this email.</p>`,
    );
    await this.send({ to, subject: `Welcome to ${brand.name}: confirm your email`, text, html }, brand.key);
  }

  /** Sent when an admin / sub-admin creates an account: where to sign in and with what. */
  async sendWelcome(
    to: string,
    name: string,
    password: string,
    opts: { staff: boolean; licenceDays?: number | null; demo?: boolean; brand?: string | null },
  ): Promise<void> {
    const brand = this.brand(opts.brand);
    const link = `${brand.appOrigin}${opts.staff ? '/master-login' : '/login'}`;
    const plan = opts.demo
      ? 'Your account is on a demo licence: paper trading only.'
      : opts.licenceDays
        ? `Your licence is active for ${opts.licenceDays} day${opts.licenceDays === 1 ? '' : 's'}.`
        : '';
    const lines = [
      `Hi ${name},`,
      '',
      `Your ${brand.name} account is ready.`,
      ...(plan ? [plan] : []),
      '',
      `Sign in: ${link}`,
      `Email: ${to}`,
      `Password: ${password}`,
      '',
      'Please change your password after your first sign-in (Settings → Password).',
      '',
      `— ${brand.name}`,
    ];
    const html = layout(
      brand,
      `<p>Hi ${esc(name)},</p>
<p>Your <b>${esc(brand.name)}</b> account is ready.${plan ? `<br>${esc(plan)}` : ''}</p>
<table style="border-collapse:collapse;margin:12px 0">
<tr><td style="padding:4px 12px 4px 0;color:#6b7280">Email</td><td><b>${esc(to)}</b></td></tr>
<tr><td style="padding:4px 12px 4px 0;color:#6b7280">Password</td><td><b>${esc(password)}</b></td></tr>
</table>
${button(link, 'Sign in')}
<p style="color:#6b7280;font-size:13px">Please change your password after your first sign-in (Settings → Password).</p>`,
    );
    const bcc = this.copyAddress(brand);
    await this.send(
      { to, subject: `Your ${brand.name} account is ready`, text: lines.join('\n'), html, ...(bcc && bcc !== to ? { bcc } : {}) },
      brand.key,
    );
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const ACCENT: Record<BrandKey, string> = { sanchay: '#6d28d9', silverline: '#0e9f6e', trader: '#1d4ed8' };

function button(href: string, label: string): string {
  return `<p><a href="${esc(href)}" style="display:inline-block;background:{{accent}};color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none">${esc(label)}</a></p>`;
}

function layout(brand: Brand, body: string): string {
  return `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1f2937;line-height:1.6;max-width:520px">
${body}
<p>— ${esc(brand.name)}</p>
</div>`.replaceAll('{{accent}}', ACCENT[brand.key]);
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class NotificationsModule {}

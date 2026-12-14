import type { Request } from 'express';
import type { ApiConfig } from '../config/config.module';

/**
 * One platform, several brands. Each brand has its own website, its own app address (all served by this same
 * app) and its own mailbox. A user belongs to the brand whose domain they signed up / were created on, so their
 * emails and redirects use that brand's name, address and mailbox.
 */
export type BrandKey = 'sanchay' | 'silverline' | 'trader';

export interface Brand {
  key: BrandKey;
  name: string;
  /** The trading app address for this brand, e.g. https://trade.silverlinesolution.in */
  appOrigin: string;
  /** Public website, e.g. silverlinesolution.in */
  site: string;
  /** Mailbox that sends this brand's mail (null = the main SMTP_USER / MAIL_FROM). */
  mailbox: string | null;
}

/** Domains that belong to the second brand (the app subdomain and the website). */
const SILVERLINE_DOMAIN = 'silverlinesolution.in';
/** The third brand's own domain (the app itself is served here, no subdomain). */
const TRADER_DOMAIN = 'traderichtechnologies.com';

export const DEFAULT_BRAND: BrandKey = 'sanchay';

export function isBrandKey(v: unknown): v is BrandKey {
  return v === 'sanchay' || v === 'silverline' || v === 'trader';
}

/** "Sanchay Technologies <info@…>" → "Sanchay Technologies" */
function mailFromName(mailFrom: string): string {
  const m = /^\s*"?([^"<]+?)"?\s*</.exec(mailFrom);
  return m?.[1]?.trim() || 'Trading Platform';
}

export function brandInfo(key: string | null | undefined, config: ApiConfig): Brand {
  if (key === 'silverline') {
    return {
      key: 'silverline',
      name: 'Silverline Solution',
      appOrigin: `https://trade.${SILVERLINE_DOMAIN}`,
      site: SILVERLINE_DOMAIN,
      mailbox: config.SILVERLINE_SMTP_USER,
    };
  }
  if (key === 'trader') {
    // No mailbox yet: its mail is skipped (never sent from another brand's address) until one is set up.
    return { key: 'trader', name: 'Trader Technologies', appOrigin: `https://${TRADER_DOMAIN}`, site: TRADER_DOMAIN, mailbox: null };
  }
  return {
    key: 'sanchay',
    name: mailFromName(config.MAIL_FROM),
    appOrigin: config.WEB_ORIGIN.replace(/\/$/, ''),
    site: 'sanchaytechnologies.com',
    mailbox: null,
  };
}

function hostOf(v: string | undefined): string {
  if (!v) return '';
  try {
    return (v.includes('://') ? new URL(v).hostname : v.split(',')[0]!.split(':')[0]!).trim().toLowerCase();
  } catch {
    return '';
  }
}

/**
 * The brand of the domain a request came from. The browser's Origin is checked first (it survives the Next.js
 * proxy), then the forwarded / direct host. Anything that is not a Silverline domain is the default brand.
 */
export function brandOf(req: Request): BrandKey {
  const hosts = [req.header('origin'), req.header('x-forwarded-host'), req.header('host')].map(hostOf);
  const inDomain = (d: string) => hosts.some((h) => h === d || h.endsWith(`.${d}`));
  if (inDomain(SILVERLINE_DOMAIN)) return 'silverline';
  if (inDomain(TRADER_DOMAIN)) return 'trader';
  return DEFAULT_BRAND;
}

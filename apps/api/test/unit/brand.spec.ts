import type { Request } from 'express';
import { brandInfo, brandOf } from '../../src/common/brand';
import type { ApiConfig } from '../../src/config/config.module';

const req = (h: Record<string, string>) => ({ header: (k: string) => h[k.toLowerCase()] }) as unknown as Request;
const config = {
  MAIL_FROM: 'Sanchay Technologies <info@sanchaytechnologies.com>',
  WEB_ORIGIN: 'https://trade.sanchaytechnologies.com/',
  SILVERLINE_SMTP_USER: 'info@silverlinesolution.in',
} as ApiConfig;

describe('brandOf', () => {
  it('picks Silverline from the app or website origin', () => {
    expect(brandOf(req({ origin: 'https://trade.silverlinesolution.in' }))).toBe('silverline');
    expect(brandOf(req({ origin: 'https://silverlinesolution.in' }))).toBe('silverline');
    expect(brandOf(req({ 'x-forwarded-host': 'trade.silverlinesolution.in', host: '127.0.0.1:4000' }))).toBe('silverline');
  });
  it('picks the trader brand from its own domain only', () => {
    expect(brandOf(req({ origin: 'https://traderichtechnologies.com' }))).toBe('trader');
    expect(brandOf(req({ origin: 'https://www.traderichtechnologies.com' }))).toBe('trader');
    expect(brandOf(req({ 'x-forwarded-host': 'traderichtechnologies.com', host: '127.0.0.1:4000' }))).toBe('trader');
    expect(brandOf(req({ origin: 'https://faketraderichtechnologies.com' }))).toBe('sanchay');
  });
  it('defaults to Sanchay for everything else', () => {
    expect(brandOf(req({ origin: 'https://trade.sanchaytechnologies.com' }))).toBe('sanchay');
    expect(brandOf(req({ host: '127.0.0.1:4000' }))).toBe('sanchay');
    expect(brandOf(req({ origin: 'https://evilsilverlinesolution.in' }))).toBe('sanchay');
  });
});

describe('brandInfo', () => {
  it('gives each brand its own name, app address and mailbox', () => {
    expect(brandInfo('silverline', config)).toMatchObject({ name: 'Silverline Solution', appOrigin: 'https://trade.silverlinesolution.in', mailbox: 'info@silverlinesolution.in' });
    expect(brandInfo('sanchay', config)).toMatchObject({ name: 'Sanchay Technologies', appOrigin: 'https://trade.sanchaytechnologies.com', mailbox: null });
    expect(brandInfo(null, config).key).toBe('sanchay');
    expect(brandInfo('trader', config)).toMatchObject({ name: 'Trader Technologies', appOrigin: 'https://traderichtechnologies.com', mailbox: null });
  });
});

import { BrokerApiConfigService } from '../../src/brokers/broker-api-config.service';
import type { ApiConfig } from '../../src/config/config.module';

/** The callback URL each brand's client is shown must be that brand's own, and the original brands must not change. */
const config = {
  NODE_ENV: 'test',
  API_PUBLIC_URL: 'https://trade.sanchaytechnologies.com/api',
  WEB_ORIGIN: 'https://trade.sanchaytechnologies.com',
  MAIL_FROM: 'Sanchay Technologies <info@sanchaytechnologies.com>',
  ZERODHA_REDIRECT_URL: undefined,
  ANGEL_REDIRECT_URL: undefined,
  SILVERLINE_SMTP_USER: 'info@silverlinesolution.in',
} as unknown as ApiConfig;

function serviceFor(brand: string) {
  const prisma = {
    user: { findUnique: async () => ({ brand }) },
    brokerApiConfig: { findUnique: async () => null },
  };
  return new BrokerApiConfigService(prisma as never, config, {} as never);
}

describe('broker callback URL shown per brand', () => {
  it('keeps the existing platform address for sanchay (unchanged for existing clients)', async () => {
    const svc = serviceFor('sanchay');
    expect((await svc.get('u1', 'ANGEL_ONE')).redirectUrl).toBe('https://trade.sanchaytechnologies.com/api/brokers/angel-one/callback');
    expect((await svc.get('u1', 'ZERODHA')).redirectUrl).toBe('https://trade.sanchaytechnologies.com/api/brokers/zerodha/callback');
    expect((await svc.get('u1', 'UPSTOX')).redirectUrl).toBe('https://trade.sanchaytechnologies.com/api/brokers/upstox/callback');
  });

  it('keeps the platform address for silverline users too', async () => {
    const svc = serviceFor('silverline');
    expect((await svc.get('u1', 'ANGEL_ONE')).redirectUrl).toBe('https://trade.sanchaytechnologies.com/api/brokers/angel-one/callback');
  });

  it('gives the trader brand its own domain for every broker', async () => {
    const svc = serviceFor('trader');
    expect((await svc.get('u1', 'ANGEL_ONE')).redirectUrl).toBe('https://traderichtechnologies.com/api/brokers/angel-one/callback');
    expect((await svc.get('u1', 'ZERODHA')).redirectUrl).toBe('https://traderichtechnologies.com/api/brokers/zerodha/callback');
    expect((await svc.get('u1', 'UPSTOX')).redirectUrl).toBe('https://traderichtechnologies.com/api/brokers/upstox/callback');
    expect((await svc.get('u1', 'FYERS')).redirectUrl).toBe('https://traderichtechnologies.com/api/brokers/fyers/callback');
  });
});

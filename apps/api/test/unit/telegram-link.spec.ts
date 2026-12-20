import { linkCode, parseLinkCode, webhookSecret } from '../../src/telegram/telegram-link';

describe('telegram link codes', () => {
  const secret = 'x'.repeat(40);

  it('round-trips the user id', () => {
    const code = linkCode('cku1abc2def3ghi4jkl5mno6', secret);
    expect(parseLinkCode(code, secret)).toBe('cku1abc2def3ghi4jkl5mno6');
  });

  it('fits Telegram start parameters (letters, digits, _ and -, up to 64)', () => {
    const code = linkCode('cku1abc2def3ghi4jkl5mno6', secret);
    expect(code).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
  });

  it('rejects a changed id or signature', () => {
    const code = linkCode('cku1abc2def3ghi4jkl5mno6', secret);
    expect(parseLinkCode(code.replace('cku1', 'ckuX'), secret)).toBeNull();
    expect(parseLinkCode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0'), secret)).toBeNull();
    expect(parseLinkCode('nounderscore', secret)).toBeNull();
  });

  it('rejects a code made with another secret', () => {
    const code = linkCode('cku1abc2def3ghi4jkl5mno6', secret);
    expect(parseLinkCode(code, 'y'.repeat(40))).toBeNull();
  });

  it('webhook secret is stable and Telegram-safe', () => {
    expect(webhookSecret('123:abc')).toBe(webhookSecret('123:abc'));
    expect(webhookSecret('123:abc')).toMatch(/^[A-Za-z0-9_-]{1,256}$/);
  });
});

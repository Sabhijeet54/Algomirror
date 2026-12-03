import { MailService } from '../../src/notifications/mail.service';

describe('MailService.sendWelcome', () => {
  const make = () => {
    const svc = new MailService({ SMTP_HOST: '', APP_ENV: 'development', WEB_ORIGIN: 'https://trade.example.com', MAIL_FROM: 'Sanchay Technologies <no-reply@example.com>' } as never);
    const sent: { to: string; subject: string; text: string; html?: string }[] = [];
    jest.spyOn(svc, 'send').mockImplementation(async (m) => void sent.push(m));
    return { svc, sent };
  };

  it('sends a client the client sign-in link, login details and licence', async () => {
    const { svc, sent } = make();
    await svc.sendWelcome('a@b.com', 'Ravi <x>', 'Secret#123', { staff: false, licenceDays: 30, demo: false });
    expect(sent[0].subject).toBe('Your Sanchay Technologies account is ready');
    expect(sent[0].text).toContain('https://trade.example.com/login');
    expect(sent[0].text).toContain('Password: Secret#123');
    expect(sent[0].text).toContain('30 days');
    expect(sent[0].html).toContain('Ravi &lt;x&gt;');
  });

  it('sends staff the staff sign-in link and marks demo licences', async () => {
    const { svc, sent } = make();
    await svc.sendWelcome('m@b.com', 'M', 'pw', { staff: true, demo: true });
    expect(sent[0].text).toContain('/master-login');
    expect(sent[0].text).toContain('demo licence');
  });
});

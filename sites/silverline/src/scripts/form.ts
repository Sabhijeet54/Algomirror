/**
 * Enquiry forms (hero quick form and the contact page). Same format as the Sanchay site: a text/plain JSON post to
 * the platform's /api/enquiries, always as a CLIENT enquiry. The API tags it as Silverline from the page's origin.
 */
import { plans } from '../data/site';

const MESSAGES: Record<string, string> = {
  name: 'Please enter your name.',
  email: 'Please enter a valid email.',
  phone: 'Please enter a 10 digit mobile number.',
  interest: 'Please choose what you are looking for.',
};

export function initForms() {
  document.querySelectorAll<HTMLFormElement>('form[data-enquiry]').forEach(initForm);
}

function initForm(form: HTMLFormElement) {
  const sent = form.parentElement?.querySelector<HTMLElement>('[data-sent]');
  const status = form.querySelector<HTMLElement>('[data-status]')!;
  const submit = form.querySelector<HTMLButtonElement>('[data-submit]')!;

  // Prefill from the URL: /contact/?plan=QUARTERLY or ?interest=DEMO
  const q = new URLSearchParams(location.search);
  const interest = (q.get('interest') ?? '').toUpperCase();
  const sel = form.querySelector<HTMLSelectElement>('select[name="interest"]');
  if (sel && interest && Array.from(sel.options).some((o) => o.value === interest)) sel.value = interest;
  const plan = plans.find((p) => p.id === (q.get('plan') ?? '').toUpperCase());
  const msg = form.querySelector<HTMLTextAreaElement>('textarea[name="message"]');
  if (plan && msg && !msg.value) {
    msg.value = `I would like the ${plan.name} plan (₹${plan.price} + GST ${plan.per}).`;
    if (sel) sel.value = 'TRADING_PLAN';
  }

  form.addEventListener('input', (e) => (e.target as HTMLElement).closest('.is-bad')?.classList.remove('is-bad'));
  form.addEventListener('change', (e) => (e.target as HTMLElement).closest('.is-bad')?.classList.remove('is-bad'));

  function bad(name: string) {
    const field = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
    (field?.closest<HTMLElement>('.fld') ?? field)?.classList.add('is-bad');
    field?.focus();
    status.textContent = MESSAGES[name] ?? 'Please check the form.';
    status.dataset.tone = 'bad';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const val = (k: string) => String(fd.get(k) ?? '').trim();
    form.querySelectorAll('.is-bad').forEach((el) => el.classList.remove('is-bad'));

    if (val('name').length < 2) return bad('name');
    if (!/^\+?\d{10,15}$/.test(val('phone').replace(/[\s()-]/g, ''))) return bad('phone');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('email'))) return bad('email');
    if (!val('interest')) return bad('interest');

    const body = {
      kind: 'CLIENT',
      name: val('name'),
      email: val('email'),
      phone: val('phone'),
      city: val('city'),
      company: '',
      interest: val('interest'),
      partnerType: '',
      clients: '',
      modules: [],
      message: val('message'),
      website: val('website'),
      page: location.pathname + location.search,
    };

    submit.disabled = true;
    status.dataset.tone = '';
    status.textContent = 'Sending…';
    try {
      // text/plain keeps this a simple cross-site request (no preflight); the API reads the JSON text.
      const res = await fetch(form.dataset.api!, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        const m = Array.isArray(err?.message) ? err.message[0] : err?.message;
        throw new Error(res.status === 429 ? 'Too many tries. Please wait a few minutes and send again.' : m || 'Could not send. Please try again.');
      }
      status.textContent = '';
      if (sent) {
        form.hidden = true;
        sent.hidden = false;
        sent.focus();
      }
    } catch (err) {
      status.dataset.tone = 'bad';
      status.textContent = err instanceof TypeError ? 'Network problem. Check your connection and try again.' : (err as Error).message;
    } finally {
      submit.disabled = false;
    }
  });
}

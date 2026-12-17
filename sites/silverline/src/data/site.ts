/** All site content in one place. Change the app address, plans or contact details here only. */

/** The trading app (runs on the Oracle VM, not on Hostinger). */
export const APP = 'https://trade.silverlinesolution.in';

/**
 * Details still to be filled in by the client. Anything marked TODO shows on the site as written here;
 * see TODO-DETAILS.md for the full list.
 */
export const company = {
  /** TODO: registered legal name, e.g. "Silverline Solution Private Limited" */
  legalName: 'Silverline Solution',
  /** Office address (add street / PIN when available) */
  address: 'Guna, Madhya Pradesh, India',
  /** TODO: GSTIN */
  gst: 'GSTIN to be added',
  email: 'info@silverlinesolution.in',
  /** Phone and WhatsApp number (display form, dial link and WhatsApp link). */
  phone: '+91 88201 49911',
  phoneTel: 'tel:+918820149911',
  whatsapp: 'https://wa.me/918820149911',
  hours: 'Monday to Friday, 9 am to 6 pm',
  /** Email is answered round the clock. */
  emailHours: 'Email support 24/7',
};

export const site = {
  name: 'Silverline Solution',
  short: 'Silverline',
  url: 'https://silverlinesolution.in',
  email: company.email,
  description:
    'Silverline Solution runs fully automated trading on your own broker account: index trading, research indicators, risk controls and real people to help you, on simple monthly, quarterly and half-yearly plans.',
  app: APP,
  login: `${APP}/login`,
  signup: `${APP}/register`,
  enquiryApi: `${APP}/api/enquiries`,
  nav: [
    { href: '/#platform', label: 'Platform' },
    { href: '/#how', label: 'How it works' },
    { href: '/pricing/#plans', label: 'Pricing' },
    { href: '/#faq', label: 'FAQ' },
    { href: '/contact/', label: 'Contact' },
  ],
  legal: [
    { href: '/privacy-policy/', label: 'Privacy policy' },
    { href: '/terms/', label: 'Terms and conditions' },
    { href: '/refund-policy/', label: 'Refund policy' },
    { href: '/disclaimer/', label: 'Risk disclaimer' },
  ],
};

/** Brokers the platform connects to today. */
export const brokers = ['Zerodha', 'Angel One', 'Upstox', 'Dhan', 'Fyers', 'Kotak Neo', '5paisa', 'Alice Blue', 'Groww', 'Motilal Oswal'];

/** Pricing set by the owner (Dec 2026). All prices are plus GST. Monthly has no maintenance charge. */
export const plans = [
  {
    id: 'MONTHLY',
    name: 'Monthly',
    price: '11,200',
    per: 'per month',
    popular: false,
    features: [
      'Completely automated',
      'Trade indices',
      '1 research indicator',
      'WhatsApp and call support',
      'Remote support',
      'No maintenance charge',
    ],
  },
  {
    id: 'QUARTERLY',
    name: 'Quarterly',
    price: '27,200',
    per: 'per quarter',
    popular: true,
    features: [
      'Completely automated',
      'Trade indices',
      '3 research indicators',
      'WhatsApp and call support',
      'Remote support',
      '₹1,500 maintenance charge per month',
    ],
  },
  {
    id: 'HALF_YEARLY',
    name: 'Half yearly',
    price: '39,999',
    per: 'per 6 months',
    popular: false,
    features: [
      'Completely automated',
      'Trade indices',
      '5 to 6 research indicators',
      'WhatsApp and call support',
      'Dedicated relationship manager',
      'Remote support',
      '₹1,500 maintenance charge per month',
    ],
  },
];

export const features = [
  {
    icon: 'bolt',
    title: 'Hands-free execution',
    text: 'Entries, stop losses, targets and exits are placed for you, the moment the rules say so. No screen watching.',
  },
  {
    icon: 'index',
    title: 'Built for index trading',
    text: 'Made for NIFTY, BANKNIFTY and other index contracts, where speed and discipline matter most.',
  },
  {
    icon: 'pulse',
    title: 'Research indicators',
    text: 'Your plan comes with research indicators that decide when a trade is taken, so every trade follows a tested rule.',
  },
  {
    icon: 'shield',
    title: 'Risk controls first',
    text: 'Stop loss on every trade, daily loss limits, automatic square off and one switch that stops everything.',
  },
  {
    icon: 'wallet',
    title: 'Your money stays with you',
    text: 'Orders go to your own broker account. Funds never leave your demat, and you can pause any time.',
  },
  {
    icon: 'headset',
    title: 'People who pick up',
    text: 'WhatsApp, call and remote support from setup to the first trade and after. Half-yearly plans get a relationship manager.',
  },
];

/** Manual vs automated, row by row. */
export const comparison = [
  { topic: 'Placing trades', manual: 'Typed in by hand, one order at a time', auto: 'Placed by the system the instant a rule triggers' },
  { topic: 'Speed', manual: 'Seconds lost to clicks and second thoughts', auto: 'Orders go out within moments of the signal' },
  { topic: 'Emotions', manual: 'Fear and greed move entries and exits', auto: 'Every trade follows the same written rule' },
  { topic: 'Stop loss', manual: 'Often moved, sometimes skipped', auto: 'Set with every entry and never forgotten' },
  { topic: 'Screen time', manual: 'Glued to charts through market hours', auto: 'Check in when you want; the system keeps going' },
  { topic: 'Consistency', manual: 'Changes with mood, news and tiredness', auto: 'Same process on day one and day hundred' },
];

export const pains = [
  'Trades placed late or in a hurry',
  'Exits decided by fear or hope',
  'Stop losses moved or skipped',
  'Hours stuck in front of the screen',
  'No time to test an idea properly',
  'Results that change with your mood',
];

export const gains = [
  'Rule-based entries and exits',
  'Stop loss and target set every time',
  'Orders placed in moments',
  'Daily loss limits that hold',
  'Free hours during market time',
  'A process you can review and repeat',
];

export const steps = [
  { title: 'Pick a plan', text: 'Choose monthly, quarterly or half yearly and create your account.' },
  { title: 'Connect your broker', text: 'Link your own broker account. We help you over WhatsApp, call or remote session.' },
  { title: 'Switch on automation', text: 'Your research indicators and limits are set, and the system starts trading by the rules.' },
  { title: 'Track and control', text: 'See every order and position live. Pause or stop with one tap, any time.' },
];

export const promises = [
  { title: 'Your account, your money', text: 'We never hold funds or securities. Every order goes to the broker account in your name.' },
  { title: 'Stop any time', text: 'Pause automation from your dashboard whenever you want. No lock-in on your trading.' },
  { title: 'Encrypted connections', text: 'Broker credentials are encrypted and only used to place the trades you switched on.' },
];

export const faqs = [
  {
    q: 'Do I need to watch the market while it trades?',
    a: 'No. Once automation is on, entries, stop losses and exits are placed by the system. You can check your dashboard whenever you like and stop it at any time.',
  },
  {
    q: 'Does Silverline hold my money?',
    a: 'No. Your funds stay in your own broker account. The software only places orders in that account under the rules and limits you switched on.',
  },
  {
    q: 'Which brokers can I use?',
    a: `${brokers.slice(0, -1).join(', ')} and ${brokers.at(-1)}. Ask us if yours is not on the list.`,
  },
  {
    q: 'What is a research indicator?',
    a: 'A tested rule set that decides when a trade is entered and exited. The number of indicators you get depends on your plan: 1 on monthly, 3 on quarterly and 5 to 6 on half yearly.',
  },
  {
    q: 'What is the ₹1,500 maintenance charge?',
    a: 'A monthly charge on the quarterly and half yearly plans that covers servers, broker connections and ongoing upkeep of your setup. The monthly plan has no maintenance charge. All prices are plus GST.',
  },
  {
    q: 'Is profit guaranteed?',
    a: 'No. No software or service can promise profit. Automation makes sure trades follow the rules every time, but markets can still move against a trade and losses are part of trading.',
  },
  {
    q: 'How do I get help?',
    a: 'Email us at info@silverlinesolution.in any time, 24/7, or send the contact form. Our team works Monday to Friday, 9 am to 6 pm, and clients get WhatsApp, call and remote support. Half-yearly plans also get a dedicated relationship manager.',
  },
];

/** Values accepted by the platform's enquiry API (client enquiries). */
export const clientInterests = [
  { id: 'TRADING_PLAN', label: 'An automated trading plan' },
  { id: 'STRATEGY_SUBSCRIPTION', label: 'Plans and pricing' },
  { id: 'ALGO_AUTOMATION', label: 'Algo automation' },
  { id: 'DEMO', label: 'A free demo' },
  { id: 'OTHER', label: 'Something else' },
];

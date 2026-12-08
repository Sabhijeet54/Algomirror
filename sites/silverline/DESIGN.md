# Silverline Solution: design notes

- Brief: marketing site for silverlinesolution.in. Sells three automated-trading plans; every button goes to the trading app at
  trade.silverlinesolution.in (login / register). Enquiry forms post to the same platform API as the Sanchay site.
- Reference mood: Indian research / algo-trading sites (dark navy hero with a market chart, green accents, orange risk strip,
  pricing cards with a Popular badge). All copy, logo and graphics are original.
- Palette: navy #0B1726 (hero, dark chapters), emerald #0E9F6E / #34D399 (actions, highlights), silver #E6EAEE (brand line,
  soft surfaces), amber-orange (risk ticker, Popular badge only).
- Type: Plus Jakarta Sans variable, self hosted (`public/fonts/jakarta.woff2`).
- Motion (GSAP + ScrollTrigger, all off with reduced motion): hero headline rises word by word and the last word rotates;
  hero chart draws itself, a point runs along it, order chips pop; scroll reveals; comparison rows slide in from both sides;
  ticks pop; how-it-works line draws with scroll; pricing cards rise and tilt with the pointer (CSS variables, never the
  GSAP transform); magnetic primary buttons; smooth FAQ accordion; marquee risk strip and broker list.
- Static only (Hostinger Premium). Build `npx astro build`, upload `dist/` (includes `.htaccess`).

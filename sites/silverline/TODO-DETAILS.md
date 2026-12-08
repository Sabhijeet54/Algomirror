# Silverline Solution: details still to fill in

All of these live in `src/data/site.ts` (the `company` object) unless noted. After changing them: `npx astro build`, zip `dist/`, upload.

| What | Where it shows | Now |
|---|---|---|
| Phone number (`phone`, `phoneHref`) | Top strip, footer, contact page, privacy, terms | +91 00000 00000 (placeholder) |
| WhatsApp number (`whatsapp`) | Contact page WhatsApp card | 910000000000 (placeholder) |
| Office address (`address`) | Footer, contact page, privacy, terms | Guna, Madhya Pradesh, India (add street and PIN if wanted) |
| Company legal name (`legalName`) | Footer ©, terms, privacy | "Silverline Solution" |
| GSTIN (`gst`) | Footer | placeholder text |
| Office hours (`hours`) | Top strip, footer, contact page | Monday to Friday, 9:00 am to 6:00 pm (please confirm) |
| Email | everywhere | info@silverlinesolution.in (set) |
| Logo | `src/components/Logo.astro`, `public/brand/*.png`, `public/favicon.*`, `public/og.png` | first-version wordmark |

## Server side (trading platform on Oracle)
- DNS (Hostinger → silverlinesolution.in → DNS): A record `trade` → Oracle VM IP (same IP as trade.sanchaytechnologies.com).
- GitHub repo secret `SILVERLINE_SMTP_PASSWORD` = the info@silverlinesolution.in mailbox password. Until it is set, Silverline
  mails go out through the Sanchay mailbox under the Silverline name.
- Already in the deploy config: `trade.silverlinesolution.in` as an extra domain, silverlinesolution.in in SITE_ORIGINS
  (enquiry form CORS), Silverline SMTP user / notify email.

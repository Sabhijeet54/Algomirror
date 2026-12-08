# Silverline Solution: details still to fill in

All of these live in `src/data/site.ts` (the `company` object) unless noted. After changing them: `npx astro build`, zip `dist/`, upload.

| What | Where it shows | Now |
|---|---|---|
| Office address (`address`) | Footer, contact page, privacy, terms | Guna, Madhya Pradesh, India (add street and PIN if wanted) |
| Company legal name (`legalName`) | Footer ©, terms, privacy | "Silverline Solution" |
| GSTIN (`gst`) | Footer | placeholder text |
| Office hours (`hours`, `emailHours`) | Top strip, footer, contact page | Monday to Friday, 9 am to 6 pm; email support 24/7 |

No phone or WhatsApp number is shown on the site (by choice). The forms still ask visitors for their number.
| Email | everywhere | info@silverlinesolution.in (set) |
| Logo | `src/components/Logo.astro`, `public/brand/*.png`, `public/favicon.*`, `public/og.png` | first-version wordmark |

## Server side (trading platform on Oracle)
- DNS (Hostinger → silverlinesolution.in → DNS): A record `trade` → Oracle VM IP (same IP as trade.sanchaytechnologies.com).
- GitHub repo secret `SILVERLINE_SMTP_PASSWORD` = the info@silverlinesolution.in mailbox password. Until it is set, Silverline
  mails go out through the Sanchay mailbox under the Silverline name.
- Already in the deploy config: `trade.silverlinesolution.in` as an extra domain, silverlinesolution.in in SITE_ORIGINS
  (enquiry form CORS), Silverline SMTP user / notify email.

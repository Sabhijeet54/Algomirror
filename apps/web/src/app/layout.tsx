import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { Providers } from '@/components/providers';
import { brandNameFor } from '@/lib/brand-name';
import { archivo } from './fonts';
import './globals.css';

/** The tab title shows the company whose domain the page was opened on. */
async function brandName(): Promise<string> {
  const h = await headers();
  return brandNameFor(h.get('x-forwarded-host') ?? h.get('host'));
}

export async function generateMetadata(): Promise<Metadata> {
  const name = await brandName();
  return {
    title: { default: name, template: `%s · ${name}` },
    description: 'Strategy auto-trading for Indian markets — expert strategies run in your own broker account.',
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const name = await brandName();
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${archivo.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply the saved light / dark theme before the first paint (no flash). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('ctp-theme');if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}try{if(localStorage.getItem('ui-polish')==='1'||/(^|\.)traderichtechnologies\.com$/.test(location.hostname))document.documentElement.dataset.polish='1'}catch(e){}`,
          }}
        />
      </head>
      <body>
        <Providers brandName={name}>{children}</Providers>
      </body>
    </html>
  );
}

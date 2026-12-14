import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { Providers } from '@/components/providers';
import { brandNameFor } from '@/lib/brand-name';
import { archivo } from './fonts';
import './globals.css';

/** The tab title shows the company whose domain the page was opened on. */
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const name = brandNameFor(h.get('x-forwarded-host') ?? h.get('host'));
  return {
    title: { default: name, template: `%s · ${name}` },
    description: 'Strategy auto-trading for Indian markets — expert strategies run in your own broker account.',
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable} ${archivo.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply the saved light / dark theme before the first paint (no flash). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('ctp-theme');if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

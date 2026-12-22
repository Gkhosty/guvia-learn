import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Shell from '@/components/Shell';
import { StoreProvider } from '@/lib/store';
import './globals.css';

export const metadata: Metadata = { title: { default: 'Guvia Learn', template: '%s · Guvia Learn' }, description: 'Apprendre le français, progresser à son rythme. Niveaux A2, B1 et B2.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, interactiveWidget: 'resizes-content', viewportFit: 'cover' };

const themeScript = `try{var t=JSON.parse(localStorage.getItem('fr-b2-settings')||'{}').theme;if(t==='sombre'||(t!=='clair'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><StoreProvider><Shell>{children}</Shell></StoreProvider></body>
    </html>
  );
}

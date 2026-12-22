import type { ReactNode } from 'react';

export const metadata = { title: { default: 'Bibliothèque', template: '%s · Guvia Learn' } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}

import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './style.css';
export const metadata: Metadata = {
  title: 'GoWay | Nairobi pilot', description: 'A fixture-only preview of GoWay trips and fleet operations.',
  robots: { index: false, follow: false },
};
export default function Layout({children}: {children: ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}

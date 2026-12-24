import type { Metadata, Viewport } from 'next';
import Pilot from './Pilot';

export const metadata: Metadata = {
  manifest: '/goway-pilot.webmanifest',
  icons: {
    icon: [{ url: '/pilot-icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/pilot-icons/apple-touch-180.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: { capable: true, title: 'GoWay Pilot', statusBarStyle: 'black' },
};
export const viewport: Viewport = { themeColor: '#081325' };

export default function Home() {
  return <Pilot />;
}

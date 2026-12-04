import type { Metadata, Viewport } from 'next';
import { URL_PUBLICA } from '@/lib/config';

export const metadata: Metadata = {
  metadataBase: new URL(URL_PUBLICA),
  title: 'Infinito Desarrollos',
  description: 'Compras, ventas y mano de obra de Infinito Desarrollos.',
  robots: { index: false, follow: false },
  icons: { icon: '/infinito/icono.svg', apple: '/infinito/icono-180.png' },
};
export const viewport: Viewport = { themeColor: '#1F2B36' };

export default function LayoutInfinito({ children }: { children: React.ReactNode }) {
  return <div className="inf">{children}</div>;
}

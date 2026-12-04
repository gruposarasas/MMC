import type { Metadata, Viewport } from 'next';
import { URL_PUBLICA } from '@/lib/config';
import './infinito.css';

export const metadata: Metadata = {
  metadataBase: new URL(URL_PUBLICA),
  title: 'Infinito Desarrollos',
  description: 'Compras, ventas y mano de obra de Infinito Desarrollos.',
  robots: { index: false, follow: false },
  icons: { icon: '/infinito/icono.svg', apple: '/infinito/icono-180.png' },
};
export const viewport: Viewport = { themeColor: '#1B1A17' };

export default function LayoutInfinito({ children }: { children: React.ReactNode }) {
  return (
    <div className="inf">
      {/* Manrope: el texto. Oswald: la palabra INFINITO. Cinzel: el nombre de los barrios, como “ALTO OZAMIS” en las publicaciones. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Cinzel:wght@600&family=Oswald:wght@500&display=swap" precedence="default" />
      {children}
    </div>
  );
}

import Link from 'next/link';
import { usuarioActual, avisos } from '@/lib/infinito-servidor';
import { Salir } from '@/components/infinito/Comun';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Inicio');

/** Inicio: botones grandes y los avisos del día. */
export default async function Inicio() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const a = await avisos();
  const lista = [
    a.vencidas && { href: '/infinito/ventas/cuotas', t: `${a.vencidas} ${a.vencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'} sin cobrar`, c: 'mal' },
    a.vencenPronto && { href: '/infinito/ventas/cuotas', t: `${a.vencenPronto} ${a.vencenPronto === 1 ? 'cuota vence' : 'cuotas vencen'} esta semana`, c: '' },
    a.chequesSemana && { href: '/infinito/ventas/cheques', t: `${a.chequesSemana} ${a.chequesSemana === 1 ? 'cheque para depositar' : 'cheques para depositar'} esta semana`, c: '' },
    a.aPagar && { href: '/infinito/compras?ver=apagar', t: `${a.aPagar} ${a.aPagar === 1 ? 'factura a pagar' : 'facturas a pagar'}`, c: '' },
    a.remitos && { href: '/infinito/compras?ver=remitos', t: `${a.remitos} ${a.remitos === 1 ? 'remito' : 'remitos'} sin factura`, c: '' },
  ].filter(Boolean) as { href: string; t: string; c: string }[];
  return (
    <main className="inf-inicio">
      <header className="inf-hola">
        <div className="inf-marca chica"><span className="inf-infinito" aria-hidden="true">∞</span><b>Infinito</b></div>
        <Salir />
      </header>
      <h1>Hola, {u.nombre}</h1>
      <nav className="inf-menu" aria-label="Secciones">
        <Link href="/infinito/compras" className="inf-boton"><span aria-hidden="true">🧾</span>Compras</Link>
        <Link href="/infinito/ventas" className="inf-boton"><span aria-hidden="true">🏡</span>Ventas</Link>
        <Link href="/infinito/mano-de-obra" className="inf-boton"><span aria-hidden="true">👷</span>Mano de obra</Link>
        {u.rol === 'dueno' && <Link href="/infinito/resumen" className="inf-boton"><span aria-hidden="true">📊</span>Resumen</Link>}
      </nav>
      {lista.length > 0 && (
        <section className="inf-avisos" aria-label="Avisos">
          <h2>Para mirar</h2>
          {lista.map((x) => <Link key={x.t} href={x.href} className={`inf-aviso ${x.c}`}>{x.t}<span aria-hidden="true">›</span></Link>)}
        </section>
      )}
      {u.rol === 'dueno' && <p className="inf-pie"><Link href="/infinito/ajustes" className="inf-link">⚙️ Ajustes: usuarios, claves y precios</Link></p>}
    </main>
  );
}

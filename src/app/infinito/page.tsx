import Link from 'next/link';
import { usuarioActual, avisos, obras } from '@/lib/infinito-servidor';
import { ZONA } from '@/lib/infinito';
import { Salir } from '@/components/infinito/Comun';
import { Marca } from '@/components/infinito/Logo';
import { Icono, type IconoNombre } from '@/components/infinito/Iconos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Inicio');

/** Inicio: portada con la marca, las cuatro secciones y los avisos del día. */
export default async function Inicio() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const [a, os] = await Promise.all([avisos(), obras()]);
  const hoy = new Date().toLocaleDateString('es-AR', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' });
  const menu: { href: string; t: string; d: string; i: IconoNombre }[] = [
    { href: '/infinito/compras', t: 'Compras', d: 'Facturas, remitos y pagos', i: 'compras' },
    { href: '/infinito/ventas', t: 'Ventas', d: 'Lotes, dúplex y cobros', i: 'ventas' },
    { href: '/infinito/mano-de-obra', t: 'Mano de obra', d: 'Personal y pagos', i: 'mano_obra' },
    ...(u.rol === 'dueno' ? [{ href: '/infinito/resumen', t: 'Resumen', d: 'Cómo viene cada obra', i: 'resumen' as const }] : []),
  ];
  const lista = [
    a.vencidas && { href: '/infinito/ventas/cuotas', t: `${a.vencidas} ${a.vencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'} sin cobrar`, c: 'mal' },
    a.vencenPronto && { href: '/infinito/ventas/cuotas', t: `${a.vencenPronto} ${a.vencenPronto === 1 ? 'cuota vence' : 'cuotas vencen'} esta semana`, c: 'am' },
    a.chequesSemana && { href: '/infinito/ventas/cheques', t: `${a.chequesSemana} ${a.chequesSemana === 1 ? 'cheque para depositar' : 'cheques para depositar'} esta semana`, c: 'am' },
    a.aPagar && { href: '/infinito/compras?ver=apagar', t: `${a.aPagar} ${a.aPagar === 1 ? 'factura a pagar' : 'facturas a pagar'}`, c: 'am' },
    a.remitos && { href: '/infinito/compras?ver=remitos', t: `${a.remitos} ${a.remitos === 1 ? 'remito' : 'remitos'} sin factura`, c: '' },
  ].filter(Boolean) as { href: string; t: string; c: string }[];
  return (
    <main className="inf-inicio">
      <header className="inf-portada">
        <div className="inf-portada-top"><Marca tono="claro" chica /><Salir /></div>
        <p className="inf-portada-f">{hoy[0].toUpperCase() + hoy.slice(1)}{os.length === 1 ? ` · ${os[0].nombre}` : ''}</p>
        <h1>Hola, {u.nombre}</h1>
      </header>
      <nav className="inf-menu" aria-label="Secciones">
        {menu.map((m) => (
          <Link key={m.href} href={m.href} className="inf-menu-i">
            <span className="inf-menu-ico"><Icono n={m.i} /></span>
            <b>{m.t}</b>
            <small>{m.d}</small>
          </Link>
        ))}
      </nav>
      <section className="inf-avisos" aria-label="Avisos">
        <h2 className="inf-titulo-chico">Para mirar hoy</h2>
        {lista.length ? lista.map((x) => (
          <Link key={x.t} href={x.href} className={`inf-aviso ${x.c}`}><i aria-hidden="true" />{x.t}<Icono n="derecha" /></Link>
        )) : <p className="inf-aviso ok"><i aria-hidden="true" />Todo al día: no hay nada pendiente.</p>}
      </section>
      {u.rol === 'dueno' && <Link href="/infinito/ajustes" className="inf-pie-link"><Icono n="ajustes" />Ajustes: usuarios, claves y precios</Link>}
    </main>
  );
}

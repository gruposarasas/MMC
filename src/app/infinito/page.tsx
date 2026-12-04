import Link from 'next/link';
import { usuarioActual, avisos, obras, gastos, type Usuario } from '@/lib/infinito-servidor';
import { ZONA } from '@/lib/infinito';
import { Salir } from '@/components/infinito/Comun';
import { Marca } from '@/components/infinito/Logo';
import { Icono, type IconoNombre } from '@/components/infinito/Iconos';
import { TarjetaGasto } from '@/components/infinito/ListaGastos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Inicio');

const fechaDeHoy = () => {
  const h = new Date().toLocaleDateString('es-AR', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' });
  return h[0].toUpperCase() + h.slice(1);
};

/** Inicio del usuario de carga (Diego): solo cargar facturas y remitos, y ver si ya se pagaron. */
async function InicioCarga({ u }: { u: Usuario }) {
  const [gs, os] = await Promise.all([gastos({ cargadoPor: u.id, limite: 8 }), obras()]);
  return (
    <main className="inf-inicio">
      <header className="inf-portada">
        <div className="inf-portada-top"><Marca tono="claro" chica /><Salir /></div>
        <p className="inf-portada-f">{fechaDeHoy()}{os.length === 1 ? ` · ${os[0].nombre}` : ''}</p>
        <h1>Hola, {u.nombre}</h1>
      </header>
      <nav className="inf-carga" aria-label="Cargar">
        <Link href="/infinito/gastos/cargar?tipo=factura" className="inf-carga-i"><span className="inf-menu-ico"><Icono n="factura" /></span><b>Cargar factura</b><small>Con foto o a mano</small></Link>
        <Link href="/infinito/gastos/cargar?tipo=remito" className="inf-carga-i"><span className="inf-menu-ico"><Icono n="remito" /></span><b>Cargar remito</b><small>Con foto o a mano</small></Link>
      </nav>
      <section className="inf-avisos" aria-label="Lo último que cargaste">
        <h2 className="inf-titulo-chico">Lo último que cargaste</h2>
        {gs.length ? <ul className="inf-tarjetas">{gs.map((g) => <TarjetaGasto key={g.id} g={g} propio />)}</ul> : <p className="inf-vacio">Todavía no cargaste nada.</p>}
        {gs.length >= 8 && <Link href="/infinito/gastos" className="inf-pie-link">Ver todo lo que cargué<Icono n="derecha" /></Link>}
      </section>
    </main>
  );
}

/** Inicio: portada con la marca, las secciones y los avisos del día. */
export default async function Inicio() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  if (u.rol === 'carga') return <InicioCarga u={u} />;
  const [a, os] = await Promise.all([avisos(), obras()]);
  const dueno = u.rol === 'dueno';
  const menu: { href: string; t: string; d: string; i: IconoNombre; n?: number }[] = [
    ...(dueno ? [{ href: '/infinito/pagar', t: 'Pagar', d: a.aPagar ? 'Facturas y remitos que llegaron' : 'Nada pendiente', i: 'pago' as const, n: a.aPagar }] : []),
    { href: '/infinito/gastos', t: 'Gastos', d: 'Todo lo que se paga', i: 'compras' },
    { href: '/infinito/ventas', t: 'Ventas', d: 'Lotes, dúplex y cobros', i: 'ventas' },
    ...(dueno ? [{ href: '/infinito/resumen', t: 'Resumen', d: 'Gastos y ventas de la obra', i: 'resumen' as const }] : []),
  ];
  const lista = [
    dueno && a.aPagar && { href: '/infinito/pagar', t: `${a.aPagar} ${a.aPagar === 1 ? 'pago pendiente' : 'pagos pendientes'}: facturas y remitos`, c: 'mal' },
    a.vencidas && { href: '/infinito/ventas/cuotas', t: `${a.vencidas} ${a.vencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'} sin cobrar`, c: 'mal' },
    a.vencenPronto && { href: '/infinito/ventas/cuotas', t: `${a.vencenPronto} ${a.vencenPronto === 1 ? 'cuota vence' : 'cuotas vencen'} esta semana`, c: 'am' },
    a.chequesSemana && { href: '/infinito/ventas/cheques', t: `${a.chequesSemana} ${a.chequesSemana === 1 ? 'cheque para depositar' : 'cheques para depositar'} esta semana`, c: 'am' },
  ].filter(Boolean) as { href: string; t: string; c: string }[];
  return (
    <main className="inf-inicio">
      <header className="inf-portada">
        <div className="inf-portada-top"><Marca tono="claro" chica /><Salir /></div>
        <p className="inf-portada-f">{fechaDeHoy()}{os.length === 1 ? ` · ${os[0].nombre}` : ''}</p>
        <h1>Hola, {u.nombre}</h1>
      </header>
      <Link href="/infinito/gastos/cargar" className="inf-rapido"><Icono n="mas" /><span><b>Cargar un gasto</b><small>Proveedor, qué se pagó, fecha y monto</small></span><Icono n="derecha" /></Link>
      <nav className={`inf-menu n${menu.length}`} aria-label="Secciones">
        {menu.map((m) => (
          <Link key={m.href} href={m.href} className={`inf-menu-i${m.n ? ' rojo' : ''}`}>
            <span className="inf-menu-ico"><Icono n={m.i} />{!!m.n && <em aria-label={`${m.n} para pagar`}>{m.n}</em>}</span>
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
      {dueno && <Link href="/infinito/ajustes" className="inf-pie-link"><Icono n="ajustes" />Ajustes: usuarios, claves y precios</Link>}
    </main>
  );
}

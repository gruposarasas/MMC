import Link from 'next/link';
import { redirect } from 'next/navigation';
import { usuarioActual, obras, resumen, ultimosCobros, gastos } from '@/lib/infinito-servidor';
import { plata, fecha, type Moneda } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { Icono } from '@/components/infinito/Iconos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Resumen');

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const dos = (x: Record<Moneda, number>) => {
  const t = [x.USD ? plata(x.USD, 'USD') : '', x.ARS ? plata(x.ARS, 'ARS') : ''].filter(Boolean);
  return t.length ? t : [plata(0, 'ARS')];
};
function Cifra({ t, x, c }: { t: string; x: Record<Moneda, number>; c?: string }) {
  return <div className={`inf-cifra ${c ?? ''}`}><span>{t}</span>{dos(x).map((v) => <b key={v}>{v}</b>)}</div>;
}

/** Resumen para el dueño: lo gastado, lo vendido y lo cobrado de cada obra. Pesos y dólares por separado. */
export default async function Resumen({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  if (u.rol !== 'dueno') redirect('/infinito');
  const [os, sp] = await Promise.all([obras(), searchParams]);
  const obra = os.find((o) => o.id === sp.obra) ?? os[0];
  if (!obra) redirect('/infinito');
  const [r, cobros, ultimos] = await Promise.all([resumen(obra.id), ultimosCobros(6), gastos({ obra: obra.id, limite: 6 })]);
  const pct = r.unidades ? Math.round((r.estados.vendida / r.unidades) * 100) : 0;
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Resumen" />
      {os.length > 1 && <nav className="inf-pestanas">{os.map((o) => <Link key={o.id} href={`/infinito/resumen?obra=${o.id}`} className={o.id === obra.id ? 'on' : ''}>{o.nombre}</Link>)}</nav>}
      <h2 className="inf-h2 inf-obra">{obra.nombre}</h2>

      <section className="inf-bloque">
        <h3>Ventas</h3>
        <div className="inf-avance" role="img" aria-label={`${r.estados.vendida} de ${r.unidades} vendidas`}><i style={{ width: `${pct}%` }} /></div>
        <p className="inf-sub"><b>{r.estados.vendida}</b> vendidas de {r.unidades} ({pct}%) · {r.estados.reservada} reservadas · {r.estados.disponible} disponibles</p>
        <div className="inf-cifras">
          <Cifra t="Vendido" x={r.vendido} />
          <Cifra t="Cobrado" x={r.cobrado} c="ok" />
          <Cifra t="Falta cobrar" x={r.porCobrar} />
          <Cifra t="Vencido sin cobrar" x={r.vencido} c={r.vencido.ARS + r.vencido.USD > 0 ? 'mal' : ''} />
          <Cifra t="Cheques en cartera" x={r.cartera} />
        </div>
      </section>

      <section className="inf-bloque">
        <h3>Gastos de la obra</h3>
        <div className="inf-cifras">
          <Cifra t="Pagado este mes" x={r.gastos.esteMes} c="ok" />
          <Cifra t="Pagado en total" x={r.gastos.pagado} c="fuerte" />
          {r.gastos.pendientes > 0
            ? <Link href="/infinito/pagar" className="inf-cifra mal"><span>Falta pagar ({r.gastos.pendientes})</span>{dos(r.gastos.aPagar).map((v) => <b key={v}>{v}</b>)}</Link>
            : <Cifra t="Falta pagar" x={r.gastos.aPagar} c="ok" />}
        </div>
        <p className="inf-sub" style={{ margin: '10px 0 0' }}>
          {r.gastos.pagados} {r.gastos.pagados === 1 ? 'pagado' : 'pagados'} · {r.gastos.pendientes} para pagar
          {r.gastos.sinMonto > 0 && ` (${r.gastos.sinMonto} sin monto todavía)`}.
        </p>
        {r.gastos.porMes.length > 0 && (
          <>
            <h4 className="inf-sub-t">Pagado por mes</h4>
            <ul className="inf-mini">{[...r.gastos.porMes].reverse().map((m) => <li key={m.mes}><span>{MESES[Number(m.mes.slice(5, 7)) - 1]} {m.mes.slice(0, 4)}</span><b>{dos(m.monto).join(' + ')}</b></li>)}</ul>
          </>
        )}
        {r.gastos.porProveedor.length > 0 && (
          <>
            <h4 className="inf-sub-t">Pagado por proveedor</h4>
            <ul className="inf-mini">{r.gastos.porProveedor.slice(0, 12).map((p) => <li key={p.id}><span>{p.nombre} <small>({p.cantidad})</small></span><b>{dos(p.monto).join(' + ')}</b></li>)}</ul>
          </>
        )}
        <a className="inf-btn linea" style={{ marginTop: 16 }} href="/api/inf/gastos/excel"><Icono n="documento" />Descargar todos los gastos (Excel)</a>
      </section>

      <div className="inf-dos-col">
        <section className="inf-bloque">
          <h3>Últimos cobros</h3>
          {cobros.length ? <ul className="inf-mini">{cobros.map((c) => <li key={c.id}><span>{fecha(c.fecha)} · {c.comprador} ({c.unidad}) · cargó {c.cargo}</span><b>{plata(c.monto, c.moneda)}</b></li>)}</ul> : <p className="inf-vacio">Todavía no hay cobros.</p>}
        </section>
        <section className="inf-bloque">
          <h3>Últimos gastos</h3>
          {ultimos.length ? <ul className="inf-mini">{ultimos.map((g) => <li key={g.id}><span>{fecha(g.fecha)} · {g.proveedor || 'Sin proveedor'} · cargó {g.cargo || '—'}</span><b className={g.pagado ? 'ok' : 'mal'}>{g.monto == null ? 'Sin monto' : plata(g.monto, g.moneda)}</b></li>)}</ul> : <p className="inf-vacio">Todavía no hay gastos.</p>}
        </section>
      </div>
    </main>
  );
}

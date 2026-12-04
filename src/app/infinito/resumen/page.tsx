import Link from 'next/link';
import { redirect } from 'next/navigation';
import { usuarioActual, obras, resumen, ultimosCobros, compras } from '@/lib/infinito-servidor';
import { plata, fecha, type Moneda } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Resumen');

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
  const [r, cobros, cargas] = await Promise.all([resumen(obra.id), ultimosCobros(8), compras({ obra: obra.id, limite: 8 })]);
  const pct = r.unidades ? Math.round((r.estados.vendida / r.unidades) * 100) : 0;
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Resumen" icono="📊" />
      {os.length > 1 && <nav className="inf-pestanas">{os.map((o) => <Link key={o.id} href={`/infinito/resumen?obra=${o.id}`} className={o.id === obra.id ? 'on' : ''}>{o.nombre}</Link>)}</nav>}
      <h2 className="inf-h2 inf-obra">{obra.nombre}</h2>

      <section className="inf-bloque">
        <h3>🏡 Ventas</h3>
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
        <h3>🧾 Gastos de la obra</h3>
        <div className="inf-cifras">
          <Cifra t="Materiales" x={r.gastos.materiales} />
          <Cifra t="Mano de obra" x={r.gastos.mano_obra} />
          <Cifra t="Otros gastos" x={r.gastos.otros} />
          <Cifra t="Total gastado" x={r.gastos.total} c="fuerte" />
          <Cifra t="Se les debe a proveedores" x={r.gastos.aPagar} c={r.gastos.aPagar.ARS + r.gastos.aPagar.USD > 0 ? 'mal' : ''} />
        </div>
      </section>

      <div className="inf-dos-col">
        <section className="inf-bloque">
          <h3>Últimos cobros</h3>
          {cobros.length ? <ul className="inf-mini">{cobros.map((c) => <li key={c.id}><span>{fecha(c.fecha)} · {c.comprador} ({c.unidad}) · cargó {c.cargo}</span><b>{plata(c.monto, c.moneda)}</b></li>)}</ul> : <p className="inf-vacio">Todavía no hay cobros.</p>}
        </section>
        <section className="inf-bloque">
          <h3>Últimas cargas</h3>
          {cargas.length ? <ul className="inf-mini">{cargas.map((c) => <li key={c.id}><span>{fecha(c.fecha)} · {c.documento === 'pago' ? c.persona : c.proveedor} · cargó {c.cargo}</span><b>{c.monto != null ? plata(c.monto, c.moneda) : 'Remito'}</b></li>)}</ul> : <p className="inf-vacio">Todavía no hay cargas.</p>}
        </section>
      </div>
    </main>
  );
}

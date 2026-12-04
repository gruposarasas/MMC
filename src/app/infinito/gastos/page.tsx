import Link from 'next/link';
import { usuarioActual, gastos } from '@/lib/infinito-servidor';
import { plata, fecha, hoy, type Moneda } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { Icono } from '@/components/infinito/Iconos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Gastos');

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const sumas = (xs: { moneda: Moneda; monto: number }[]) => {
  const t = { ARS: 0, USD: 0 };
  for (const x of xs) t[x.moneda] += x.monto;
  const out = [t.ARS ? plata(t.ARS, 'ARS') : '', t.USD ? plata(t.USD, 'USD') : ''].filter(Boolean);
  return out.length ? out.join(' + ') : plata(0, 'ARS');
};

/** Gastos: un solo lugar para todo lo que se paga (materiales, mano de obra, fletes…), agrupado por mes. */
export default async function Gastos() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const gs = await gastos({ limite: 400 });
  const mes = hoy().slice(0, 7);
  const porMes = new Map<string, typeof gs>();
  for (const g of gs) {
    const m = g.fecha.slice(0, 7);
    if (!porMes.has(m)) porMes.set(m, []);
    porMes.get(m)!.push(g);
  }
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Gastos" />
      <Link href="/infinito/gastos/cargar" className="inf-btn inf-btn-gran"><Icono n="mas" />Cargar gasto</Link>
      <div className="inf-total-mes">
        <span>Gastado este mes</span>
        <div>{sumas(gs.filter((g) => g.fecha.startsWith(mes))).split(' + ').map((x) => <b key={x}>{x}</b>)}</div>
      </div>
      {gs.length ? [...porMes.entries()].map(([m, xs]) => (
        <section key={m}>
          <h2 className="inf-mes"><span>{MESES[Number(m.slice(5, 7)) - 1]} {m.slice(0, 4)}</span><b>{sumas(xs)}</b></h2>
          <ul className="inf-tarjetas">
            {xs.map((g) => (
              <li key={g.id}>
                <Link href={`/infinito/gastos/${g.id}`} className="inf-tarjeta">
                  <span className="inf-tarjeta-t">
                    <b>{g.proveedor}</b>
                    {g.descripcion && <small className="inf-desc">{g.descripcion}</small>}
                    <small>{fecha(g.fecha)} · cargó {g.cargo || '—'}{g.foto ? ' · con foto' : ''}</small>
                  </span>
                  <span className="inf-tarjeta-m"><b>{plata(g.monto, g.moneda)}</b></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )) : <p className="inf-vacio">Todavía no hay gastos. Tocá “Cargar gasto” para el primero.</p>}
    </main>
  );
}

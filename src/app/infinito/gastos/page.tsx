import Link from 'next/link';
import { usuarioActual, gastos } from '@/lib/infinito-servidor';
import { hoy } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { Icono } from '@/components/infinito/Iconos';
import { TarjetaGasto, sumas } from '@/components/infinito/ListaGastos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Gastos');

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/**
 * Gastos: un solo lugar para todo lo que se paga (materiales, mano de obra, fletes…), agrupado por mes.
 * En rojo lo que falta pagar y en verde lo pagado. El usuario de carga ve solo lo que cargó él.
 */
export default async function Gastos() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const carga = u.rol === 'carga';
  const gs = await gastos({ limite: 400, cargadoPor: carga ? u.id : undefined });
  const mes = hoy().slice(0, 7);
  const porMes = new Map<string, typeof gs>();
  for (const g of gs) {
    const m = g.fecha.slice(0, 7);
    if (!porMes.has(m)) porMes.set(m, []);
    porMes.get(m)!.push(g);
  }
  const pendientes = gs.filter((g) => !g.pagado);
  const aviso = pendientes.length > 0 && (
    <>
      <span>{carga ? 'Esperando pago' : 'Falta pagar'} · {pendientes.length}</span>
      <div>{sumas(pendientes).map((x) => <b key={x}>{x}</b>)}</div>
    </>
  );
  return (
    <main className="inf-pagina">
      <Cabecera titulo={carga ? 'Lo que cargaste' : 'Gastos'} />
      <Link href="/infinito/gastos/cargar" className="inf-btn inf-btn-gran"><Icono n="mas" />{carga ? 'Cargar factura o remito' : 'Cargar gasto'}</Link>
      {!carga && (
        <div className="inf-total-mes">
          <span>Pagado este mes</span>
          <div>{sumas(gs.filter((g) => g.pagado && (g.pagado_el ?? g.fecha).startsWith(mes))).map((x) => <b key={x}>{x}</b>)}</div>
        </div>
      )}
      {aviso && (u.rol === 'dueno'
        ? <Link href="/infinito/pagar" className="inf-total-mes mal">{aviso}<Icono n="derecha" /></Link>
        : <div className="inf-total-mes mal">{aviso}</div>)}
      {gs.length ? [...porMes.entries()].map(([m, xs]) => (
        <section key={m}>
          <h2 className="inf-mes"><span>{MESES[Number(m.slice(5, 7)) - 1]} {m.slice(0, 4)}</span>{!carga && <b>{sumas(xs.filter((g) => g.pagado)).join(' + ')}</b>}</h2>
          <ul className="inf-tarjetas">{xs.map((g) => <TarjetaGasto key={g.id} g={g} propio={carga} />)}</ul>
        </section>
      )) : <p className="inf-vacio">{carga ? 'Todavía no cargaste nada. Tocá “Cargar factura o remito”.' : 'Todavía no hay gastos. Tocá “Cargar gasto” para el primero.'}</p>}
    </main>
  );
}

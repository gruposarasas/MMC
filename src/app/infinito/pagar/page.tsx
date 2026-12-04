import { redirect } from 'next/navigation';
import { usuarioActual, gastos } from '@/lib/infinito-servidor';
import { Cabecera } from '@/components/infinito/Comun';
import { TarjetaGasto, sumas } from '@/components/infinito/ListaGastos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Pagar');

/**
 * Pagar (solo el dueño): en rojo las facturas y remitos que cargaron y faltan pagar, de la más vieja a la más nueva.
 * Al tocar una se ve la foto y se paga; abajo, en verde, lo último que se pagó.
 */
export default async function PaginaPagar() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  if (u.rol !== 'dueno') redirect('/infinito');
  const [pend, pagados] = await Promise.all([gastos({ pagado: false, limite: 500 }), gastos({ pagado: true, porPago: true, limite: 8 })]);
  pend.reverse();
  const sinMonto = pend.filter((g) => g.monto == null).length;
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Pagar" />
      {pend.length ? (
        <>
          <div className="inf-total-mes mal">
            <span>Falta pagar · {pend.length}</span>
            <div>{sumas(pend).map((x) => <b key={x}>{x}</b>)}</div>
          </div>
          {sinMonto > 0 && <p className="inf-sub">{sinMonto === 1 ? 'Una vino' : `${sinMonto} vinieron`} solo con la foto: el monto lo ponés al pagar.</p>}
          <h2 className="inf-mes mal"><span>Para pagar</span></h2>
          <ul className="inf-tarjetas">{pend.map((g) => <TarjetaGasto key={g.id} g={g} foto de="pagar" />)}</ul>
        </>
      ) : <p className="inf-aviso ok"><i aria-hidden="true" />No hay nada para pagar. Está todo al día.</p>}
      {pagados.length > 0 && (
        <>
          <h2 className="inf-mes ok"><span>Pagado últimamente</span></h2>
          <ul className="inf-tarjetas">{pagados.map((g) => <TarjetaGasto key={g.id} g={g} de="pagar" />)}</ul>
        </>
      )}
    </main>
  );
}

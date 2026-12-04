import Link from 'next/link';
import { usuarioActual, chequesEnCartera, soloEquipo } from '@/lib/infinito-servidor';
import { plata, fecha, hoy, sumarDias } from '@/lib/infinito';
import { Cabecera, BotonAccion } from '@/components/infinito/Comun';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Cheques');

/** Cheques recibidos que todavía no se depositaron, por fecha de cobro. */
export default async function Cheques() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  soloEquipo(u);
  const cs = await chequesEnCartera();
  const h = hoy(), semana = sumarDias(h, 7);
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Cheques en cartera" volver="/infinito/ventas" />
      <p className="inf-sub">Cheques que te dieron los compradores y todavía no depositaste. Cuando lo deposites, tocá “Depositado”. Si lo rechaza el banco, tocá “Rechazado”: la cuota vuelve a deberse.</p>
      {cs.length ? (
        <ul className="inf-tarjetas">
          {cs.map((c) => (
            <li key={c.id}>
              <div className={`inf-tarjeta ${(c.cheque_fecha ?? '') <= semana ? 'pronto' : ''}`}>
                <span className="inf-tarjeta-t">
                  <b>{plata(c.monto, c.moneda)}</b>
                  <small>Se cobra el {fecha(c.cheque_fecha)}{(c.cheque_fecha ?? '') <= h ? ' · ¡ya se puede depositar!' : ''}</small>
                  <small>N° {c.cheque_numero}{c.cheque_banco ? ` · ${c.cheque_banco}` : ''} · <Link href={`/infinito/ventas/unidad/${c.unidad_id}`} className="inf-link">{c.comprador} ({c.unidad})</Link></small>
                </span>
                <span className="inf-tarjeta-a">
                  <BotonAccion url="/api/inf/cobro" cuerpo={{ id: c.id, accion: 'depositado' }} texto="Depositado" ok="Cheque depositado." clase="inf-btn chico" />
                  <BotonAccion url="/api/inf/cobro" cuerpo={{ id: c.id, accion: 'rechazado' }} texto="Rechazado" pregunta="¿El banco rechazó este cheque? El pago se anula y la cuota vuelve a deberse." ok="Cheque marcado como rechazado." clase="inf-link peligro" />
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="inf-vacio">No hay cheques en cartera.</p>}
    </main>
  );
}

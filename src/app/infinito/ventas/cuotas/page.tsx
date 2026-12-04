import Link from 'next/link';
import { usuarioActual, cuotasPendientes, soloEquipo } from '@/lib/infinito-servidor';
import { plata, fecha, hoy } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { recordatorio } from '@/components/infinito/Whatsapp';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Cuotas a cobrar');

export default async function Cuotas() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  soloEquipo(u);
  const h = hoy();
  const cs = await cuotasPendientes(30);
  const grupos = [
    { t: 'Vencidas', c: 'mal', xs: cs.filter((c) => c.vence < h) },
    { t: 'Vencen en los próximos 30 días', c: '', xs: cs.filter((c) => c.vence >= h) },
  ];
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Cuotas a cobrar" volver="/infinito/ventas" />
      {grupos.map((g) => (
        <section key={g.t}>
          <h2 className={`inf-h2 ${g.c}`}>{g.t} ({g.xs.length})</h2>
          {g.xs.length ? (
            <ul className="inf-tarjetas">
              {g.xs.map((c) => (
                <li key={c.id}>
                  <div className={`inf-tarjeta ${g.c}`}>
                    <span className="inf-tarjeta-t">
                      <b>{c.comprador}</b>
                      <small>{c.unidad} · {c.numero === 0 ? 'Anticipo' : `Cuota ${c.numero}`} · {c.vence < h ? 'venció' : 'vence'} el {fecha(c.vence)}</small>
                      <b className="m">{plata(c.monto - c.cobrado, c.moneda)}</b>
                    </span>
                    <span className="inf-tarjeta-a">
                      <Link href={`/infinito/ventas/cobrar/${c.venta_id}`} className="inf-btn chico">Cobrar</Link>
                      {c.telefono && <a className="inf-btn chico wa" href={recordatorio({ comprador: c.comprador, telefono: c.telefono, numero: c.numero, vence: c.vence, resta: c.monto - c.cobrado, moneda: c.moneda, unidad: c.unidad }, h)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="inf-vacio">{g.c ? '¡No hay cuotas vencidas!' : 'No hay cuotas por vencer.'}</p>}
        </section>
      ))}
    </main>
  );
}

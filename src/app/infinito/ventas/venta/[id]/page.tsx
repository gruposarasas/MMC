import Link from 'next/link';
import { notFound } from 'next/navigation';
import { usuarioActual, ventaPorId, cuotasDe, cobrosDe, soloEquipo } from '@/lib/infinito-servidor';
import { plata, fecha, hoy, MEDIOS_COBRO } from '@/lib/infinito';
import { Cabecera, BotonAccion } from '@/components/infinito/Comun';
import { recordatorio } from '@/components/infinito/Whatsapp';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';
import { Icono } from '@/components/infinito/Iconos';

export const dynamic = 'force-dynamic';
export const metadata = META('Venta');

export default async function Venta({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  soloEquipo(u);
  const v = await ventaPorId((await params).id);
  if (!v) notFound();
  const [cs, cobros] = await Promise.all([cuotasDe(v.id), cobrosDe(v.id)]);
  const h = hoy();
  const cobrado = cs.reduce((s, c) => s + c.cobrado, 0);
  const deuda = cs.reduce((s, c) => s + c.monto - c.cobrado, 0);
  const vencido = cs.filter((c) => c.vence < h).reduce((s, c) => s + c.monto - c.cobrado, 0);
  const prox = cs.find((c) => c.cobrado < c.monto);
  return (
    <main className="inf-pagina">
      <Cabecera titulo={v.unidad} volver="/infinito/ventas" />
      {v.anulada && <p className="inf-aviso mal">Venta anulada</p>}
      <p className="inf-estado vendida">Vendida a {v.comprador}</p>
      <div className="inf-numeros">
        <div><span>Paga en total</span><b>{plata(v.total, v.moneda)}</b></div>
        <div className="ok"><span>Ya pagó</span><b>{plata(cobrado, v.moneda)}</b></div>
        <div className={vencido > 0.009 ? 'mal' : ''}><span>{vencido > 0.009 ? 'Debe (vencido)' : 'Le falta pagar'}</span><b>{plata(vencido > 0.009 ? vencido : deuda, v.moneda)}</b></div>
      </div>
      {!v.anulada && deuda > 0.009 && <Link href={`/infinito/ventas/cobrar/${v.id}`} className="inf-btn"><Icono n="cobrar" />Registrar un cobro</Link>}
      {!v.anulada && prox && v.telefono && <a className="inf-btn wa" href={recordatorio({ comprador: v.comprador, telefono: v.telefono, numero: prox.numero, vence: prox.vence, resta: prox.monto - prox.cobrado, moneda: v.moneda, unidad: v.unidad }, h)} target="_blank" rel="noopener noreferrer"><Icono n="mensaje" />Recordarle la cuota por WhatsApp</a>}
      <dl className="inf-resumen">
        <div><dt>Comprador</dt><dd>{v.comprador}{v.documento ? ` · DNI ${v.documento}` : ''}</dd></div>
        {v.telefono && <div><dt>Teléfono</dt><dd><a href={`tel:${v.telefono}`}>{v.telefono}</a></dd></div>}
        <div><dt>Precio</dt><dd>{plata(v.precio, v.moneda)}</dd></div>
        {v.anticipo > 0 && v.cuotas > 0 && <div><dt>Anticipo</dt><dd>{plata(v.anticipo, v.moneda)}</dd></div>}
        <div><dt>Forma</dt><dd>{v.cuotas ? `${v.cuotas} cuotas${v.interes ? ` con ${v.interes.toLocaleString('es-AR')}% de interés ${v.interes_tipo === 'mensual' ? 'por mes' : 'en total'}` : ' sin interés'}` : 'Contado'}</dd></div>
        <div><dt>Fecha</dt><dd>{fecha(v.fecha)} · vendió {v.cargo || '—'}</dd></div>
      </dl>
      <h2 className="inf-h2">Plan de pagos</h2>
      <ul className="inf-cuotas">
        {cs.map((c) => {
          const resta = c.monto - c.cobrado;
          const estado = resta <= 0.009 ? 'pagada' : c.vence < h ? 'vencida' : c.cobrado > 0 ? 'parcial' : 'pendiente';
          return (
            <li key={c.id} className={estado}>
              <span className="n">{c.numero === 0 ? (v.cuotas ? 'Anticipo' : 'Contado') : `Cuota ${c.numero}`}</span>
              <span className="f">{fecha(c.vence)}</span>
              <span className="m">{plata(c.monto, v.moneda)}</span>
              <span className="e">{estado === 'pagada' ? 'Pagada' : estado === 'vencida' ? `Vencida${c.cobrado ? ` · falta ${plata(resta, v.moneda)}` : ''}` : estado === 'parcial' ? `Falta ${plata(resta, v.moneda)}` : 'A pagar'}</span>
            </li>
          );
        })}
      </ul>
      <h2 className="inf-h2">Cobros</h2>
      {cobros.length ? (
        <ul className="inf-tarjetas">
          {cobros.map((c) => (
            <li key={c.id} className={c.anulado ? 'anulado' : ''}>
              <div className="inf-tarjeta">
                <span className="inf-tarjeta-i"><Icono n={c.medio} /></span>
                <span className="inf-tarjeta-t">
                  <b>{plata(c.monto, c.moneda)}{c.moneda !== c.moneda_venta ? ` (= ${plata(c.aplicado, c.moneda_venta)}, dólar a ${plata(c.cotizacion ?? 0, 'ARS')})` : ''}</b>
                  <small>{fecha(c.fecha)} · {MEDIOS_COBRO[c.medio]}{c.medio === 'cheque' ? ` N° ${c.cheque_numero}, ${fecha(c.cheque_fecha)} · ${c.cheque_estado === 'depositado' ? 'depositado' : c.cheque_estado === 'rechazado' ? 'rechazado' : 'en cartera'}` : ''} · cargó {c.cargo || '—'}</small>
                  {c.anulado && <small>Anulado: {c.anulado_motivo}</small>}
                </span>
                {!c.anulado && <BotonAccion url="/api/inf/cobro" cuerpo={{ id: c.id, accion: 'anular' }} texto="Anular" pideMotivo="¿Por qué anulás este cobro? Lo que pagó vuelve a deberse." ok="Cobro anulado." clase="inf-link peligro" />}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="inf-vacio">Todavía no hay cobros.</p>}
      {u.rol === 'dueno' && !v.anulada && !cobros.some((c) => !c.anulado) && (
        <p className="inf-pie"><BotonAccion url="/api/inf/venta" cuerpo={{ id: v.id }} texto="Anular esta venta" pideMotivo="¿Por qué anulás la venta? La unidad vuelve a estar disponible." ok="Venta anulada." clase="inf-link peligro" /></p>
      )}
    </main>
  );
}

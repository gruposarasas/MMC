import { notFound } from 'next/navigation';
import { usuarioActual, compraPorId, compras } from '@/lib/infinito-servidor';
import { plata, fecha, TIPOS_COMPRA, MEDIOS } from '@/lib/infinito';
import { Cabecera, BotonAccion } from '@/components/infinito/Comun';
import { PagarCompra, UnirRemito } from '@/components/infinito/Acciones';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Compra');

export default async function Compra({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const c = await compraPorId((await params).id);
  if (!c) notFound();
  const [facturas, remitos] = await Promise.all([
    c.documento === 'remito' && !c.factura_id && c.proveedor_id ? compras({ documento: 'factura', proveedor: c.proveedor_id, limite: 20 }) : [],
    c.documento === 'factura' ? compras({ documento: 'remito', proveedor: c.proveedor_id ?? undefined, limite: 100 }).then((xs) => xs.filter((r) => r.factura_id === c.id)) : [],
  ]);
  const titulo = c.documento === 'remito' ? 'Remito' : c.documento === 'pago' ? 'Pago de mano de obra' : 'Factura';
  return (
    <main className="inf-pagina">
      <Cabecera titulo={titulo} volver={c.documento === 'pago' ? '/infinito/mano-de-obra' : '/infinito/compras'} icono={c.documento === 'remito' ? '🚚' : c.documento === 'pago' ? '👷' : '🧾'} />
      {c.anulada && <p className="inf-aviso mal">Anulada: {c.anulada_motivo}</p>}
      <dl className="inf-resumen">
        <div><dt>{c.documento === 'pago' ? 'A' : 'Proveedor'}</dt><dd>{c.documento === 'pago' ? c.persona : c.proveedor}</dd></div>
        {c.monto != null && <div className="gran"><dt>Total</dt><dd>{plata(c.monto, c.moneda)}</dd></div>}
        {c.documento !== 'pago' && <div><dt>Qué es</dt><dd>{TIPOS_COMPRA[c.tipo].nombre}</dd></div>}
        {c.detalle && <div><dt>{c.documento === 'remito' ? 'Llegó' : 'Detalle'}</dt><dd>{c.detalle}</dd></div>}
        <div><dt>Fecha</dt><dd>{fecha(c.fecha)}</dd></div>
        {c.comprobante && <div><dt>Número</dt><dd>{c.comprobante}</dd></div>}
        <div><dt>Obra</dt><dd>{c.obra}</dd></div>
        {c.documento !== 'remito' && <div><dt>Pago</dt><dd>{c.pagado ? `${c.pago ? MEDIOS[c.pago].nombre : 'Pagada'}${c.pagado_el ? ` el ${fecha(c.pagado_el)}` : ''}` : 'Queda a pagar'}{c.pago === 'cheque' && c.cheque_numero ? ` · cheque N° ${c.cheque_numero}${c.cheque_banco ? ` (${c.cheque_banco})` : ''}, ${fecha(c.cheque_fecha)}` : ''}</dd></div>}
        {c.documento === 'remito' && <div><dt>Factura</dt><dd>{c.factura_id ? 'Ya tiene factura' : 'Todavía no llegó'}</dd></div>}
        {remitos.length > 0 && <div><dt>Remitos</dt><dd>{remitos.map((r) => `${fecha(r.fecha)}: ${r.detalle}`).join(' · ')}</dd></div>}
        <div><dt>Cargó</dt><dd>{c.cargo || '—'}</dd></div>
      </dl>
      {c.foto && (c.foto_tipo === 'application/pdf'
        ? <a className="inf-btn linea" href={`/api/inf/foto/${c.id}`} target="_blank" rel="noopener noreferrer">📄 Ver el comprobante</a>
        // eslint-disable-next-line @next/next/no-img-element
        : <a href={`/api/inf/foto/${c.id}`} target="_blank" rel="noopener noreferrer" className="inf-foto-ver"><img src={`/api/inf/foto/${c.id}`} alt="Foto del comprobante" /></a>)}
      {!c.anulada && (
        <div className="inf-acciones">
          {!c.pagado && c.documento !== 'remito' && c.monto != null && <PagarCompra id={c.id} monto={c.monto} moneda={c.moneda} />}
          {c.documento === 'remito' && !c.factura_id && <UnirRemito id={c.id} facturas={facturas.map((f) => ({ id: f.id, texto: `${fecha(f.fecha)} · ${f.monto != null ? plata(f.monto, f.moneda) : ''}${f.comprobante ? ` · N° ${f.comprobante}` : ''}` }))} />}
          <BotonAccion url="/api/inf/compra" cuerpo={{ id: c.id, accion: 'anular' }} texto="Anular esta carga" pideMotivo="¿Por qué la anulás? (por ejemplo: se cargó dos veces)" ok="Carga anulada." clase="inf-link peligro" />
        </div>
      )}
    </main>
  );
}

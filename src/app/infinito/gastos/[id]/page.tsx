import { notFound } from 'next/navigation';
import { usuarioActual, gastoPorId, proveedores } from '@/lib/infinito-servidor';
import { plata, fecha } from '@/lib/infinito';
import { Cabecera, BotonAccion } from '@/components/infinito/Comun';
import { Pagar } from '@/components/infinito/Gastos';
import { Icono } from '@/components/infinito/Iconos';
import { TIPO_DOC, MEDIO_PAGO } from '@/components/infinito/ListaGastos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Gasto');

/** Una factura, remito o gasto: sus datos, la foto y, para el dueño, el botón de pagar. */
export default async function Gasto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ de?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const [g, sp] = await Promise.all([gastoPorId((await params).id), searchParams]);
  if (!g || (u.rol === 'carga' && g.cargado_por !== u.id)) notFound();
  const tipo = TIPO_DOC[g.documento];
  const pagarAca = u.rol === 'dueno' && !g.pagado && !g.anulado;
  const ps = pagarAca && !g.proveedor_id ? (await proveedores()).map(({ id, nombre }) => ({ id, nombre })) : [];
  const volver = sp.de === 'pagar' || pagarAca ? '/infinito/pagar' : '/infinito/gastos';
  const puedeAnular = !g.anulado && (u.rol !== 'carga' || !g.pagado);
  return (
    <main className="inf-pagina">
      <Cabecera titulo={tipo} volver={u.rol === 'dueno' ? volver : '/infinito/gastos'} />
      {g.anulado ? <p className="inf-aviso mal"><i aria-hidden="true" />Anulado: {g.anulado_motivo}</p>
        : g.pagado ? <p className="inf-banda verde"><Icono n="check" /><span><b>Pagado</b>{g.pagado_el && ` el ${fecha(g.pagado_el)}`}{g.pago && ` por ${g.pago}`}{g.medio && ` · ${MEDIO_PAGO[g.medio]}`}</span></p>
        : <p className="inf-banda rojo"><Icono n="reloj" /><span><b>Para pagar</b>{u.rol === 'carga' ? ' · ya le llegó al dueño' : ''}</span></p>}
      <dl className="inf-resumen">
        <div><dt>Proveedor</dt><dd>{g.proveedor || <span className="inf-falta">No lo cargaron</span>}</dd></div>
        <div className="gran"><dt>Monto</dt><dd>{g.monto == null ? <span className="inf-falta">No lo cargaron</span> : plata(g.monto, g.moneda)}</dd></div>
        {g.descripcion && <div><dt>{g.documento === 'gasto' ? 'Qué se pagó' : 'Qué es'}</dt><dd>{g.descripcion}</dd></div>}
        <div><dt>Fecha</dt><dd>{fecha(g.fecha)}</dd></div>
        <div><dt>Obra</dt><dd>{g.obra}</dd></div>
        <div><dt>Cargó</dt><dd>{g.cargo || '—'}</dd></div>
      </dl>
      {g.foto && (g.foto_tipo === 'application/pdf'
        ? <a className="inf-btn linea" style={{ marginTop: 14 }} href={`/api/inf/foto/${g.id}`} target="_blank" rel="noopener noreferrer"><Icono n="documento" />Ver el comprobante</a>
        // eslint-disable-next-line @next/next/no-img-element
        : <a href={`/api/inf/foto/${g.id}`} target="_blank" rel="noopener noreferrer" className="inf-foto-ver"><img src={`/api/inf/foto/${g.id}`} alt="Foto del comprobante" /></a>)}
      {pagarAca && <Pagar g={{ id: g.id, monto: g.monto, moneda: g.moneda, proveedor_id: g.proveedor_id, documento: g.documento }} proveedores={ps} />}
      <p className="inf-pie inf-pie-acciones">
        {u.rol === 'dueno' && g.pagado && !g.anulado && (
          <BotonAccion url="/api/inf/pagar" cuerpo={{ id: g.id, accion: 'deshacer' }} texto="Lo marqué sin querer: volver a “para pagar”" pregunta="¿Lo volvés a dejar para pagar?" ok="Quedó para pagar otra vez." clase="inf-link" />
        )}
        {puedeAnular && <BotonAccion url="/api/inf/gasto" cuerpo={{ id: g.id }} texto={`Anular ${g.documento === 'gasto' ? 'este gasto' : g.documento === 'factura' ? 'esta factura' : 'este remito'}`} pideMotivo="¿Por qué lo anulás? (por ejemplo: se cargó dos veces)" ok="Anulado." clase="inf-link peligro" />}
      </p>
    </main>
  );
}

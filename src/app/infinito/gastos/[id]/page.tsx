import { notFound } from 'next/navigation';
import { usuarioActual, gastoPorId } from '@/lib/infinito-servidor';
import { plata, fecha } from '@/lib/infinito';
import { Cabecera, BotonAccion } from '@/components/infinito/Comun';
import { Icono } from '@/components/infinito/Iconos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Gasto');

export default async function Gasto({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const g = await gastoPorId((await params).id);
  if (!g) notFound();
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Gasto" volver="/infinito/gastos" />
      {g.anulado && <p className="inf-aviso mal"><i aria-hidden="true" />Anulado: {g.anulado_motivo}</p>}
      <dl className="inf-resumen">
        <div><dt>Proveedor</dt><dd>{g.proveedor}</dd></div>
        <div className="gran"><dt>Monto</dt><dd>{plata(g.monto, g.moneda)}</dd></div>
        {g.descripcion && <div><dt>Qué se pagó</dt><dd>{g.descripcion}</dd></div>}
        <div><dt>Fecha</dt><dd>{fecha(g.fecha)}</dd></div>
        <div><dt>Obra</dt><dd>{g.obra}</dd></div>
        <div><dt>Cargó</dt><dd>{g.cargo || '—'}</dd></div>
      </dl>
      {g.foto && (g.foto_tipo === 'application/pdf'
        ? <a className="inf-btn linea" style={{ marginTop: 14 }} href={`/api/inf/foto/${g.id}`} target="_blank" rel="noopener noreferrer"><Icono n="documento" />Ver el comprobante</a>
        // eslint-disable-next-line @next/next/no-img-element
        : <a href={`/api/inf/foto/${g.id}`} target="_blank" rel="noopener noreferrer" className="inf-foto-ver"><img src={`/api/inf/foto/${g.id}`} alt="Foto del comprobante" /></a>)}
      {!g.anulado && (
        <p className="inf-pie"><BotonAccion url="/api/inf/gasto" cuerpo={{ id: g.id }} texto="Anular este gasto" pideMotivo="¿Por qué lo anulás? (por ejemplo: se cargó dos veces)" ok="Gasto anulado." clase="inf-link peligro" /></p>
      )}
    </main>
  );
}

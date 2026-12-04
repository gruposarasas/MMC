import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { usuarioActual, unidadPorId, ventaDeUnidad, soloEquipo } from '@/lib/infinito-servidor';
import { plata, ESTADOS_UNIDAD, TIPOS_UNIDAD } from '@/lib/infinito';
import { Cabecera, BotonAccion } from '@/components/infinito/Comun';
import { Reservar, EditarUnidad } from '@/components/infinito/Acciones';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';
import { Icono } from '@/components/infinito/Iconos';

export const dynamic = 'force-dynamic';
export const metadata = META('Unidad');

export default async function Unidad({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  soloEquipo(u);
  const x = await unidadPorId((await params).id);
  if (!x) notFound();
  if (x.estado === 'vendida') {
    const v = await ventaDeUnidad(x.id);
    if (v) redirect(`/infinito/ventas/venta/${v.id}`);
  }
  return (
    <main className="inf-pagina">
      <Cabecera titulo={x.nombre} volver="/infinito/ventas" />
      <p className={`inf-estado ${x.estado}`}>{ESTADOS_UNIDAD[x.estado]}</p>
      <dl className="inf-resumen">
        <div><dt>Tipo</dt><dd>{TIPOS_UNIDAD[x.tipo]?.uno ?? x.tipo}</dd></div>
        <div><dt>Obra</dt><dd>{x.obra}</dd></div>
        <div><dt>Superficie</dt><dd>{x.m2 ? `${x.m2.toLocaleString('es-AR')} m²` : 'Sin cargar'}</dd></div>
        <div className="gran"><dt>Precio de lista</dt><dd>{x.precio ? plata(x.precio, x.moneda) : 'Sin cargar'}</dd></div>
        {x.estado === 'reservada' && <div><dt>Reserva</dt><dd>{x.reserva}</dd></div>}
        {x.notas && <div><dt>Notas</dt><dd>{x.notas}</dd></div>}
      </dl>
      <div className="inf-acciones">
        <Link href={`/infinito/ventas/unidad/${x.id}/vender`} className="inf-btn"><Icono n="llave" />Vender</Link>
        {x.estado === 'disponible' && <Reservar id={x.id} />}
        {x.estado === 'reservada' && <BotonAccion url="/api/inf/unidad" cuerpo={{ id: x.id, accion: 'liberar' }} texto="Sacar la reserva" pregunta="¿Sacar la reserva? La unidad vuelve a estar disponible." ok="Reserva sacada." />}
        {u.rol === 'dueno' && <EditarUnidad u={{ id: x.id, nombre: x.nombre, m2: x.m2, precio: x.precio, moneda: x.moneda, notas: x.notas }} />}
      </div>
    </main>
  );
}

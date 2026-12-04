import { notFound, redirect } from 'next/navigation';
import { usuarioActual, unidadPorId, soloEquipo } from '@/lib/infinito-servidor';
import { Cabecera } from '@/components/infinito/Comun';
import { Vender } from '@/components/infinito/Pagos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Vender');

export default async function VenderUnidad({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  soloEquipo(u);
  const x = await unidadPorId((await params).id);
  if (!x) notFound();
  if (x.estado === 'vendida') redirect(`/infinito/ventas/unidad/${x.id}`);
  return (
    <main className="inf-pagina">
      <Cabecera titulo={`Vender ${x.nombre}`} volver={`/infinito/ventas/unidad/${x.id}`} />
      <Vender unidad={{ id: x.id, nombre: x.nombre, precio: x.precio, moneda: x.moneda, reserva: x.reserva }} />
    </main>
  );
}

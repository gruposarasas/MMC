import { notFound, redirect } from 'next/navigation';
import { usuarioActual, ventaPorId, cuotasDe, soloEquipo } from '@/lib/infinito-servidor';
import { Cabecera } from '@/components/infinito/Comun';
import { Cobrar } from '@/components/infinito/Pagos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Cobrar');

export default async function CobrarVenta({ params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  soloEquipo(u);
  const v = await ventaPorId((await params).id);
  if (!v) notFound();
  const cs = await cuotasDe(v.id);
  const pendientes = cs.filter((c) => c.cobrado < c.monto).map((c) => ({ numero: c.numero, vence: c.vence, resta: Math.round((c.monto - c.cobrado) * 100) / 100 }));
  const deuda = pendientes.reduce((s, c) => s + c.resta, 0);
  if (v.anulada || deuda <= 0.009) redirect(`/infinito/ventas/venta/${v.id}`);
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Registrar cobro" volver={`/infinito/ventas/venta/${v.id}`} />
      <Cobrar venta={v.id} monedaVenta={v.moneda} comprador={v.comprador} unidad={v.unidad} pendientes={pendientes} deuda={Math.round(deuda * 100) / 100} />
    </main>
  );
}

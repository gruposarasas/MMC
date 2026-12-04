import { usuarioActual, obras, proveedores, compras } from '@/lib/infinito-servidor';
import { Cabecera } from '@/components/infinito/Comun';
import { CargarCompra } from '@/components/infinito/CargarCompra';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Cargar');

export default async function Cargar({ searchParams }: { searchParams: Promise<{ doc?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const doc = (await searchParams).doc === 'remito' ? 'remito' : 'factura';
  const [os, ps, rs] = await Promise.all([obras(), proveedores(), doc === 'factura' ? compras({ sinFactura: true }) : []]);
  return (
    <main className="inf-pagina">
      <Cabecera titulo={doc === 'remito' ? 'Cargar remito' : 'Cargar factura'} volver="/infinito/compras" icono={doc === 'remito' ? '🚚' : '🧾'} />
      <CargarCompra documento={doc} obras={os} proveedores={ps.map(({ id, nombre }) => ({ id, nombre }))}
        remitos={rs.map((r) => ({ id: r.id, proveedor_id: r.proveedor_id ?? '', detalle: r.detalle, fecha: r.fecha }))} />
    </main>
  );
}

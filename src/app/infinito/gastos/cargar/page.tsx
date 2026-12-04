import { usuarioActual, obras, proveedores, usuarios } from '@/lib/infinito-servidor';
import { Cabecera } from '@/components/infinito/Comun';
import { CargarGasto } from '@/components/infinito/Gastos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Cargar');

export default async function Cargar({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const carga = u.rol === 'carga';
  const [os, ps, us, sp] = await Promise.all([obras(), proveedores(), carga ? usuarios() : Promise.resolve([]), searchParams]);
  const documento = sp.tipo === 'remito' ? 'remito' : 'factura';
  const dueno = us.find((x) => x.rol === 'dueno' && x.activo)?.nombre;
  return (
    <main className="inf-pagina">
      <Cabecera titulo={carga ? (documento === 'remito' ? 'Cargar remito' : 'Cargar factura') : 'Cargar gasto'} volver={carga ? '/infinito' : '/infinito/gastos'} />
      <CargarGasto obras={os} proveedores={ps.map(({ id, nombre }) => ({ id, nombre }))} carga={carga} documento={documento} dueno={dueno} />
    </main>
  );
}

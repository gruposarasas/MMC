import { usuarioActual, obras, proveedores } from '@/lib/infinito-servidor';
import { Cabecera } from '@/components/infinito/Comun';
import { CargarGasto } from '@/components/infinito/Gastos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Cargar gasto');

export default async function Cargar() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const [os, ps] = await Promise.all([obras(), proveedores()]);
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Cargar gasto" volver="/infinito/gastos" />
      <CargarGasto obras={os} proveedores={ps.map(({ id, nombre }) => ({ id, nombre }))} />
    </main>
  );
}

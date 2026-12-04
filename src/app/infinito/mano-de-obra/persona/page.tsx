import { usuarioActual, personal } from '@/lib/infinito-servidor';
import { Cabecera, BotonAccion } from '@/components/infinito/Comun';
import { FormPersona } from '@/components/infinito/Acciones';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Persona');

export default async function Persona({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const id = (await searchParams).id;
  const p = id ? (await personal(true)).find((x) => x.id === id) : undefined;
  return (
    <main className="inf-pagina">
      <Cabecera titulo={p ? p.nombre : 'Agregar persona'} volver="/infinito/mano-de-obra" icono="👷" />
      <FormPersona p={p} />
      {p && <p className="inf-pie"><BotonAccion url="/api/inf/personal" cuerpo={{ id: p.id, accion: p.activo ? 'baja' : 'alta' }} texto={p.activo ? 'Ya no trabaja con nosotros' : 'Volver a la lista'} pregunta={p.activo ? `¿Sacar a ${p.nombre} de la lista? Sus pagos quedan guardados.` : undefined} ok="Listo." clase="inf-link peligro" /></p>}
    </main>
  );
}

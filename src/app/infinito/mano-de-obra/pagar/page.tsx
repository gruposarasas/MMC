import { usuarioActual, personal, obras } from '@/lib/infinito-servidor';
import { Cabecera } from '@/components/infinito/Comun';
import { PagarPersona } from '@/components/infinito/Pagos';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Pagar');

export default async function Pagar({ searchParams }: { searchParams: Promise<{ persona?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const [ps, os] = await Promise.all([personal(), obras()]);
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Pagar mano de obra" volver="/infinito/mano-de-obra" icono="💵" />
      <PagarPersona personas={ps} obras={os} inicial={(await searchParams).persona} />
    </main>
  );
}

import { redirect } from 'next/navigation';
import { usuarioActual, usuarios, obras, unidades } from '@/lib/infinito-servidor';
import { TIPOS_UNIDAD } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { Usuario, PrecioMasivo, NuevaObra } from '@/components/infinito/Acciones';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';

export const dynamic = 'force-dynamic';
export const metadata = META('Ajustes');

/** Solo el dueño: usuarios y claves, precios de las unidades y obras. */
export default async function Ajustes() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  if (u.rol !== 'dueno') redirect('/infinito');
  const [us, os] = await Promise.all([usuarios(), obras()]);
  const porObra = await Promise.all(os.map(async (o) => {
    const xs = await unidades(o.id);
    const tipos = [...new Set([...xs.map((x) => x.tipo), ...Object.keys(TIPOS_UNIDAD)])].map((t) => ({ tipo: t, cantidad: xs.filter((x) => x.tipo === t).length, sinVender: xs.filter((x) => x.tipo === t && x.estado !== 'vendida').length }));
    return { o, tipos };
  }));
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Ajustes" icono="⚙️" />
      <section className="inf-bloque">
        <h3>Usuarios y claves</h3>
        <p className="inf-sub">Cada uno entra tocando su nombre y con su clave de 6 números. Si alguien se olvida la clave, dale una nueva.</p>
        <ul className="inf-filas">{us.map((x) => <Usuario key={x.id} u={x} />)}</ul>
      </section>
      {porObra.map(({ o, tipos }) => (
        <section key={o.id} className="inf-bloque">
          <h3>Precios de {o.nombre}</h3>
          <p className="inf-sub">Poné el mismo precio a todas las unidades sin vender de un tipo, o agregá unidades. Para cambiar una sola, entrá a la unidad desde Ventas.</p>
          <PrecioMasivo obra={o.id} tipos={tipos} />
        </section>
      ))}
      <section className="inf-bloque">
        <h3>Obras</h3>
        <ul className="inf-mini">{os.map((o) => <li key={o.id}><span>🏗️ {o.nombre}</span></li>)}</ul>
        <NuevaObra />
      </section>
    </main>
  );
}

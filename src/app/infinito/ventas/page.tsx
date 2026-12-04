import Link from 'next/link';
import { usuarioActual, obras, unidades, ventas, soloEquipo } from '@/lib/infinito-servidor';
import { normalizar, ESTADOS_UNIDAD, TIPOS_UNIDAD, type EstadoUnidad } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';
import { Icono } from '@/components/infinito/Iconos';

export const dynamic = 'force-dynamic';
export const metadata = META('Ventas');

/** Mapa de unidades: un cuadradito por unidad, del color de su estado. */
export default async function Ventas({ searchParams }: { searchParams: Promise<{ obra?: string; tipo?: string; q?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  soloEquipo(u);
  const sp = await searchParams;
  const os = await obras();
  const obra = os.find((o) => o.id === sp.obra) ?? os[0];
  if (!obra) return <main className="inf-pagina"><Cabecera titulo="Ventas" /><p className="inf-vacio">Todavía no hay obras.</p></main>;
  const [us, vs] = await Promise.all([unidades(obra.id), sp.q ? ventas() : Promise.resolve([])]);
  const tipos = [...new Set(us.map((x) => x.tipo))];
  const tipo = sp.tipo && tipos.includes(sp.tipo) ? sp.tipo : '';
  const visibles = us.filter((x) => !tipo || x.tipo === tipo);
  const cuenta = (e: EstadoUnidad) => visibles.filter((x) => x.estado === e).length;
  const q = normalizar(sp.q || '');
  const encontradas = q ? vs.filter((v) => v.obra_id === obra.id && (normalizar(v.comprador).includes(q) || normalizar(v.unidad).includes(q) || v.documento.includes(q))) : [];
  const base = (x: Record<string, string>) => `/infinito/ventas?${new URLSearchParams({ ...(os.length > 1 ? { obra: obra.id } : {}), ...x })}`;
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Ventas" />
      {os.length > 1 && (
        <nav className="inf-pestanas" aria-label="Obra">{os.map((o) => <Link key={o.id} href={`/infinito/ventas?obra=${o.id}`} className={o.id === obra.id ? 'on' : ''}>{o.nombre}</Link>)}</nav>
      )}
      <div className="inf-dos">
        <Link href="/infinito/ventas/cuotas" className="inf-boton"><span className="inf-boton-i"><Icono n="calendario" /></span>Cuotas a cobrar</Link>
        <Link href="/infinito/ventas/cheques" className="inf-boton claro"><span className="inf-boton-i"><Icono n="cheque" /></span>Cheques</Link>
      </div>
      <form className="inf-buscar" action="/infinito/ventas">
        {os.length > 1 && <input type="hidden" name="obra" value={obra.id} />}
        <input className="inf-input" name="q" defaultValue={sp.q} placeholder="Comprador o N° de lote" aria-label="Buscar" />
        <button type="submit" className="inf-btn chico">Buscar</button>
      </form>
      {q && (
        encontradas.length ? (
          <ul className="inf-tarjetas">
            {encontradas.map((v) => <li key={v.id}><Link href={`/infinito/ventas/venta/${v.id}`} className="inf-tarjeta"><span className="inf-tarjeta-i"><Icono n="ventas" /></span><span className="inf-tarjeta-t"><b>{v.comprador}</b><small>{v.unidad}</small></span><Icono n="derecha" /></Link></li>)}
          </ul>
        ) : <p className="inf-vacio">No encontramos ventas con “{sp.q}”.</p>
      )}
      <h2 className="inf-h2 inf-obra">{obra.nombre}</h2>
      {tipos.length > 1 && (
        <nav className="inf-chips" aria-label="Tipo">
          <Link href={base({})} className={!tipo ? 'on' : ''}>Todo ({us.length})</Link>
          {tipos.map((t) => <Link key={t} href={base({ tipo: t })} className={tipo === t ? 'on' : ''}>{TIPOS_UNIDAD[t]?.varios ?? t} ({us.filter((x) => x.tipo === t).length})</Link>)}
        </nav>
      )}
      <ul className="inf-leyenda">
        {(Object.keys(ESTADOS_UNIDAD) as EstadoUnidad[]).map((e) => <li key={e}><i className={e} aria-hidden="true" />{ESTADOS_UNIDAD[e]}s: <b>{cuenta(e)}</b></li>)}
      </ul>
      {(tipo ? [tipo] : tipos).map((t) => (
        <section key={t} className="inf-mapa-bloque">
          {tipos.length > 1 && <h3>{TIPOS_UNIDAD[t]?.varios ?? t}</h3>}
          <div className="inf-mapa">
            {visibles.filter((x) => x.tipo === t).map((x) => (
              <Link key={x.id} href={`/infinito/ventas/unidad/${x.id}`} className={`inf-unidad ${x.estado}`} aria-label={`${x.nombre}: ${ESTADOS_UNIDAD[x.estado]}`} title={`${x.nombre}: ${ESTADOS_UNIDAD[x.estado]}`}>
                {x.numero || x.nombre}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

import Link from 'next/link';
import { usuarioActual, personal, compras } from '@/lib/infinito-servidor';
import { plata, fecha, MEDIOS } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';
import { Icono } from '@/components/infinito/Iconos';

export const dynamic = 'force-dynamic';
export const metadata = META('Mano de obra');

/** Mano de obra: las personas que trabajan en la obra y lo que se les pagó. */
export default async function ManoDeObra() {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const [ps, pagos] = await Promise.all([personal(), compras({ documento: 'pago', limite: 40 })]);
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Mano de obra" />
      <div className="inf-dos">
        <Link href="/infinito/mano-de-obra/pagar" className="inf-boton"><span className="inf-boton-i"><Icono n="efectivo" /></span>Pagar</Link>
        <Link href="/infinito/mano-de-obra/persona" className="inf-boton claro"><span className="inf-boton-i"><Icono n="mas" /></span>Agregar persona</Link>
      </div>
      <p className="inf-sub">Las facturas de contratistas se cargan en Compras, como “Mano de obra”.</p>
      <h2 className="inf-h2">Personas ({ps.length})</h2>
      {ps.length ? (
        <ul className="inf-tarjetas">
          {ps.map((p) => (
            <li key={p.id}>
              <div className="inf-tarjeta">
                <span className="inf-tarjeta-i"><Icono n="persona" /></span>
                <span className="inf-tarjeta-t">
                  <b>{p.nombre}</b>
                  <small>{[p.oficio, p.valor ? `${plata(p.valor, p.moneda)} por ${p.pago_por === 'semana' ? 'semana' : 'día'}` : ''].filter(Boolean).join(' · ') || 'Sin datos'}</small>
                  <Link href={`/infinito/mano-de-obra/persona?id=${p.id}`} className="inf-link">Cambiar datos</Link>
                </span>
                <span className="inf-tarjeta-a"><Link href={`/infinito/mano-de-obra/pagar?persona=${p.id}`} className="inf-btn chico">Pagar</Link></span>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="inf-vacio">Todavía no hay personas. Tocá “Agregar persona”.</p>}
      <h2 className="inf-h2">Últimos pagos</h2>
      {pagos.length ? (
        <ul className="inf-tarjetas">
          {pagos.map((c) => (
            <li key={c.id}>
              <Link href={`/infinito/compras/${c.id}`} className="inf-tarjeta">
                <span className="inf-tarjeta-t"><b>{c.persona}</b><small>{fecha(c.fecha)} · {c.detalle || ''} · {c.pago ? MEDIOS[c.pago].nombre : ''} · cargó {c.cargo || '—'}</small></span>
                <span className="inf-tarjeta-m"><b>{plata(c.monto ?? 0, c.moneda)}</b></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="inf-vacio">Todavía no hay pagos.</p>}
    </main>
  );
}

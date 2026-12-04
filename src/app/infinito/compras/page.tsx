import Link from 'next/link';
import { usuarioActual, compras } from '@/lib/infinito-servidor';
import { plata, fecha, TIPOS_COMPRA, MEDIOS } from '@/lib/infinito';
import { Cabecera } from '@/components/infinito/Comun';
import { PantallaEntrar, META } from '@/components/infinito/Sesion';
import { Icono } from '@/components/infinito/Iconos';

export const dynamic = 'force-dynamic';
export const metadata = META('Compras');

const VER = { ultimas: 'Últimas', apagar: 'A pagar', remitos: 'Sin factura' } as const;

export default async function Compras({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const u = await usuarioActual();
  if (!u) return <PantallaEntrar />;
  const sp = await searchParams;
  const ver = (sp.ver && sp.ver in VER ? sp.ver : 'ultimas') as keyof typeof VER;
  const [lista, aPagar, remitos] = await Promise.all([
    compras(ver === 'apagar' ? { aPagar: true } : ver === 'remitos' ? { sinFactura: true } : { limite: 60 }),
    ver === 'apagar' ? null : compras({ aPagar: true }),
    ver === 'remitos' ? null : compras({ sinFactura: true }),
  ]);
  const cuenta = { apagar: (aPagar ?? lista).length, remitos: (remitos ?? lista).length, ultimas: 0 };
  const deuda = (aPagar ?? (ver === 'apagar' ? lista : [])).reduce((s, c) => ({ ...s, [c.moneda]: s[c.moneda] + (c.monto ?? 0) }), { ARS: 0, USD: 0 });
  return (
    <main className="inf-pagina">
      <Cabecera titulo="Compras" />
      <div className="inf-dos">
        <Link href="/infinito/compras/cargar?doc=factura" className="inf-boton"><span className="inf-boton-i"><Icono n="factura" /></span>Cargar factura</Link>
        <Link href="/infinito/compras/cargar?doc=remito" className="inf-boton claro"><span className="inf-boton-i"><Icono n="remito" /></span>Cargar remito</Link>
      </div>
      <nav className="inf-pestanas" aria-label="Ver">
        {(Object.keys(VER) as (keyof typeof VER)[]).map((k) => (
          <Link key={k} href={`/infinito/compras?ver=${k}`} className={ver === k ? 'on' : ''} aria-current={ver === k ? 'page' : undefined}>
            {VER[k]}{k !== 'ultimas' && cuenta[k] ? <b>{cuenta[k]}</b> : null}
          </Link>
        ))}
      </nav>
      {ver === 'apagar' && lista.length > 0 && <p className="inf-total">Se debe: {[deuda.ARS && plata(deuda.ARS, 'ARS'), deuda.USD && plata(deuda.USD, 'USD')].filter(Boolean).join(' + ')}</p>}
      {lista.length ? (
        <ul className="inf-tarjetas">
          {lista.map((c) => (
            <li key={c.id}>
              <Link href={`/infinito/compras/${c.id}`} className="inf-tarjeta">
                <span className="inf-tarjeta-i"><Icono n={c.documento === 'remito' ? 'remito' : c.documento === 'pago' ? 'persona' : TIPOS_COMPRA[c.tipo].icono} /></span>
                <span className="inf-tarjeta-t">
                  <b>{c.documento === 'pago' ? c.persona : c.proveedor}</b>
                  <small>{c.documento === 'remito' ? `Remito · ${c.detalle}` : c.documento === 'pago' ? `Pago de mano de obra${c.detalle ? ` · ${c.detalle}` : ''}` : `${TIPOS_COMPRA[c.tipo].nombre}${c.detalle ? ` · ${c.detalle}` : ''}`}</small>
                  <small>{fecha(c.fecha)} · cargó {c.cargo || '—'}</small>
                </span>
                <span className="inf-tarjeta-m">
                  {c.monto != null ? <b>{plata(c.monto, c.moneda)}</b> : null}
                  {c.documento === 'remito' ? <em className={c.factura_id ? 'ok' : 'pend'}>{c.factura_id ? 'Con factura' : 'Sin factura'}</em>
                    : <em className={c.pagado ? 'ok' : 'pend'}>{c.pagado ? (c.pago ? MEDIOS[c.pago].nombre : 'Pagada') : 'A pagar'}</em>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="inf-vacio">{ver === 'apagar' ? '¡No hay nada para pagar!' : ver === 'remitos' ? 'No hay remitos esperando factura.' : 'Todavía no hay cargas. Empezá con “Cargar factura”.'}</p>}
    </main>
  );
}

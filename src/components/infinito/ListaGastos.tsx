import Link from 'next/link';
import { plata, fecha, type Moneda } from '@/lib/infinito';
import type { Gasto } from '@/lib/infinito-servidor';

export const TIPO_DOC = { factura: 'Factura', remito: 'Remito', gasto: 'Gasto' } as const;
export const MEDIO_PAGO = { efectivo: 'Efectivo', transferencia: 'Transferencia', cheque: 'Cheque' } as const;

/** Suma pesos y dólares por separado ("$ 1.000 + US$ 50"); lo que no tiene monto no suma. */
export function sumas(xs: { moneda: Moneda; monto: number | null }[]) {
  const t = { ARS: 0, USD: 0 };
  for (const x of xs) if (x.monto != null) t[x.moneda] += x.monto;
  const out = [t.ARS ? plata(t.ARS, 'ARS') : '', t.USD ? plata(t.USD, 'USD') : ''].filter(Boolean);
  return out.length ? out : [plata(0, 'ARS')];
}

/** Una factura, remito o gasto en una lista: en rojo si falta pagarlo, en verde si ya está pagado. */
export function TarjetaGasto({ g, foto, de, propio }: { g: Gasto; foto?: boolean; de?: 'pagar'; propio?: boolean }) {
  const tipo = TIPO_DOC[g.documento];
  return (
    <li>
      <Link href={`/infinito/gastos/${g.id}${de ? `?de=${de}` : ''}`} className={`inf-tarjeta ${g.pagado ? 'verde' : 'rojo'}`}>
        {foto && g.foto && g.foto_tipo !== 'application/pdf' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="inf-tarjeta-foto" src={`/api/inf/foto/${g.id}`} alt="" loading="lazy" />
        )}
        <span className="inf-tarjeta-t">
          <b>{g.proveedor || <span className="inf-falta">Sin proveedor</span>}</b>
          {g.descripcion && <small className="inf-desc">{g.descripcion}</small>}
          <small>{g.documento !== 'gasto' ? `${tipo} · ` : ''}{fecha(g.fecha)}{propio ? '' : ` · cargó ${g.cargo || '—'}`}{g.foto ? ' · con foto' : ''}</small>
          {g.pagado && g.pagado_el && g.documento !== 'gasto' && <small className="inf-pagado-el">Pagado el {fecha(g.pagado_el)}{g.medio ? ` · ${MEDIO_PAGO[g.medio]}` : ''}</small>}
        </span>
        <span className="inf-tarjeta-m">
          <b>{g.monto == null ? <span className="inf-falta">Sin monto</span> : plata(g.monto, g.moneda)}</b>
          <em className={g.pagado ? 'ok' : 'mal'}>{g.pagado ? 'Pagado' : 'Para pagar'}</em>
        </span>
      </Link>
    </li>
  );
}

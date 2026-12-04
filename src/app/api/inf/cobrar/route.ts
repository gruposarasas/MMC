import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto, hoy, plata, type Moneda } from '@/lib/infinito';

const MENSAJES: Record<string, string> = {
  no_existe: 'Esa venta no existe.',
  anulada: 'Esa venta está anulada.',
  monto_invalido: 'Escribí cuánto pagó.',
  falta_cheque: 'Completá el número y la fecha de cobro del cheque.',
  falta_cotizacion: 'Escribí a cuánto tomaste el dólar.',
};

/** Registra un cobro de una venta: se aplica a las cuotas, de la más vieja a la más nueva. */
export async function POST(req: Request) {
  const { u, error } = await exigir();
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  if (!esMoneda(j.moneda)) return NextResponse.json({ error: 'Elegí en qué moneda pagó.' }, { status: 400 });
  if (!['efectivo', 'transferencia', 'cheque'].includes(j.medio)) return NextResponse.json({ error: 'Elegí cómo pagó.' }, { status: 400 });
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(j.fecha ?? '')) && j.fecha <= hoy() ? j.fecha : hoy();
  const { data, error: err } = await db().rpc('inf_cobrar', {
    p_venta: String(j.venta ?? ''), p_fecha: fecha, p_monto: leerMonto(j.monto), p_moneda: j.moneda,
    p_cotizacion: leerMonto(j.cotizacion) || null, p_medio: j.medio,
    p_cheque_numero: String(j.chequeNumero ?? '').slice(0, 30), p_cheque_banco: String(j.chequeBanco ?? '').slice(0, 60),
    p_cheque_fecha: /^\d{4}-\d{2}-\d{2}$/.test(String(j.chequeFecha ?? '')) ? j.chequeFecha : null,
    p_notas: String(j.notas ?? '').slice(0, 300), p_usuario: u.id,
  });
  if (err) {
    console.error('[infinito] cobro', err.message);
    return NextResponse.json({ error: 'No se pudo registrar. Probá de nuevo.' }, { status: 500 });
  }
  const r = data as { estado: string; deuda?: number; aplicado?: number; numero?: number };
  if (r.estado === 'excede') return NextResponse.json({ error: `Es más de lo que debe. Le falta pagar ${plata(Number(r.deuda), (j.monedaVenta as Moneda) || 'USD')}.` }, { status: 409 });
  if (r.estado !== 'ok') return NextResponse.json({ error: MENSAJES[r.estado] ?? 'No se pudo registrar.' }, { status: 409 });
  return NextResponse.json({ ok: true, ...r });
}

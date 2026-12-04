import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto, hoy } from '@/lib/infinito';

const MENSAJES: Record<string, string> = {
  no_existe: 'Esa unidad no existe.',
  ya_vendida: 'Esa unidad ya está vendida.',
  precio_invalido: 'Escribí el precio.',
  anticipo_invalido: 'El anticipo no puede ser más que el precio.',
  cuotas_invalidas: 'La cantidad de cuotas va de 1 a 360.',
  falta_plan: 'Falta cómo paga el resto: poné las cuotas o que paga todo de contado.',
  cuotas_sin_saldo: 'Si paga todo de anticipo, no hay cuotas.',
  falta_vencimiento: 'Elegí cuándo vence la primera cuota.',
};

/** Vende una unidad y arma su plan de pagos (en la base, en una sola operación). */
export async function POST(req: Request) {
  const { u, error } = await exigir();
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const comprador = String(j.comprador ?? '').trim().replace(/\s+/g, ' ');
  if (comprador.length < 2) return NextResponse.json({ error: 'Escribí el nombre del comprador.' }, { status: 400 });
  if (!esMoneda(j.moneda)) return NextResponse.json({ error: 'Elegí pesos o dólares.' }, { status: 400 });
  const precio = leerMonto(j.precio);
  const cuotas = Math.round(Number(j.cuotas) || 0);
  const anticipo = cuotas ? leerMonto(j.anticipo) : precio; // sin cuotas: paga todo de contado
  const interes = Math.max(0, Math.min(1000, leerMonto(j.interes)));
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(j.fecha ?? '')) ? j.fecha : hoy();
  const { data, error: err } = await db().rpc('inf_vender', {
    p_unidad: String(j.unidad ?? ''), p_comprador: comprador.slice(0, 120), p_documento: String(j.documento ?? '').replace(/[^\dA-Za-z.-]/g, '').slice(0, 20),
    p_telefono: String(j.telefono ?? '').replace(/[^\d+ ]/g, '').slice(0, 30), p_fecha: fecha, p_moneda: j.moneda, p_precio: precio,
    p_anticipo: anticipo, p_cuotas: cuotas, p_interes: interes, p_interes_tipo: j.interesTipo === 'total' ? 'total' : 'mensual',
    p_primer_vencimiento: /^\d{4}-\d{2}-\d{2}$/.test(String(j.primerVencimiento ?? '')) ? j.primerVencimiento : null,
    p_notas: String(j.notas ?? '').slice(0, 300), p_usuario: u.id,
  });
  if (err) {
    console.error('[infinito] venta', err.message);
    return NextResponse.json({ error: 'No se pudo guardar la venta. Probá de nuevo.' }, { status: 500 });
  }
  const r = data as { estado: string; id?: string; numero?: number };
  if (r.estado !== 'ok') return NextResponse.json({ error: MENSAJES[r.estado] ?? 'No se pudo vender.' }, { status: 409 });
  return NextResponse.json({ ok: true, id: r.id, numero: r.numero });
}

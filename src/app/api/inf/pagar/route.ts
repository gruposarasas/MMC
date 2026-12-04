import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir, proveedorPorNombre } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto, hoy } from '@/lib/infinito';

const mal = (error: string, status = 400) => NextResponse.json({ error }, { status });
const MEDIOS = ['efectivo', 'transferencia', 'cheque'];

/**
 * Solo el dueño. Marca como pagada una factura, remito o gasto pendiente (de rojo a verde): si faltaba,
 * completa el proveedor y el monto. Con accion "deshacer" vuelve a dejarlo para pagar (por si se tocó sin querer).
 */
export async function POST(req: Request) {
  const { u, error } = await exigir(true);
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const s = (k: string) => String(j[k] ?? '').trim();
  const id = s('id');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return mal('Falta el gasto.');
  const { data: g } = await db().from('inf_gastos').select('id, proveedor_id, monto, moneda, pagado, anulado').eq('id', id).maybeSingle();
  if (!g) return mal('Ese gasto no existe.', 404);
  if (g.anulado) return mal('Ese gasto está anulado.', 409);

  if (s('accion') === 'deshacer') {
    const { data } = await db().from('inf_gastos').update({ pagado: false, pagado_el: null, pagado_por: null, medio: null }).eq('id', id).eq('pagado', true).eq('anulado', false).select('id');
    if (!data?.length) return mal('Ya estaba para pagar.', 409);
    return NextResponse.json({ ok: true });
  }

  if (g.pagado) return mal('Ya estaba pagado.', 409);
  const medio = s('medio');
  if (!MEDIOS.includes(medio)) return mal('Elegí cómo lo pagaste.');
  const cambios: Record<string, unknown> = { pagado: true, pagado_el: hoy(), pagado_por: u.id, medio };

  if (s('monto')) {
    const monto = leerMonto(s('monto'));
    if (!(monto > 0) || monto > 1e13) return mal('Revisá el monto.');
    const moneda = s('moneda') || g.moneda;
    if (!esMoneda(moneda)) return mal('Elegí si es en pesos o en dólares.');
    cambios.monto = monto;
    cambios.moneda = moneda;
  } else if (g.monto == null) return mal('Escribí el monto.');

  if (!g.proveedor_id) {
    try {
      if (/^[0-9a-f-]{36}$/i.test(s('proveedor'))) {
        const { data } = await db().from('inf_proveedores').select('id').eq('id', s('proveedor')).maybeSingle();
        if (!data) return mal('Ese proveedor no está en la lista.');
        cambios.proveedor_id = data.id;
      } else if (s('proveedorNuevo')) cambios.proveedor_id = await proveedorPorNombre(s('proveedorNuevo'));
      else return mal('Elegí el proveedor.');
    } catch (e) {
      return mal((e as Error).message);
    }
  }

  // Condicional: si dos personas tocan "Pagar" a la vez, se registra una sola vez.
  const { data } = await db().from('inf_gastos').update(cambios).eq('id', id).eq('pagado', false).eq('anulado', false).select('id');
  if (!data?.length) return mal('Ya estaba pagado.', 409);
  return NextResponse.json({ ok: true });
}

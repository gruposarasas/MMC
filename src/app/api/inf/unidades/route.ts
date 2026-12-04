import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto, TIPOS_UNIDAD } from '@/lib/infinito';

/** El dueño pone el mismo precio (y metros) a todas las unidades disponibles de un tipo, o agrega unidades. */
export async function POST(req: Request) {
  const { error } = await exigir(true);
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const obra = String(j.obra ?? '');
  const tipo = String(j.tipo ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(obra) || !TIPOS_UNIDAD[tipo]) return NextResponse.json({ error: 'Elegí la obra y el tipo.' }, { status: 400 });
  if (j.accion === 'agregar') {
    const cantidad = Math.round(Number(j.cantidad) || 0);
    if (cantidad < 1 || cantidad > 500) return NextResponse.json({ error: 'Se agregan de 1 a 500 por vez.' }, { status: 400 });
    const { data: ult } = await db().from('inf_unidades').select('numero').eq('obra_id', obra).eq('tipo', tipo).order('numero', { ascending: false }).limit(1);
    const desde = (ult?.[0]?.numero ?? 0) + 1;
    const filas = Array.from({ length: cantidad }, (_, i) => ({ obra_id: obra, tipo, numero: desde + i, nombre: `${TIPOS_UNIDAD[tipo].uno} ${desde + i}` }));
    const { error: err } = await db().from('inf_unidades').insert(filas);
    if (err) return NextResponse.json({ error: 'No se pudieron agregar.' }, { status: 500 });
    return NextResponse.json({ ok: true, cantidad });
  }
  const precio = leerMonto(j.precio);
  if (!(precio > 0) || !esMoneda(j.moneda)) return NextResponse.json({ error: 'Escribí el precio y elegí la moneda.' }, { status: 400 });
  const cambios: Record<string, unknown> = { precio, moneda: j.moneda };
  if (leerMonto(j.m2) > 0) cambios.m2 = leerMonto(j.m2);
  const { data, error: err } = await db().from('inf_unidades').update(cambios).eq('obra_id', obra).eq('tipo', tipo).neq('estado', 'vendida').select('id');
  if (err) return NextResponse.json({ error: 'No se pudo guardar.' }, { status: 500 });
  return NextResponse.json({ ok: true, cantidad: data?.length ?? 0 });
}

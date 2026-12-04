import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto } from '@/lib/infinito';

/** Alta o cambio de una persona de mano de obra (obrero o contratista), o darla de baja. */
export async function POST(req: Request) {
  const { error } = await exigir();
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const id = String(j.id ?? '');
  if (j.accion === 'baja' || j.accion === 'alta') {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Falta la persona.' }, { status: 400 });
    await db().from('inf_personal').update({ activo: j.accion === 'alta' }).eq('id', id);
    return NextResponse.json({ ok: true });
  }
  const nombre = String(j.nombre ?? '').trim().replace(/\s+/g, ' ');
  if (nombre.length < 2) return NextResponse.json({ error: 'Escribí el nombre.' }, { status: 400 });
  const fila = {
    nombre: nombre.slice(0, 80),
    oficio: String(j.oficio ?? '').trim().slice(0, 60),
    telefono: String(j.telefono ?? '').replace(/[^\d+ ]/g, '').slice(0, 30),
    pago_por: j.pago_por === 'semana' ? 'semana' : 'dia',
    valor: Math.max(0, leerMonto(j.valor)),
    moneda: esMoneda(j.moneda) ? j.moneda : 'ARS',
  };
  const q = /^[0-9a-f-]{36}$/i.test(id) ? db().from('inf_personal').update(fila).eq('id', id) : db().from('inf_personal').insert(fila);
  const { data, error: err } = await q.select('id').single();
  if (err) return NextResponse.json({ error: 'No se pudo guardar.' }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id });
}

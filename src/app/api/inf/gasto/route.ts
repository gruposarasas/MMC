import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';

/**
 * Anular un gasto mal cargado (queda registrado quién y por qué; deja de sumar en el Resumen).
 * El usuario de carga solo puede anular lo que cargó él y todavía no se pagó.
 */
export async function POST(req: Request) {
  const { u, error } = await exigir(['dueno', 'admin', 'carga']);
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const id = String(j.id ?? '');
  const motivo = String(j.motivo ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Falta el gasto.' }, { status: 400 });
  if (motivo.length < 3) return NextResponse.json({ error: 'Escribí por qué lo anulás.' }, { status: 400 });
  let q = db().from('inf_gastos').update({ anulado: true, anulado_motivo: motivo.slice(0, 200), anulado_por: u.id, anulado_at: new Date().toISOString() }).eq('id', id).eq('anulado', false);
  if (u.rol === 'carga') q = q.eq('cargado_por', u.id).eq('pagado', false);
  const { data } = await q.select('id');
  if (!data?.length) return NextResponse.json({ error: u.rol === 'carga' ? 'No se puede anular: ya está pagado o no lo cargaste vos.' : 'Ese gasto no existe o ya estaba anulado.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}

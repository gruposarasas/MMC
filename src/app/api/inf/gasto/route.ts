import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';

/** Anular un gasto mal cargado (queda registrado quién y por qué; deja de sumar en el Resumen). */
export async function POST(req: Request) {
  const { u, error } = await exigir();
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const id = String(j.id ?? '');
  const motivo = String(j.motivo ?? '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Falta el gasto.' }, { status: 400 });
  if (motivo.length < 3) return NextResponse.json({ error: 'Escribí por qué lo anulás.' }, { status: 400 });
  const { data } = await db().from('inf_gastos').update({ anulado: true, anulado_motivo: motivo.slice(0, 200), anulado_por: u.id, anulado_at: new Date().toISOString() }).eq('id', id).eq('anulado', false).select('id');
  if (!data?.length) return NextResponse.json({ error: 'Ese gasto no existe o ya estaba anulado.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}

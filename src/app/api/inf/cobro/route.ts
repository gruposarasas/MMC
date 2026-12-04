import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';

/** Cheques: depositado o rechazado (rechazado anula el cobro y la cuota vuelve a deberse). Anular un cobro mal cargado. */
export async function POST(req: Request) {
  const { u, error } = await exigir();
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const id = String(j.id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Falta el cobro.' }, { status: 400 });
  if (j.accion === 'depositado') {
    await db().from('inf_cobros').update({ cheque_estado: 'depositado' }).eq('id', id).eq('cheque_estado', 'en_cartera');
    return NextResponse.json({ ok: true });
  }
  if (j.accion === 'anular' || j.accion === 'rechazado') {
    const motivo = j.accion === 'rechazado' ? 'Cheque rechazado' : String(j.motivo ?? '').trim();
    if (motivo.length < 3) return NextResponse.json({ error: 'Escribí por qué lo anulás.' }, { status: 400 });
    const { data, error: err } = await db().rpc('inf_anular_cobro', { p_cobro: id, p_motivo: motivo, p_usuario: u.id, p_rechazado: j.accion === 'rechazado' });
    if (err || (data as { estado: string }).estado !== 'ok') return NextResponse.json({ error: 'No se pudo anular.' }, { status: 409 });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'Acción desconocida.' }, { status: 400 });
}

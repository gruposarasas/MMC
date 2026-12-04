import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';

/** El dueño anula una venta mal cargada (si no tiene cobros): la unidad vuelve a estar disponible. */
export async function POST(req: Request) {
  const { error } = await exigir(true);
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const motivo = String(j.motivo ?? '').trim();
  if (motivo.length < 3) return NextResponse.json({ error: 'Escribí por qué la anulás.' }, { status: 400 });
  const { data, error: err } = await db().rpc('inf_anular_venta', { p_venta: String(j.id ?? ''), p_motivo: motivo });
  const estado = (data as { estado: string } | null)?.estado;
  if (err || estado !== 'ok') return NextResponse.json({ error: estado === 'tiene_cobros' ? 'Tiene cobros: anulá primero los cobros.' : 'No se pudo anular.' }, { status: 409 });
  return NextResponse.json({ ok: true });
}

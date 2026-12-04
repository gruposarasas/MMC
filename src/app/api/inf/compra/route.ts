import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';
import { hoy } from '@/lib/infinito';

const PAGOS = ['efectivo', 'transferencia', 'cheque'];

/** Acciones sobre una carga: pagar lo que quedó a pagar, anular (con motivo) o unir un remito con su factura. */
export async function POST(req: Request) {
  const { u, error } = await exigir();
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const id = String(j.id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Falta la carga.' }, { status: 400 });
  const { data: c } = await db().from('inf_compras').select('id, documento, pagado, anulada, proveedor_id').eq('id', id).maybeSingle();
  if (!c || c.anulada) return NextResponse.json({ error: 'Esa carga no existe o está anulada.' }, { status: 404 });

  if (j.accion === 'pagar') {
    if (c.documento === 'remito') return NextResponse.json({ error: 'Un remito no se paga: se paga su factura.' }, { status: 400 });
    if (!PAGOS.includes(j.pago)) return NextResponse.json({ error: 'Elegí cómo se pagó.' }, { status: 400 });
    const cambios: Record<string, unknown> = { pagado: true, pagado_el: hoy(), pago: j.pago };
    if (j.pago === 'cheque') {
      if (!String(j.chequeNumero ?? '').trim() || !/^\d{4}-\d{2}-\d{2}$/.test(String(j.chequeFecha ?? ''))) return NextResponse.json({ error: 'Completá el número y la fecha del cheque.' }, { status: 400 });
      Object.assign(cambios, { cheque_numero: String(j.chequeNumero).trim().slice(0, 30), cheque_banco: String(j.chequeBanco ?? '').trim().slice(0, 60), cheque_fecha: j.chequeFecha });
    }
    const { data } = await db().from('inf_compras').update(cambios).eq('id', id).eq('pagado', false).select('id');
    if (!data?.length) return NextResponse.json({ error: 'Ya estaba pagada.' }, { status: 409 });
    return NextResponse.json({ ok: true });
  }
  if (j.accion === 'anular') {
    const motivo = String(j.motivo ?? '').trim();
    if (motivo.length < 3) return NextResponse.json({ error: 'Escribí por qué la anulás.' }, { status: 400 });
    await db().from('inf_compras').update({ anulada: true, anulada_motivo: motivo.slice(0, 200), anulada_por: u.id, anulada_at: new Date().toISOString() }).eq('id', id);
    if (c.documento === 'factura') await db().from('inf_compras').update({ factura_id: null }).eq('factura_id', id);
    return NextResponse.json({ ok: true });
  }
  if (j.accion === 'unir') {
    // Un remito se une a una factura del mismo proveedor.
    const fid = String(j.factura ?? '');
    const { data: f } = await db().from('inf_compras').select('id, documento, proveedor_id, anulada').eq('id', fid).maybeSingle();
    if (c.documento !== 'remito' || !f || f.documento !== 'factura' || f.anulada || f.proveedor_id !== c.proveedor_id)
      return NextResponse.json({ error: 'Elegí una factura del mismo proveedor.' }, { status: 400 });
    await db().from('inf_compras').update({ factura_id: f.id }).eq('id', id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'Acción desconocida.' }, { status: 400 });
}

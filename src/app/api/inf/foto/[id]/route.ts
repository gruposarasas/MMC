import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { usuarioActual, linkFoto } from '@/lib/infinito-servidor';

/** Abre la foto de un comprobante (link temporal de 5 minutos). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await usuarioActual())) return new NextResponse('Sesión vencida', { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse('No existe', { status: 404 });
  const { data } = await db().from('inf_compras').select('foto').eq('id', id).maybeSingle();
  const url = data?.foto ? await linkFoto(data.foto as string) : null;
  if (!url) return new NextResponse('No hay foto', { status: 404 });
  return NextResponse.redirect(url, { headers: { 'Cache-Control': 'no-store' } });
}

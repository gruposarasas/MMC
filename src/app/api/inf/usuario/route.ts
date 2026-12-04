import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir, hashClave, nuevaClave } from '@/lib/infinito-servidor';

/** El dueño cambia el nombre de un usuario o le da una clave nueva (se muestra una sola vez). */
export async function POST(req: Request) {
  const { error } = await exigir(true);
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const id = String(j.id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Falta el usuario.' }, { status: 400 });
  const { data: us } = await db().from('inf_usuarios').select('id, clave_version').eq('id', id).maybeSingle();
  if (!us) return NextResponse.json({ error: 'No existe.' }, { status: 404 });
  if (j.accion === 'nombre') {
    const nombre = String(j.nombre ?? '').trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return NextResponse.json({ error: 'Escribí el nombre.' }, { status: 400 });
    await db().from('inf_usuarios').update({ nombre: nombre.slice(0, 40) }).eq('id', id);
    return NextResponse.json({ ok: true });
  }
  if (j.accion === 'clave') {
    const clave = nuevaClave();
    await db().from('inf_usuarios').update({ clave_hash: await hashClave(clave), clave_version: us.clave_version + 1 }).eq('id', id);
    return NextResponse.json({ ok: true, clave });
  }
  return NextResponse.json({ error: 'Acción desconocida.' }, { status: 400 });
}

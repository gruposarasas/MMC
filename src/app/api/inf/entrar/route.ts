import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { escribir, COOKIE_INF } from '@/lib/sesion';
import { permitir, superado, ip } from '@/lib/limite';
import { claveCorrecta } from '@/lib/infinito-servidor';

/** Entrar: se elige quién es y se pone la clave de 6 números. */
export async function POST(req: Request) {
  const dir = await ip();
  const j = await req.json().catch(() => ({}));
  const id = String(j.usuario ?? '');
  if (superado(`inf-fallo:${dir}`, 20, 600) || superado(`inf-fallo-u:${id}`, 6, 600))
    return NextResponse.json({ error: 'Demasiados intentos. Esperá 10 minutos y probá de nuevo.' }, { status: 429 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Tocá tu nombre.' }, { status: 400 });
  const { data } = await db().from('inf_usuarios').select('id, clave_hash, clave_version, activo').eq('id', id).maybeSingle();
  const clave = String(j.clave ?? '').replace(/\D/g, '');
  if (!data || !data.activo || !(await claveCorrecta(clave, data.clave_hash as string | null))) {
    permitir(`inf-fallo:${dir}`, 20, 600);
    permitir(`inf-fallo-u:${id}`, 6, 600);
    return NextResponse.json({ error: 'La clave no es correcta.' }, { status: 401 });
  }
  await db().from('inf_usuarios').update({ ultimo_ingreso: new Date().toISOString() }).eq('id', id);
  await escribir(COOKIE_INF, `${data.id}:${data.clave_version}`);
  return NextResponse.json({ ok: true });
}

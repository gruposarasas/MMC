import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';

/** El dueño agrega una obra nueva. */
export async function POST(req: Request) {
  const { error } = await exigir(true);
  if (error) return error;
  const j = await req.json().catch(() => ({}));
  const nombre = String(j.nombre ?? '').trim().replace(/\s+/g, ' ');
  if (nombre.length < 2) return NextResponse.json({ error: 'Escribí el nombre de la obra.' }, { status: 400 });
  const { error: err } = await db().from('inf_obras').insert({ nombre: nombre.slice(0, 80), direccion: String(j.direccion ?? '').trim().slice(0, 200), orden: 10 });
  if (err) return NextResponse.json({ error: err.code === '23505' ? 'Ya hay una obra con ese nombre.' : 'No se pudo guardar.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}

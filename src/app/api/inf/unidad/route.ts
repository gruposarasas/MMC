import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto } from '@/lib/infinito';

/** Reservar o liberar una unidad; el dueño además cambia nombre, metros y precio. */
export async function POST(req: Request) {
  const j = await req.json().catch(() => ({}));
  const { u, error } = await exigir(j.accion === 'editar');
  if (error) return error;
  const id = String(j.id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Falta la unidad.' }, { status: 400 });
  if (j.accion === 'reservar') {
    const quien = String(j.reserva ?? '').trim();
    if (quien.length < 2) return NextResponse.json({ error: 'Escribí para quién es la reserva.' }, { status: 400 });
    const { data } = await db().from('inf_unidades').update({ estado: 'reservada', reserva: `${quien.slice(0, 160)} · por ${u.nombre}` }).eq('id', id).eq('estado', 'disponible').select('id');
    if (!data?.length) return NextResponse.json({ error: 'Esa unidad ya no está disponible.' }, { status: 409 });
    return NextResponse.json({ ok: true });
  }
  if (j.accion === 'liberar') {
    await db().from('inf_unidades').update({ estado: 'disponible', reserva: '' }).eq('id', id).eq('estado', 'reservada');
    return NextResponse.json({ ok: true });
  }
  if (j.accion === 'editar') {
    const precio = leerMonto(j.precio);
    const m2 = leerMonto(j.m2);
    const cambios: Record<string, unknown> = { precio: precio > 0 ? precio : null, m2: m2 > 0 ? m2 : null, notas: String(j.notas ?? '').slice(0, 300) };
    if (esMoneda(j.moneda)) cambios.moneda = j.moneda;
    const nombre = String(j.nombre ?? '').trim();
    if (nombre) cambios.nombre = nombre.slice(0, 60);
    const { error: err } = await db().from('inf_unidades').update(cambios).eq('id', id);
    if (err) return NextResponse.json({ error: err.code === '23505' ? 'Ya hay otra unidad con ese nombre.' : 'No se pudo guardar.' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'Acción desconocida.' }, { status: 400 });
}

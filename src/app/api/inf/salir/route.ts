import { NextResponse } from 'next/server';
import { borrar, COOKIE_INF } from '@/lib/sesion';

export async function POST() {
  await borrar(COOKIE_INF);
  return NextResponse.json({ ok: true });
}

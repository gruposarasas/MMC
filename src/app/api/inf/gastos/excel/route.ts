import { NextResponse } from 'next/server';
import { usuarioActual, gastos } from '@/lib/infinito-servidor';
import { fecha, hoy } from '@/lib/infinito';

const celda = (v: unknown) => {
  const s = String(v ?? '');
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Todos los gastos en una planilla (punto y coma y BOM: Excel en español la abre con doble clic). */
export async function GET() {
  const u = await usuarioActual();
  if (!u || u.rol !== 'dueno') return new NextResponse('Solo el dueño', { status: 401 });
  const gs = await gastos({ limite: 50000 });
  const filas: unknown[][] = [['N°', 'Fecha', 'Obra', 'Proveedor', 'Qué se pagó', 'Moneda', 'Monto', 'Cargó']];
  for (const g of [...gs].reverse()) filas.push([g.numero, fecha(g.fecha), g.obra, g.proveedor, g.descripcion, g.moneda === 'USD' ? 'Dólares' : 'Pesos', String(g.monto).replace('.', ','), g.cargo]);
  return new NextResponse('﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`Infinito - Gastos al ${fecha(hoy()).replace(/\//g, '-')}.csv`)}`, 'Cache-Control': 'no-store' },
  });
}

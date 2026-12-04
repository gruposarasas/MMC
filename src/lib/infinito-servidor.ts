// Infinito Desarrollos (demo): sesión, permisos y consultas. Solo servidor.
import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cache } from 'react';
import { NextResponse } from 'next/server';
import { redirect } from 'next/navigation';
import { db } from './supabase';
import { leer, COOKIE_INF } from './sesion';
import { hoy, sumarDias, normalizar, type Moneda, type EstadoUnidad } from './infinito';

// ------------------------------------------------------------ claves y sesión
const scrypt = promisify(scryptCb) as (clave: string, sal: Buffer, largo: number) => Promise<Buffer>;

export async function hashClave(clave: string) {
  const sal = randomBytes(16);
  const h = await scrypt(clave, sal, 64);
  return `s1$${sal.toString('base64')}$${h.toString('base64')}`;
}

export async function claveCorrecta(clave: string, guardado: string | null) {
  const [v, sal, h] = (guardado || '').split('$');
  if (v !== 's1' || !sal || !h) return false;
  const esperado = Buffer.from(h, 'base64');
  const calc = await scrypt(clave, Buffer.from(sal, 'base64'), esperado.length);
  return calc.length === esperado.length && timingSafeEqual(calc, esperado);
}

/** Clave nueva de 6 números (fácil de escribir en el celular). */
export const nuevaClave = () => String(randomInt(100000, 1000000));

export type Rol = 'dueno' | 'admin' | 'carga';
export type Usuario = { id: string; nombre: string; rol: Rol };

/** Quién está usando la app (cookie "id:versión de la clave"). Una clave nueva corta la sesión. */
export const usuarioActual = cache(async (): Promise<Usuario | null> => {
  const v = await leer(COOKIE_INF);
  if (!v) return null;
  const [id, version] = v.split(':');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from('inf_usuarios').select('id, nombre, rol, clave_version, activo').eq('id', id).maybeSingle();
  if (!data || !data.activo || String(data.clave_version) !== version) return null;
  return { id: data.id as string, nombre: data.nombre as string, rol: data.rol as Usuario['rol'] };
});

/**
 * Para las rutas de la API: el usuario, o la respuesta de error para devolver.
 * true = solo el dueño. Sin nada = dueño y administración (el rol "carga" solo entra donde se lo nombra).
 */
export async function exigir(permitidos: boolean | Rol[] = false): Promise<{ u: Usuario; error?: undefined } | { u?: undefined; error: NextResponse }> {
  const u = await usuarioActual();
  if (!u) return { error: NextResponse.json({ error: 'Tu sesión venció. Volvé a entrar.' }, { status: 401 }) };
  const roles: Rol[] = permitidos === true ? ['dueno'] : Array.isArray(permitidos) ? permitidos : ['dueno', 'admin'];
  if (!roles.includes(u.rol)) return { error: NextResponse.json({ error: u.rol === 'carga' ? 'Tu usuario solo carga facturas y remitos.' : 'Esto lo puede hacer solo el dueño.' }, { status: 403 }) };
  return { u };
}

export const ROLES: Record<Rol, string> = { dueno: 'Dueño', admin: 'Administración', carga: 'Carga de facturas' };

/** Para las páginas de ventas, cobros y demás: el usuario que solo carga facturas vuelve al inicio. */
export function soloEquipo(u: Usuario) {
  if (u.rol === 'carga') redirect('/infinito');
}

export async function usuarios() {
  const { data } = await db().from('inf_usuarios').select('id, nombre, rol, orden, activo, ultimo_ingreso').order('orden');
  return (data || []) as { id: string; nombre: string; rol: Rol; orden: number; activo: boolean; ultimo_ingreso: string | null }[];
}

// ------------------------------------------------------------ listas
export type Obra = { id: string; nombre: string; direccion: string };
export async function obras(): Promise<Obra[]> {
  const { data } = await db().from('inf_obras').select('id, nombre, direccion').eq('activa', true).order('orden').order('nombre');
  return (data || []) as Obra[];
}

export type Proveedor = { id: string; nombre: string; telefono: string; usos: number };
/** Proveedores, los más usados primero. */
export async function proveedores(): Promise<Proveedor[]> {
  const [{ data: ps }, { data: gs }] = await Promise.all([
    db().from('inf_proveedores').select('id, nombre, telefono').eq('activo', true).order('nombre').limit(2000),
    db().from('inf_gastos').select('proveedor_id').eq('anulado', false).order('created_at', { ascending: false }).limit(3000),
  ]);
  const usos = new Map<string, number>();
  for (const g of gs || []) if (g.proveedor_id) usos.set(g.proveedor_id as string, (usos.get(g.proveedor_id as string) || 0) + 1);
  return ((ps || []) as Omit<Proveedor, 'usos'>[]).map((p) => ({ ...p, usos: usos.get(p.id) || 0 })).sort((a, b) => b.usos - a.usos || a.nombre.localeCompare(b.nombre));
}

/** Busca el proveedor por nombre (sin mayúsculas ni acentos) o lo crea. */
export async function proveedorPorNombre(nombre: string) {
  const limpio = nombre.trim().replace(/\s+/g, ' ').slice(0, 80);
  const norma = normalizar(limpio);
  if (norma.length < 2) throw new Error('Escribí el nombre del proveedor.');
  const { data: ya } = await db().from('inf_proveedores').select('id').eq('norma', norma).maybeSingle();
  if (ya) return ya.id as string;
  const { data, error } = await db().from('inf_proveedores').insert({ nombre: limpio, norma }).select('id').single();
  if (error?.code === '23505') {
    const { data: otro } = await db().from('inf_proveedores').select('id').eq('norma', norma).single();
    return otro!.id as string;
  }
  if (error) throw error;
  return data.id as string;
}

// ------------------------------------------------------------ gastos
export type Gasto = {
  id: string; numero: number; obra_id: string; proveedor_id: string | null; fecha: string; descripcion: string; moneda: Moneda; monto: number | null;
  documento: 'factura' | 'remito' | 'gasto'; pagado: boolean; pagado_el: string | null; medio: 'efectivo' | 'transferencia' | 'cheque' | null;
  foto: string | null; foto_tipo: string | null; anulado: boolean; anulado_motivo: string; created_at: string; cargado_por: string | null;
  proveedor: string; obra: string; cargo: string; pago: string;
};
const COLS_GASTO = 'id, numero, obra_id, proveedor_id, fecha, descripcion, moneda, monto, documento, pagado, pagado_el, medio, foto, foto_tipo, anulado, anulado_motivo, created_at, cargado_por, inf_proveedores(nombre), inf_obras(nombre), carga:inf_usuarios!inf_gastos_cargado_por_fkey(nombre), paga:inf_usuarios!inf_gastos_pagado_por_fkey(nombre)';

function armarGasto(g: Record<string, unknown>): Gasto {
  const n = (k: string) => (g[k] as { nombre: string } | null)?.nombre ?? '';
  return { ...(g as unknown as Gasto), monto: g.monto == null ? null : Number(g.monto), proveedor: n('inf_proveedores'), obra: n('inf_obras'), cargo: n('carga'), pago: n('paga') };
}

/** Gastos vigentes (los anulados no), del más nuevo al más viejo. */
export async function gastos(f: { obra?: string; proveedor?: string; desde?: string; hasta?: string; limite?: number; cargadoPor?: string; pagado?: boolean; porPago?: boolean } = {}) {
  let q = db().from('inf_gastos').select(COLS_GASTO).eq('anulado', false);
  if (f.obra) q = q.eq('obra_id', f.obra);
  if (f.proveedor) q = q.eq('proveedor_id', f.proveedor);
  if (f.cargadoPor) q = q.eq('cargado_por', f.cargadoPor);
  if (f.pagado !== undefined) q = q.eq('pagado', f.pagado);
  if (f.desde) q = q.gte('fecha', f.desde);
  if (f.hasta) q = q.lte('fecha', f.hasta);
  if (f.porPago) q = q.order('pagado_el', { ascending: false, nullsFirst: false });
  const { data, error } = await q.order('fecha', { ascending: false }).order('created_at', { ascending: false }).limit(f.limite ?? 500);
  if (error) throw error;
  return (data || []).map(armarGasto);
}

export async function gastoPorId(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from('inf_gastos').select(COLS_GASTO).eq('id', id).maybeSingle();
  return data ? armarGasto(data) : null;
}

// ------------------------------------------------------------ fotos de comprobantes (bucket privado)
function tipoArchivo(buf: Buffer) {
  if (buf.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}
const EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function subirFoto(archivo: File) {
  if (archivo.size > 10 * 1024 * 1024) throw new Error('La foto pesa más de 10 MB.');
  const buf = Buffer.from(await archivo.arrayBuffer());
  const tipo = tipoArchivo(buf);
  if (!tipo) throw new Error('El comprobante tiene que ser una foto (JPG o PNG) o un PDF.');
  const path = `gastos/${hoy().slice(0, 7)}/${randomBytes(12).toString('hex')}.${EXT[tipo]}`;
  const { error } = await db().storage.from('infinito').upload(path, buf, { contentType: tipo, upsert: false });
  if (error) throw new Error('No se pudo subir la foto. Probá de nuevo.');
  return { path, tipo };
}

export async function linkFoto(path: string) {
  const { data } = await db().storage.from('infinito').createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}

// ------------------------------------------------------------ unidades y ventas
export type Unidad = { id: string; obra_id: string; tipo: string; numero: number; nombre: string; m2: number | null; precio: number | null; moneda: Moneda; estado: EstadoUnidad; reserva: string; notas: string };
export async function unidades(obraId: string): Promise<Unidad[]> {
  const { data, error } = await db().from('inf_unidades').select('id, obra_id, tipo, numero, nombre, m2, precio, moneda, estado, reserva, notas').eq('obra_id', obraId).order('tipo').order('numero').limit(2000);
  if (error) throw error;
  return ((data || []) as Unidad[]).map((u) => ({ ...u, m2: u.m2 == null ? null : Number(u.m2), precio: u.precio == null ? null : Number(u.precio) }));
}
export async function unidadPorId(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from('inf_unidades').select('id, obra_id, tipo, numero, nombre, m2, precio, moneda, estado, reserva, notas, inf_obras(nombre)').eq('id', id).maybeSingle();
  if (!data) return null;
  return { ...(data as unknown as Unidad), m2: data.m2 == null ? null : Number(data.m2), precio: data.precio == null ? null : Number(data.precio), obra: (data.inf_obras as unknown as { nombre: string } | null)?.nombre ?? '' };
}

export type Venta = {
  id: string; numero: number; unidad_id: string; comprador: string; documento: string; telefono: string; fecha: string; moneda: Moneda;
  precio: number; anticipo: number; cuotas: number; interes: number; interes_tipo: 'mensual' | 'total'; total: number; primer_vencimiento: string | null;
  notas: string; anulada: boolean; cargo: string; unidad: string; obra_id: string;
};
const COLS_VENTA = 'id, numero, unidad_id, comprador, documento, telefono, fecha, moneda, precio, anticipo, cuotas, interes, interes_tipo, total, primer_vencimiento, notas, anulada, inf_usuarios(nombre), inf_unidades(nombre, obra_id)';
function armarVenta(v: Record<string, unknown>): Venta {
  const u = v.inf_unidades as { nombre: string; obra_id: string } | null;
  return {
    ...(v as unknown as Venta), precio: Number(v.precio), anticipo: Number(v.anticipo), interes: Number(v.interes), total: Number(v.total),
    cargo: (v.inf_usuarios as { nombre: string } | null)?.nombre ?? '', unidad: u?.nombre ?? '', obra_id: u?.obra_id ?? '',
  };
}
export async function ventaDeUnidad(unidadId: string) {
  const { data } = await db().from('inf_ventas').select(COLS_VENTA).eq('unidad_id', unidadId).eq('anulada', false).maybeSingle();
  return data ? armarVenta(data) : null;
}
export async function ventaPorId(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from('inf_ventas').select(COLS_VENTA).eq('id', id).maybeSingle();
  return data ? armarVenta(data) : null;
}
export async function ventas() {
  const { data, error } = await db().from('inf_ventas').select(COLS_VENTA).eq('anulada', false).order('fecha', { ascending: false }).limit(2000);
  if (error) throw error;
  return (data || []).map(armarVenta);
}

export type Cuota = { id: string; venta_id: string; numero: number; vence: string; monto: number; cobrado: number };
export async function cuotasDe(ventaId: string): Promise<Cuota[]> {
  const { data } = await db().from('inf_cuotas').select('id, venta_id, numero, vence, monto, cobrado').eq('venta_id', ventaId).order('numero');
  return ((data || []) as Cuota[]).map((c) => ({ ...c, monto: Number(c.monto), cobrado: Number(c.cobrado) }));
}

export type Cobro = {
  id: string; numero: number; venta_id: string; fecha: string; monto: number; moneda: Moneda; cotizacion: number | null; aplicado: number;
  medio: 'efectivo' | 'transferencia' | 'cheque'; cheque_numero: string; cheque_banco: string; cheque_fecha: string | null;
  cheque_estado: 'en_cartera' | 'depositado' | 'rechazado' | null; notas: string; anulado: boolean; anulado_motivo: string; created_at: string;
  cargo: string; comprador: string; unidad: string; unidad_id: string; moneda_venta: Moneda;
};
const COLS_COBRO = 'id, numero, venta_id, fecha, monto, moneda, cotizacion, aplicado, medio, cheque_numero, cheque_banco, cheque_fecha, cheque_estado, notas, anulado, anulado_motivo, created_at, inf_usuarios!inf_cobros_cargado_por_fkey(nombre), inf_ventas(comprador, moneda, unidad_id, inf_unidades(nombre))';
function armarCobro(c: Record<string, unknown>): Cobro {
  const v = c.inf_ventas as { comprador: string; moneda: Moneda; unidad_id: string; inf_unidades: { nombre: string } | null } | null;
  return {
    ...(c as unknown as Cobro), monto: Number(c.monto), aplicado: Number(c.aplicado), cotizacion: c.cotizacion == null ? null : Number(c.cotizacion),
    cargo: (c.inf_usuarios as { nombre: string } | null)?.nombre ?? '', comprador: v?.comprador ?? '', unidad: v?.inf_unidades?.nombre ?? '',
    unidad_id: v?.unidad_id ?? '', moneda_venta: v?.moneda ?? 'USD',
  };
}
export async function cobrosDe(ventaId: string) {
  const { data } = await db().from('inf_cobros').select(COLS_COBRO).eq('venta_id', ventaId).order('fecha', { ascending: false }).order('created_at', { ascending: false });
  return (data || []).map(armarCobro);
}
export async function chequesEnCartera() {
  const { data } = await db().from('inf_cobros').select(COLS_COBRO).eq('medio', 'cheque').eq('cheque_estado', 'en_cartera').eq('anulado', false).order('cheque_fecha').limit(500);
  return (data || []).map(armarCobro);
}
export async function ultimosCobros(limite = 20) {
  const { data } = await db().from('inf_cobros').select(COLS_COBRO).eq('anulado', false).order('created_at', { ascending: false }).limit(limite);
  return (data || []).map(armarCobro);
}

/** Cuotas que vencieron sin pagarse del todo y las que vencen en los próximos días, con su venta. */
export async function cuotasPendientes(dias = 30) {
  const limite = sumarDias(hoy(), dias);
  const { data } = await db().from('inf_cuotas').select('id, venta_id, numero, vence, monto, cobrado, inf_ventas!inner(comprador, telefono, moneda, anulada, unidad_id, inf_unidades(nombre))')
    .lte('vence', limite).eq('inf_ventas.anulada', false).order('vence').limit(2000);
  return ((data || []) as Record<string, unknown>[])
    .map((c) => {
      const v = c.inf_ventas as { comprador: string; telefono: string; moneda: Moneda; unidad_id: string; inf_unidades: { nombre: string } | null };
      return { id: c.id as string, venta_id: c.venta_id as string, numero: c.numero as number, vence: c.vence as string, monto: Number(c.monto), cobrado: Number(c.cobrado), comprador: v.comprador, telefono: v.telefono, moneda: v.moneda, unidad: v.inf_unidades?.nombre ?? '', unidad_id: v.unidad_id };
    })
    .filter((c) => c.cobrado < c.monto);
}

// ------------------------------------------------------------ resumen para el dueño
type PorMoneda = Record<Moneda, number>;
const cero = (): PorMoneda => ({ ARS: 0, USD: 0 });

export async function resumen(obraId: string) {
  const [gs, us, vs, { data: cuotas }, { data: cobros }] = await Promise.all([
    gastos({ obra: obraId, limite: 20000 }),
    unidades(obraId),
    ventas(),
    db().from('inf_cuotas').select('venta_id, vence, monto, cobrado, inf_ventas!inner(moneda, anulada, inf_unidades!inner(obra_id))').eq('inf_ventas.anulada', false).eq('inf_ventas.inf_unidades.obra_id', obraId).limit(20000),
    db().from('inf_cobros').select('aplicado, monto, moneda, medio, cheque_estado, cheque_fecha, inf_ventas!inner(moneda, inf_unidades!inner(obra_id))').eq('anulado', false).eq('inf_ventas.inf_unidades.obra_id', obraId).limit(20000),
  ]);
  // Gastos pagados (por la fecha en que se pagaron): este mes, total, por mes (últimos 12) y por proveedor.
  // Lo que falta pagar va aparte, en rojo.
  const h = hoy();
  const mes = h.slice(0, 7);
  const esteMes = cero(), pagado = cero(), aPagar = cero();
  let sinMonto = 0, pendientes = 0, pagados = 0;
  const porMes = new Map<string, PorMoneda>();
  const porProveedor = new Map<string, { id: string; nombre: string; cantidad: number; monto: PorMoneda }>();
  for (const g of gs) {
    if (!g.pagado) {
      pendientes++;
      if (g.monto == null) sinMonto++;
      else aPagar[g.moneda] += g.monto;
      continue;
    }
    if (g.monto == null) continue;
    pagados++;
    const cuando = g.pagado_el ?? g.fecha;
    pagado[g.moneda] += g.monto;
    if (cuando.startsWith(mes)) esteMes[g.moneda] += g.monto;
    const m = cuando.slice(0, 7);
    if (!porMes.has(m)) porMes.set(m, cero());
    porMes.get(m)![g.moneda] += g.monto;
    const pid = g.proveedor_id ?? 'sin';
    if (!porProveedor.has(pid)) porProveedor.set(pid, { id: pid, nombre: g.proveedor || 'Sin proveedor', cantidad: 0, monto: cero() });
    const p = porProveedor.get(pid)!;
    p.cantidad++;
    p.monto[g.moneda] += g.monto;
  }
  const meses: string[] = [];
  for (let [a, m] = mes.split('-').map(Number), k = 0; k < 12; k++) {
    meses.unshift(`${a}-${String(m).padStart(2, '0')}`);
    if (--m === 0) { m = 12; a--; }
  }
  const gastosPorMes = meses.map((m) => ({ mes: m, monto: porMes.get(m) ?? cero() })).filter((x, i, xs) => x.monto.ARS || x.monto.USD || xs.slice(0, i).some((y) => y.monto.ARS || y.monto.USD));
  const gastosPorProveedor = [...porProveedor.values()].sort((a, b) => b.monto.ARS + b.monto.USD * 1000 - (a.monto.ARS + a.monto.USD * 1000));

  const deObra = vs.filter((v) => v.obra_id === obraId);
  const vendido = cero();
  for (const v of deObra) vendido[v.moneda] += v.total;
  const cobrado = cero(), porCobrar = cero(), vencido = cero();
  for (const q of (cuotas || []) as unknown as { vence: string; monto: number; cobrado: number; inf_ventas: { moneda: Moneda } }[]) {
    const m = q.inf_ventas.moneda;
    cobrado[m] += Number(q.cobrado);
    porCobrar[m] += Number(q.monto) - Number(q.cobrado);
    if (q.vence < h) vencido[m] += Number(q.monto) - Number(q.cobrado);
  }
  const cartera = cero();
  for (const c of (cobros || []) as unknown as { monto: number; moneda: Moneda; medio: string; cheque_estado: string | null }[]) if (c.medio === 'cheque' && c.cheque_estado === 'en_cartera') cartera[c.moneda] += Number(c.monto);
  const estados = { disponible: 0, reservada: 0, vendida: 0 } as Record<EstadoUnidad, number>;
  for (const u of us) estados[u.estado]++;
  return { gastos: { esteMes, pagado, aPagar, pendientes, pagados, sinMonto, porMes: gastosPorMes, porProveedor: gastosPorProveedor }, vendido, cobrado, porCobrar, vencido, cartera, estados, unidades: us.length, ventas: deObra.length };
}

/** Avisos de la pantalla de inicio. */
export async function avisos() {
  const h = hoy();
  const [pend, cheques, aPagar] = await Promise.all([
    cuotasPendientes(7),
    chequesEnCartera(),
    db().from('inf_gastos').select('id', { count: 'exact', head: true }).eq('anulado', false).eq('pagado', false),
  ]);
  return {
    aPagar: aPagar.count ?? 0,
    vencidas: pend.filter((c) => c.vence < h).length,
    vencenPronto: pend.filter((c) => c.vence >= h).length,
    chequesSemana: cheques.filter((c) => (c.cheque_fecha ?? '') <= sumarDias(h, 7)).length,
  };
}

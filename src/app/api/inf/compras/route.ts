import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir, obras, proveedorPorNombre, subirFoto } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto, hoy } from '@/lib/infinito';

const TIPOS = ['materiales', 'mano_obra', 'otros'];
const PAGOS = ['a_pagar', 'efectivo', 'transferencia', 'cheque'];
const ID = /^[0-9a-f-]{36}$/i;
const mal = (error: string) => NextResponse.json({ error }, { status: 400 });

/**
 * Carga una factura, un remito o un pago de mano de obra (con la foto del comprobante, si hay).
 * Llega como formulario (FormData) para poder mandar la foto.
 */
export async function POST(req: Request) {
  const { u, error } = await exigir();
  if (error) return error;
  const f = await req.formData().catch(() => null);
  if (!f) return mal('Faltan datos.');
  const s = (k: string) => String(f.get(k) ?? '').trim();

  const documento = s('documento');
  if (!['factura', 'remito', 'pago'].includes(documento)) return mal('Elegí qué querés cargar.');
  const os = await obras();
  const obra = os.length === 1 ? os[0].id : s('obra');
  if (!os.some((o) => o.id === obra)) return mal('Elegí la obra.');
  const tipo = documento === 'pago' ? 'mano_obra' : s('tipo');
  if (!TIPOS.includes(tipo)) return mal('Elegí si es material, mano de obra u otro gasto.');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s('fecha')) && s('fecha') <= hoy() ? s('fecha') : hoy();

  const fila: Record<string, unknown> = {
    obra_id: obra, tipo, documento, fecha, cargado_por: u.id,
    comprobante: s('comprobante').slice(0, 40), detalle: s('detalle').slice(0, 300),
  };

  // Quién: proveedor (factura y remito) o persona del equipo (pago).
  if (documento === 'pago') {
    if (!ID.test(s('persona'))) return mal('Elegí a quién le pagás.');
    const { data: p } = await db().from('inf_personal').select('id').eq('id', s('persona')).maybeSingle();
    if (!p) return mal('Esa persona no está en la lista.');
    fila.persona_id = p.id;
    const dias = leerMonto(s('dias'));
    if (dias > 0) fila.dias = Math.min(dias, 9999);
  } else {
    try {
      if (ID.test(s('proveedor'))) fila.proveedor_id = s('proveedor');
      else if (s('proveedorNuevo')) fila.proveedor_id = await proveedorPorNombre(s('proveedorNuevo'));
      else return mal('Elegí el proveedor.');
    } catch (e) {
      return mal((e as Error).message);
    }
  }

  // Plata: el remito no lleva; la factura y el pago sí, con la moneda y cómo se pagó.
  if (documento === 'remito') {
    if (!fila.detalle) return mal('Anotá qué llegó.');
  } else {
    const monto = leerMonto(s('monto'));
    if (!(monto > 0) || monto > 1e13) return mal('Escribí el monto.');
    const moneda = s('moneda');
    if (!esMoneda(moneda)) return mal('Elegí si es en pesos o en dólares.');
    const pago = s('pago');
    if (!PAGOS.includes(pago) || (documento === 'pago' && pago === 'a_pagar')) return mal('Elegí cómo se pagó.');
    Object.assign(fila, { monto, moneda, pago, pagado: pago !== 'a_pagar', pagado_el: pago !== 'a_pagar' ? fecha : null });
    if (pago === 'cheque') {
      if (!s('chequeNumero') || !/^\d{4}-\d{2}-\d{2}$/.test(s('chequeFecha'))) return mal('Completá el número y la fecha del cheque.');
      Object.assign(fila, { cheque_numero: s('chequeNumero').slice(0, 30), cheque_banco: s('chequeBanco').slice(0, 60), cheque_fecha: s('chequeFecha') });
    }
  }

  const foto = f.get('foto');
  if (foto instanceof File && foto.size > 0) {
    try {
      const r = await subirFoto(foto);
      fila.foto = r.path;
      fila.foto_tipo = r.tipo;
    } catch (e) {
      return mal((e as Error).message);
    }
  }

  const { data, error: err } = await db().from('inf_compras').insert(fila).select('id, numero').single();
  if (err) {
    console.error('[infinito] compra', err.message);
    return NextResponse.json({ error: 'No se pudo guardar. Probá de nuevo.' }, { status: 500 });
  }
  // Factura que corresponde a remitos ya cargados: se unen.
  const remitos = f.getAll('remitos').map(String).filter((x) => ID.test(x));
  if (documento === 'factura' && remitos.length)
    await db().from('inf_compras').update({ factura_id: data.id }).in('id', remitos).eq('documento', 'remito').eq('proveedor_id', fila.proveedor_id as string).is('factura_id', null);
  return NextResponse.json({ ok: true, id: data.id, numero: data.numero });
}

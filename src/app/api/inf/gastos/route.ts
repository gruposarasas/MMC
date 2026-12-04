import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir, obras, proveedorPorNombre, subirFoto } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto, hoy } from '@/lib/infinito';

const mal = (error: string) => NextResponse.json({ error }, { status: 400 });

/**
 * Carga un gasto: proveedor (de la lista o nuevo), qué se pagó, fecha, monto y, si hay, la foto del comprobante.
 * El usuario de carga (Diego) solo manda facturas y remitos: con la foto alcanza, y siempre quedan "para pagar".
 * Dueño y administración eligen si ya está pagado o si queda para pagar.
 */
export async function POST(req: Request) {
  const { u, error } = await exigir(['dueno', 'admin', 'carga']);
  if (error) return error;
  const f = await req.formData().catch(() => null);
  if (!f) return mal('Faltan datos.');
  const s = (k: string) => String(f.get(k) ?? '').trim();
  const carga = u.rol === 'carga';

  const os = await obras();
  const obra = os.length === 1 ? os[0].id : s('obra');
  if (!os.some((o) => o.id === obra)) return mal('Elegí la obra.');
  const documento = carga ? s('documento') : 'gasto';
  if (!['factura', 'remito', 'gasto'].includes(documento)) return mal('Elegí si es factura o remito.');
  const pagado = !carga && s('estado') !== 'a_pagar';
  const moneda = s('moneda') || 'ARS';
  if (!esMoneda(moneda)) return mal('Elegí si es en pesos o en dólares.');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s('fecha')) && s('fecha') <= hoy() ? s('fecha') : hoy();
  const f0 = f.get('foto');
  const foto = f0 instanceof File && f0.size > 0 ? f0 : null;
  const hayFoto = !!foto;

  const montoTxt = s('monto');
  const monto = montoTxt ? leerMonto(montoTxt) : null;
  if (monto !== null && (!(monto > 0) || monto > 1e13)) return mal('Revisá el monto.');
  if (monto === null && !(carga && hayFoto)) return mal(carga ? 'Sacale una foto o completá proveedor y monto.' : 'Escribí el monto.');

  let proveedor: string | null = null;
  try {
    if (/^[0-9a-f-]{36}$/i.test(s('proveedor'))) {
      const { data } = await db().from('inf_proveedores').select('id').eq('id', s('proveedor')).maybeSingle();
      if (!data) return mal('Ese proveedor no está en la lista.');
      proveedor = data.id as string;
    } else if (s('proveedorNuevo')) proveedor = await proveedorPorNombre(s('proveedorNuevo'));
    else if (!(carga && hayFoto)) return mal(carga ? 'Sacale una foto o escribí el proveedor.' : 'Elegí o escribí el proveedor.');
  } catch (e) {
    return mal((e as Error).message);
  }

  const fila: Record<string, unknown> = {
    obra_id: obra, proveedor_id: proveedor, fecha, monto, moneda, documento, descripcion: s('descripcion').slice(0, 300), cargado_por: u.id,
    pagado, pagado_el: pagado ? fecha : null, pagado_por: pagado ? u.id : null,
  };
  if (foto) {
    try {
      const r = await subirFoto(foto);
      fila.foto = r.path;
      fila.foto_tipo = r.tipo;
    } catch (e) {
      return mal((e as Error).message);
    }
  }
  const { data, error: err } = await db().from('inf_gastos').insert(fila).select('id, numero').single();
  if (err) {
    console.error('[infinito] gasto', err.message);
    return NextResponse.json({ error: 'No se pudo guardar. Probá de nuevo.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id: data.id, numero: data.numero });
}

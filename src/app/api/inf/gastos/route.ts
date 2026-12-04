import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { exigir, obras, proveedorPorNombre, subirFoto } from '@/lib/infinito-servidor';
import { esMoneda, leerMonto, hoy } from '@/lib/infinito';

const mal = (error: string) => NextResponse.json({ error }, { status: 400 });

/** Carga un gasto: proveedor (de la lista o nuevo), qué se pagó, fecha, monto y, si hay, la foto del comprobante. */
export async function POST(req: Request) {
  const { u, error } = await exigir();
  if (error) return error;
  const f = await req.formData().catch(() => null);
  if (!f) return mal('Faltan datos.');
  const s = (k: string) => String(f.get(k) ?? '').trim();

  const os = await obras();
  const obra = os.length === 1 ? os[0].id : s('obra');
  if (!os.some((o) => o.id === obra)) return mal('Elegí la obra.');
  const monto = leerMonto(s('monto'));
  if (!(monto > 0) || monto > 1e13) return mal('Escribí el monto.');
  const moneda = s('moneda');
  if (!esMoneda(moneda)) return mal('Elegí si es en pesos o en dólares.');
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(s('fecha')) && s('fecha') <= hoy() ? s('fecha') : hoy();

  let proveedor = '';
  try {
    if (/^[0-9a-f-]{36}$/i.test(s('proveedor'))) {
      const { data } = await db().from('inf_proveedores').select('id').eq('id', s('proveedor')).maybeSingle();
      if (!data) return mal('Ese proveedor no está en la lista.');
      proveedor = data.id as string;
    } else if (s('proveedorNuevo')) proveedor = await proveedorPorNombre(s('proveedorNuevo'));
    else return mal('Elegí o escribí el proveedor.');
  } catch (e) {
    return mal((e as Error).message);
  }

  const fila: Record<string, unknown> = { obra_id: obra, proveedor_id: proveedor, fecha, monto, moneda, descripcion: s('descripcion').slice(0, 300), cargado_por: u.id };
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
  const { data, error: err } = await db().from('inf_gastos').insert(fila).select('id, numero').single();
  if (err) {
    console.error('[infinito] gasto', err.message);
    return NextResponse.json({ error: 'No se pudo guardar. Probá de nuevo.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id: data.id, numero: data.numero });
}

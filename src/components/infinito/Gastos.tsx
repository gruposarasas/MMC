'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { plata, leerMonto, hoy, sumarDias, normalizar, type Moneda } from '@/lib/infinito';
import { toast } from '../Toast';
import { enviar, Opciones, Listo, CampoPlata } from './Comun';
import { Icono } from './Iconos';

/** Achica la foto en el celular antes de subirla (1800 px, JPEG): sube rápido aunque la señal sea mala. */
async function achicar(f: File): Promise<Blob> {
  if (!f.type.startsWith('image/') || f.type === 'image/gif') return f;
  try {
    const img = await createImageBitmap(f);
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b || f), 'image/jpeg', 0.82));
  } catch {
    return f;
  }
}

type Foto = { blob: Blob; url: string; nombre: string };

/**
 * Cargar un gasto en una sola pantalla: proveedor, qué se pagó, fecha y monto (y la foto, si hay).
 * Queda guardado y se suma solo en el Resumen.
 */
export function CargarGasto({ obras, proveedores }: { obras: { id: string; nombre: string }[]; proveedores: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const [obra, setObra] = useState(obras.length === 1 ? obras[0].id : '');
  const [prov, setProv] = useState<{ id?: string; nombre: string } | null>(null);
  const [busca, setBusca] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [monto, setMonto] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('ARS');
  const [foto, setFoto] = useState<Foto | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<{ proveedor: string; monto: number; moneda: Moneda } | null>(null);

  const sugeridos = useMemo(() => {
    const q = normalizar(busca);
    return (q ? proveedores.filter((p) => normalizar(p.nombre).includes(q)) : proveedores).slice(0, 6);
  }, [busca, proveedores]);
  const exacto = proveedores.find((p) => normalizar(p.nombre) === normalizar(busca));
  const listoParaGuardar = !!prov && leerMonto(monto) > 0 && !!obra && !!fecha;

  if (listo)
    return <Listo titulo="¡Gasto guardado!" detalle={<p>{listo.proveedor} · {plata(listo.monto, listo.moneda)}<br /><small>Ya se sumó al Resumen.</small></p>}
      botones={[{ t: 'Cargar otro gasto', onClick: () => window.location.reload() }, { t: 'Ver los gastos', href: '/infinito/gastos', linea: true }]} />;

  const guardar = async () => {
    if (!prov) return toast('Elegí o escribí el proveedor.');
    if (!(leerMonto(monto) > 0)) return toast('Escribí el monto.');
    const f = new FormData();
    f.set('obra', obra);
    if (prov.id) f.set('proveedor', prov.id); else f.set('proveedorNuevo', prov.nombre);
    f.set('descripcion', descripcion);
    f.set('fecha', fecha);
    f.set('monto', monto);
    f.set('moneda', moneda);
    if (foto) f.set('foto', foto.blob, foto.blob.type === 'application/pdf' ? 'comprobante.pdf' : 'comprobante.jpg');
    setEnviando(true);
    const r = await enviar('/api/inf/gastos', f);
    setEnviando(false);
    if (r) { setListo({ proveedor: prov.nombre, monto: leerMonto(monto), moneda }); router.refresh(); }
  };

  return (
    <form className="inf-form" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
      {obras.length > 1 && (
        <div className="inf-campo"><span className="inf-label">Obra</span>
          <Opciones opciones={obras.map((o) => ({ v: o.id, t: o.nombre, i: 'obra' as const }))} valor={obra} onElegir={setObra} />
        </div>
      )}

      <div className="inf-campo">
        <label htmlFor="gProv">Proveedor</label>
        {prov ? (
          <div className="inf-elegido">
            <span className="inf-opcion-i"><Icono n="persona" /></span>
            <span className="inf-opcion-t">{prov.nombre}{!prov.id && <small>Proveedor nuevo</small>}</span>
            <button type="button" className="inf-link" onClick={() => { setProv(null); setBusca(''); }}>Cambiar</button>
          </div>
        ) : (
          <>
            <input id="gProv" className="inf-input" autoComplete="off" placeholder="Buscar o escribir el nombre" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <div className="inf-sugeridos">
              {sugeridos.map((p) => <button key={p.id} type="button" className="inf-chip" onClick={() => setProv(p)}>{p.nombre}</button>)}
              {busca.trim().length >= 2 && !exacto && (
                <button type="button" className="inf-chip nuevo" onClick={() => setProv({ nombre: busca.trim().replace(/\s+/g, ' ') })}><Icono n="mas" />Agregar «{busca.trim()}»</button>
              )}
              {exacto && <button type="button" className="inf-chip" onClick={() => setProv(exacto)}>{exacto.nombre}</button>}
            </div>
          </>
        )}
      </div>

      <label className="inf-campo">Qué se pagó <small>(descripción o información)</small>
        <textarea className="inf-input" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value.slice(0, 300))} placeholder="Ej.: 40 bolsas de cemento · jornales de la semana · flete" />
      </label>

      <div className="inf-campo">
        <label htmlFor="gFecha">Fecha</label>
        <div className="inf-fecha">
          <button type="button" className={`inf-chip${fecha === hoy() ? ' on' : ''}`} onClick={() => setFecha(hoy())}>Hoy</button>
          <button type="button" className={`inf-chip${fecha === sumarDias(hoy(), -1) ? ' on' : ''}`} onClick={() => setFecha(sumarDias(hoy(), -1))}>Ayer</button>
          <input id="gFecha" className="inf-input" type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value || hoy())} />
        </div>
      </div>

      <div className="inf-campo">
        <span className="inf-label">Monto</span>
        <Opciones columnas={2} opciones={[{ v: 'ARS', t: 'Pesos', b: '$' }, { v: 'USD', t: 'Dólares', b: 'US$' }]} valor={moneda} onElegir={(v) => setMoneda(v as Moneda)} />
        <CampoPlata valor={monto} onCambio={setMonto} moneda={moneda} />
      </div>

      <div className="inf-campo">
        <span className="inf-label">Foto del comprobante <small>(opcional)</small></span>
        {foto ? (
          <div className="inf-elegido">
            {foto.blob.type === 'application/pdf'
              ? <span className="inf-opcion-i"><Icono n="documento" /></span>
              // eslint-disable-next-line @next/next/no-img-element
              : <img className="inf-miniatura" src={foto.url} alt="Foto del comprobante" />}
            <span className="inf-opcion-t">{foto.blob.type === 'application/pdf' ? foto.nombre : 'Foto lista'}</span>
            <button type="button" className="inf-link" onClick={() => setFoto(null)}>Sacar</button>
          </div>
        ) : (
          <label className="inf-adjuntar">
            <Icono n="camara" />Sacar o elegir una foto
            <input type="file" accept="image/*,application/pdf" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const blob = await achicar(f);
              if (blob.size > 10 * 1024 * 1024) return toast('La foto pesa demasiado. Probá con otra.');
              setFoto({ blob, url: URL.createObjectURL(blob), nombre: f.name });
            }} />
          </label>
        )}
      </div>

      <button type="submit" className="inf-btn" disabled={enviando || !listoParaGuardar}>
        {enviando ? 'Guardando…' : listoParaGuardar ? `Guardar gasto de ${plata(leerMonto(monto), moneda)}` : 'Guardar gasto'}
      </button>
    </form>
  );
}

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
type Prov = { id?: string; nombre: string };
export type Documento = 'factura' | 'remito';
const NOMBRE_DOC: Record<Documento, string> = { factura: 'factura', remito: 'remito' };

/** Elegir el proveedor: los más usados como botones, buscar por nombre o agregar uno nuevo. */
function ElegirProveedor({ proveedores, prov, setProv, id }: { proveedores: { id: string; nombre: string }[]; prov: Prov | null; setProv: (p: Prov | null) => void; id: string }) {
  const [busca, setBusca] = useState('');
  const sugeridos = useMemo(() => {
    const q = normalizar(busca);
    return (q ? proveedores.filter((p) => normalizar(p.nombre).includes(q)) : proveedores).slice(0, 6);
  }, [busca, proveedores]);
  const exacto = proveedores.find((p) => normalizar(p.nombre) === normalizar(busca));
  if (prov)
    return (
      <div className="inf-elegido">
        <span className="inf-opcion-i"><Icono n="persona" /></span>
        <span className="inf-opcion-t">{prov.nombre}{!prov.id && <small>Proveedor nuevo</small>}</span>
        <button type="button" className="inf-link" onClick={() => { setProv(null); setBusca(''); }}>Cambiar</button>
      </div>
    );
  return (
    <>
      <input id={id} className="inf-input" autoComplete="off" placeholder="Buscar o escribir el nombre" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <div className="inf-sugeridos">
        {sugeridos.map((p) => <button key={p.id} type="button" className="inf-chip" onClick={() => setProv(p)}>{p.nombre}</button>)}
        {busca.trim().length >= 2 && !exacto && (
          <button type="button" className="inf-chip nuevo" onClick={() => setProv({ nombre: busca.trim().replace(/\s+/g, ' ') })}><Icono n="mas" />Agregar «{busca.trim()}»</button>
        )}
        {exacto && !sugeridos.includes(exacto) && <button type="button" className="inf-chip" onClick={() => setProv(exacto)}>{exacto.nombre}</button>}
      </div>
    </>
  );
}

/** Foto del comprobante: sacarla con la cámara o elegirla (se achica antes de subir). */
function FotoComprobante({ foto, setFoto, grande, texto }: { foto: Foto | null; setFoto: (f: Foto | null) => void; grande?: boolean; texto: string }) {
  if (foto)
    return (
      <div className="inf-elegido">
        {foto.blob.type === 'application/pdf'
          ? <span className="inf-opcion-i"><Icono n="documento" /></span>
          // eslint-disable-next-line @next/next/no-img-element
          : <img className="inf-miniatura" src={foto.url} alt="Foto del comprobante" />}
        <span className="inf-opcion-t">{foto.blob.type === 'application/pdf' ? foto.nombre : 'Foto lista'}</span>
        <button type="button" className="inf-link" onClick={() => setFoto(null)}>Sacar</button>
      </div>
    );
  const elegir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const blob = await achicar(f);
    if (blob.size > 10 * 1024 * 1024) return toast('La foto pesa demasiado. Probá con otra.');
    setFoto({ blob, url: URL.createObjectURL(blob), nombre: f.name });
  };
  return grande ? (
    <label className="inf-camara">
      <span className="inf-camara-i"><Icono n="camara" /></span>
      <b>{texto}</b>
      <small>Con la foto alcanza: los datos de abajo son opcionales.</small>
      <input type="file" accept="image/*,application/pdf" onChange={elegir} />
    </label>
  ) : (
    <label className="inf-adjuntar">
      <Icono n="camara" />{texto}
      <input type="file" accept="image/*,application/pdf" onChange={elegir} />
    </label>
  );
}

/**
 * Cargar un gasto en una sola pantalla.
 *  · Dueño y administración: proveedor, qué se pagó, fecha, monto, si ya está pagado y la foto (opcional).
 *  · Carga de facturas (Diego): factura o remito, con foto o a mano. Siempre queda "para pagar" en la lista del dueño.
 */
export function CargarGasto({ obras, proveedores, carga, documento: docInicial = 'factura', dueno = 'el dueño' }: {
  obras: { id: string; nombre: string }[]; proveedores: { id: string; nombre: string }[]; carga?: boolean; documento?: Documento; dueno?: string;
}) {
  const router = useRouter();
  const [obra, setObra] = useState(obras.length === 1 ? obras[0].id : '');
  const [documento, setDocumento] = useState<Documento>(docInicial);
  const [prov, setProv] = useState<Prov | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [monto, setMonto] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('ARS');
  const [estado, setEstado] = useState<'pagado' | 'a_pagar'>('pagado');
  const [foto, setFoto] = useState<Foto | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<{ texto: string; detalle: string } | null>(null);

  const conMonto = leerMonto(monto) > 0;
  const listoParaGuardar = !!obra && !!fecha && (carga ? !!foto || (!!prov && conMonto) : !!prov && conMonto);
  const doc = NOMBRE_DOC[documento];

  if (listo)
    return <Listo titulo={listo.texto} detalle={<p>{listo.detalle}</p>}
      botones={carga
        ? [{ t: 'Cargar otra', onClick: () => window.location.reload() }, { t: 'Volver al inicio', href: '/infinito', linea: true }]
        : [{ t: 'Cargar otro gasto', onClick: () => window.location.reload() }, { t: 'Ver los gastos', href: '/infinito/gastos', linea: true }]} />;

  const guardar = async () => {
    if (carga && !foto && !prov) return toast('Sacale una foto o escribí el proveedor.');
    if (!carga && !prov) return toast('Elegí o escribí el proveedor.');
    if ((!carga || !foto) && !conMonto) return toast('Escribí el monto.');
    const f = new FormData();
    f.set('obra', obra);
    if (prov?.id) f.set('proveedor', prov.id); else if (prov) f.set('proveedorNuevo', prov.nombre);
    f.set('descripcion', descripcion);
    f.set('fecha', fecha);
    if (conMonto) f.set('monto', monto);
    f.set('moneda', moneda);
    if (carga) f.set('documento', documento); else f.set('estado', estado);
    if (foto) f.set('foto', foto.blob, foto.blob.type === 'application/pdf' ? 'comprobante.pdf' : 'comprobante.jpg');
    setEnviando(true);
    const r = await enviar('/api/inf/gastos', f);
    setEnviando(false);
    if (!r) return;
    const quien = prov?.nombre ?? `${doc[0].toUpperCase()}${doc.slice(1)} con foto`;
    const cuanto = conMonto ? ` · ${plata(leerMonto(monto), moneda)}` : '';
    setListo(carga
      ? { texto: doc === 'factura' ? '¡Factura enviada!' : '¡Remito enviado!', detalle: `${quien}${cuanto}. Le llegó a ${dueno} para pagar.` }
      : { texto: '¡Gasto guardado!', detalle: `${quien}${cuanto}. ${estado === 'pagado' ? 'Ya se sumó al Resumen.' : 'Quedó en “Pagar”, en rojo.'}` });
    router.refresh();
  };

  const opcional = carga && !!foto ? <small> (opcional)</small> : null;
  return (
    <form className="inf-form" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
      {obras.length > 1 && (
        <div className="inf-campo"><span className="inf-label">Obra</span>
          <Opciones opciones={obras.map((o) => ({ v: o.id, t: o.nombre, i: 'obra' as const }))} valor={obra} onElegir={setObra} />
        </div>
      )}

      {carga && (
        <>
          <div className="inf-campo"><span className="inf-label">¿Qué vas a cargar?</span>
            <Opciones columnas={2} opciones={[{ v: 'factura', t: 'Factura', i: 'factura' }, { v: 'remito', t: 'Remito', i: 'remito' }]} valor={documento} onElegir={(v) => setDocumento(v as Documento)} />
          </div>
          <div className="inf-campo"><span className="inf-label">Foto {documento === 'factura' ? 'de la factura' : 'del remito'}</span>
            <FotoComprobante foto={foto} setFoto={setFoto} grande texto={`Sacar foto ${documento === 'factura' ? 'de la factura' : 'del remito'}`} />
          </div>
          <p className="inf-separador"><span>{foto ? 'Si querés, completá los datos' : 'O cargala a mano'}</span></p>
        </>
      )}

      <div className="inf-campo">
        <label htmlFor="gProv">Proveedor{opcional}</label>
        <ElegirProveedor id="gProv" proveedores={proveedores} prov={prov} setProv={setProv} />
      </div>

      <label className="inf-campo">{carga ? 'Qué es' : 'Qué se pagó'} <small>(descripción o información{carga && foto ? ', opcional' : ''})</small>
        <textarea className="inf-input" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value.slice(0, 300))} placeholder="Ej.: 40 bolsas de cemento · jornales de la semana · flete" />
      </label>

      <div className="inf-campo">
        <label htmlFor="gFecha">{carga ? `Fecha ${documento === 'factura' ? 'de la factura' : 'del remito'}` : 'Fecha'}</label>
        <div className="inf-fecha">
          <button type="button" className={`inf-chip${fecha === hoy() ? ' on' : ''}`} onClick={() => setFecha(hoy())}>Hoy</button>
          <button type="button" className={`inf-chip${fecha === sumarDias(hoy(), -1) ? ' on' : ''}`} onClick={() => setFecha(sumarDias(hoy(), -1))}>Ayer</button>
          <input id="gFecha" className="inf-input" type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value || hoy())} />
        </div>
      </div>

      <div className="inf-campo">
        <span className="inf-label">Monto{opcional}</span>
        <Opciones columnas={2} opciones={[{ v: 'ARS', t: 'Pesos', b: '$' }, { v: 'USD', t: 'Dólares', b: 'US$' }]} valor={moneda} onElegir={(v) => setMoneda(v as Moneda)} />
        <CampoPlata valor={monto} onCambio={setMonto} moneda={moneda} />
      </div>

      {!carga && (
        <>
          <div className="inf-campo"><span className="inf-label">¿Ya está pagado?</span>
            <Opciones columnas={2} opciones={[{ v: 'pagado', t: 'Ya está pagado', i: 'check' }, { v: 'a_pagar', t: 'Queda para pagar', i: 'reloj' }]} valor={estado} onElegir={(v) => setEstado(v as 'pagado' | 'a_pagar')} />
          </div>
          <div className="inf-campo">
            <span className="inf-label">Foto del comprobante <small>(opcional)</small></span>
            <FotoComprobante foto={foto} setFoto={setFoto} texto="Sacar o elegir una foto" />
          </div>
        </>
      )}

      <button type="submit" className="inf-btn" disabled={enviando || !listoParaGuardar}>
        {enviando ? 'Enviando…'
          : carga ? (listoParaGuardar ? `Mandar ${documento === 'factura' ? 'la factura' : 'el remito'} a pagar` : `Sacá la foto o completá proveedor y monto`)
          : listoParaGuardar ? `Guardar gasto de ${plata(leerMonto(monto), moneda)}` : 'Guardar gasto'}
      </button>
    </form>
  );
}

type Medio = 'efectivo' | 'transferencia' | 'cheque';

/**
 * Pagar una factura o remito que quedó pendiente (solo el dueño): si falta, completa el proveedor y el monto,
 * elige cómo pagó y la marca como pagada. Pasa de rojo a verde y se suma al Resumen.
 */
export function Pagar({ g, proveedores }: {
  g: { id: string; monto: number | null; moneda: Moneda; proveedor_id: string | null; documento: string }; proveedores: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [prov, setProv] = useState<Prov | null>(null);
  const [corregir, setCorregir] = useState(g.monto == null);
  const [monto, setMonto] = useState('');
  const [moneda, setMoneda] = useState<Moneda>(g.moneda);
  const [medio, setMedio] = useState<Medio | null>(null);
  const [enviando, setEnviando] = useState(false);
  const montoFinal = corregir ? leerMonto(monto) : g.monto ?? 0;
  const monedaFinal = corregir ? moneda : g.moneda;
  const falta = !g.proveedor_id && !prov ? 'Elegí el proveedor' : !(montoFinal > 0) ? 'Escribí el monto' : !medio ? 'Elegí cómo pagaste' : '';
  const que = g.documento === 'remito' ? 'el remito' : g.documento === 'factura' ? 'la factura' : 'el gasto';

  const pagar = async () => {
    if (falta) return toast(`${falta}.`);
    setEnviando(true);
    const r = await enviar('/api/inf/pagar', {
      id: g.id, medio, ...(corregir ? { monto, moneda } : {}),
      ...(!g.proveedor_id && prov ? (prov.id ? { proveedor: prov.id } : { proveedorNuevo: prov.nombre }) : {}),
    });
    setEnviando(false);
    if (r) { toast('¡Pagado! Ya se sumó al Resumen.'); router.refresh(); }
  };

  return (
    <section className="inf-pagar" aria-label="Pagar">
      <h2>Pagar {que}</h2>
      {!g.proveedor_id && (
        <div className="inf-campo">
          <label htmlFor="pProv">Proveedor <small>(no lo cargaron)</small></label>
          <ElegirProveedor id="pProv" proveedores={proveedores} prov={prov} setProv={setProv} />
        </div>
      )}
      <div className="inf-campo">
        <span className="inf-label">Monto a pagar{g.monto == null && <small> (no lo cargaron: miralo en la foto)</small>}</span>
        {corregir ? (
          <>
            <Opciones columnas={2} opciones={[{ v: 'ARS', t: 'Pesos', b: '$' }, { v: 'USD', t: 'Dólares', b: 'US$' }]} valor={moneda} onElegir={(v) => setMoneda(v as Moneda)} />
            <CampoPlata valor={monto} onCambio={setMonto} moneda={moneda} />
            {g.monto != null && <button type="button" className="inf-link" onClick={() => { setCorregir(false); setMonto(''); }}>Dejar el monto que cargaron ({plata(g.monto, g.moneda)})</button>}
          </>
        ) : (
          <div className="inf-elegido">
            <span className="inf-opcion-t inf-pagar-monto">{plata(g.monto ?? 0, g.moneda)}</span>
            <button type="button" className="inf-link" onClick={() => setCorregir(true)}>Corregir</button>
          </div>
        )}
      </div>
      <div className="inf-campo">
        <span className="inf-label">¿Cómo lo pagaste?</span>
        <Opciones opciones={[{ v: 'transferencia', t: 'Transferencia', i: 'transferencia' }, { v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'cheque', t: 'Cheque', i: 'cheque' }]} valor={medio} onElegir={(v) => setMedio(v as Medio)} />
      </div>
      <button type="button" className="inf-btn verde" disabled={enviando || !!falta} onClick={pagar}>
        <Icono n="check" />{enviando ? 'Guardando…' : falta || <span>Ya lo pagué · <b className="inf-nowrap">{plata(montoFinal, monedaFinal)}</b></span>}
      </button>
    </section>
  );
}

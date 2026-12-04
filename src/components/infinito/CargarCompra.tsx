'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { plata, leerMonto, hoy, fecha as fechaCorta, normalizar, TIPOS_COMPRA, MEDIOS, type Moneda, type TipoCompra, type MedioPago } from '@/lib/infinito';
import { toast } from '../Toast';
import { enviar, Paso, Opciones, Listo, CampoPlata, Cheque } from './Comun';
import { Icono } from './Iconos';

type Obra = { id: string; nombre: string };
type Prov = { id: string; nombre: string };
type Remito = { id: string; proveedor_id: string; detalle: string; fecha: string };

/** Achica la foto en el celular antes de subirla (1800 px, JPEG): sube rápido aunque la señal sea mala. */
export async function achicar(f: File): Promise<Blob> {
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

export function Foto({ foto, setFoto, que }: { foto: { blob: Blob; url: string; nombre: string } | null; setFoto: (f: { blob: Blob; url: string; nombre: string } | null) => void; que: string }) {
  return (
    <div className="inf-foto">
      {foto ? (
        <>
          {foto.blob.type === 'application/pdf' ? <p className="inf-foto-pdf"><Icono n="documento" />{foto.nombre}</p> : /* eslint-disable-next-line @next/next/no-img-element */ <img src={foto.url} alt={`Foto de ${que}`} />}
          <button type="button" className="inf-link" onClick={() => setFoto(null)}>Sacar otra foto</button>
        </>
      ) : (
        <label className="inf-camara">
          <span className="inf-camara-i"><Icono n="camara" /></span>
          <b>Sacar foto {que === 'el remito' ? 'del remito' : 'de la factura'}</b>
          <small>o elegirla de la galería</small>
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
  );
}

export function CargarCompra({ documento, obras, proveedores, remitos }: { documento: 'factura' | 'remito'; obras: Obra[]; proveedores: Prov[]; remitos: Remito[] }) {
  const router = useRouter();
  const que = documento === 'remito' ? 'el remito' : 'la factura';
  const [foto, setFoto] = useState<{ blob: Blob; url: string; nombre: string } | null>(null);
  const [obra, setObra] = useState(obras.length === 1 ? obras[0].id : '');
  const [tipo, setTipo] = useState<TipoCompra | null>(null);
  const [prov, setProv] = useState<{ id?: string; nombre: string } | null>(null);
  const [busca, setBusca] = useState('');
  const [unir, setUnir] = useState<string[]>([]);
  const [monto, setMonto] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('ARS');
  const [pago, setPago] = useState<MedioPago | null>(null);
  const [cheque, setCheque] = useState({ numero: '', banco: '', fecha: '' });
  const [detalle, setDetalle] = useState('');
  const [comprobante, setComprobante] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<number | null>(null);

  const pendientes = remitos.filter((r) => prov?.id && r.proveedor_id === prov.id);
  const pasos = [
    'foto',
    ...(obras.length > 1 ? ['obra'] : []),
    'tipo', 'proveedor',
    ...(documento === 'factura' && pendientes.length ? ['remitos'] : []),
    ...(documento === 'factura' ? ['monto', 'pago'] : ['detalle']),
    'confirmar',
  ];
  const [i, setI] = useState(0);
  const paso = pasos[Math.min(i, pasos.length - 1)];
  const seguir = () => setI((x) => Math.min(x + 1, pasos.length - 1));
  const atras = i > 0 ? () => setI((x) => x - 1) : undefined;
  const n = i + 1, de = pasos.length;

  const lista = useMemo(() => {
    const q = normalizar(busca);
    const xs = q ? proveedores.filter((p) => normalizar(p.nombre).includes(q)) : proveedores;
    return xs.slice(0, 8);
  }, [busca, proveedores]);
  const exacto = proveedores.some((p) => normalizar(p.nombre) === normalizar(busca));

  if (listo !== null)
    return <Listo titulo={documento === 'remito' ? '¡Remito cargado!' : '¡Factura cargada!'} detalle={<p>Quedó guardada con el número {listo}.</p>}
      botones={[{ t: documento === 'remito' ? 'Cargar otro remito' : 'Cargar otra factura', onClick: () => window.location.reload() }, { t: 'Volver a Compras', href: '/infinito/compras', linea: true }]} />;

  const guardar = async () => {
    const f = new FormData();
    f.set('documento', documento);
    f.set('obra', obra);
    f.set('tipo', tipo || '');
    if (prov?.id) f.set('proveedor', prov.id); else f.set('proveedorNuevo', prov?.nombre || '');
    f.set('fecha', fecha);
    f.set('detalle', detalle);
    f.set('comprobante', comprobante);
    if (documento === 'factura') {
      f.set('monto', monto);
      f.set('moneda', moneda);
      f.set('pago', pago || '');
      f.set('chequeNumero', cheque.numero);
      f.set('chequeBanco', cheque.banco);
      f.set('chequeFecha', cheque.fecha);
      unir.forEach((r) => f.append('remitos', r));
    }
    if (foto) f.set('foto', foto.blob, foto.blob.type === 'application/pdf' ? 'comprobante.pdf' : 'comprobante.jpg');
    setEnviando(true);
    const r = await enviar('/api/inf/compras', f);
    setEnviando(false);
    if (r) { setListo(r.numero as number); router.refresh(); }
  };

  if (paso === 'foto')
    return <Paso n={n} de={de} pregunta={`Sacale una foto a ${que}`} ayuda="Así queda guardada y la podés ver cuando quieras." onSeguir={seguir} seguir={foto ? 'Siguiente' : 'Seguir sin foto'}>
      <Foto foto={foto} setFoto={setFoto} que={que} />
    </Paso>;
  if (paso === 'obra')
    return <Paso n={n} de={de} pregunta="¿De qué obra es?" onSeguir={seguir} puedeSeguir={!!obra} onAtras={atras}>
      <Opciones opciones={obras.map((o) => ({ v: o.id, t: o.nombre, i: 'obra' }))} valor={obra} onElegir={(v) => { setObra(v); seguir(); }} />
    </Paso>;
  if (paso === 'tipo')
    return <Paso n={n} de={de} pregunta="¿Qué es?" onSeguir={seguir} puedeSeguir={!!tipo} onAtras={atras}>
      <Opciones opciones={(Object.keys(TIPOS_COMPRA) as TipoCompra[]).filter((t) => documento === 'factura' || t !== 'mano_obra').map((t) => ({ v: t, t: TIPOS_COMPRA[t].nombre, i: TIPOS_COMPRA[t].icono }))} valor={tipo} onElegir={(v) => { setTipo(v); seguir(); }} />
    </Paso>;
  if (paso === 'proveedor')
    return <Paso n={n} de={de} pregunta="¿De qué proveedor?" ayuda="Tocá uno o escribí el nombre." onSeguir={seguir} puedeSeguir={!!prov} onAtras={atras}>
      <input className="inf-input" placeholder="Buscar o escribir el nombre" value={busca} onChange={(e) => { setBusca(e.target.value); setProv(null); }} aria-label="Proveedor" />
      <div className="inf-lista-gran">
        {lista.map((p) => <button key={p.id} type="button" className={`inf-opcion${prov?.id === p.id ? ' on' : ''}`} onClick={() => { setProv(p); setBusca(p.nombre); setUnir([]); seguir(); }}>{p.nombre}</button>)}
        {busca.trim().length >= 2 && !exacto && (
          <button type="button" className={`inf-opcion nuevo${prov && !prov.id ? ' on' : ''}`} onClick={() => { setProv({ nombre: busca.trim() }); setUnir([]); seguir(); }}><span className="inf-opcion-i"><Icono n="mas" /></span><span className="inf-opcion-t">Agregar «{busca.trim()}»<small>Proveedor nuevo</small></span></button>
        )}
        {!lista.length && busca.trim().length < 2 && <p className="inf-sub">Todavía no hay proveedores: escribí el nombre del primero.</p>}
      </div>
    </Paso>;
  if (paso === 'remitos')
    return <Paso n={n} de={de} pregunta="¿Esta factura es de alguno de estos remitos?" ayuda={`Remitos de ${prov?.nombre} que todavía no tienen factura. Tocá los que correspondan.`} onSeguir={seguir} seguir={unir.length ? 'Siguiente' : 'No es de ninguno'} onAtras={atras}>
      <div className="inf-lista-gran">
        {pendientes.map((r) => {
          const on = unir.includes(r.id);
          return <button key={r.id} type="button" className={`inf-opcion${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setUnir((u) => on ? u.filter((x) => x !== r.id) : [...u, r.id])}>
            <span className={`inf-tilde${on ? ' on' : ''}`}>{on && <Icono n="check" />}</span><span className="inf-opcion-t">{r.detalle}<small>Llegó el {fechaCorta(r.fecha)}</small></span>
          </button>;
        })}
      </div>
    </Paso>;
  if (paso === 'monto')
    return <Paso n={n} de={de} pregunta="¿Cuánto es el total?" onSeguir={seguir} puedeSeguir={leerMonto(monto) > 0} onAtras={atras}>
      <Opciones columnas={2} opciones={[{ v: 'ARS', t: 'Pesos', b: '$' }, { v: 'USD', t: 'Dólares', b: 'US$' }]} valor={moneda} onElegir={(v) => setMoneda(v as Moneda)} />
      <CampoPlata valor={monto} onCambio={setMonto} moneda={moneda} autoFocus />
    </Paso>;
  if (paso === 'pago')
    return <Paso n={n} de={de} pregunta="¿Cómo se pagó?" onSeguir={seguir} puedeSeguir={!!pago && (pago !== 'cheque' || (!!cheque.numero && !!cheque.fecha))} onAtras={atras}>
      <Opciones columnas={2} opciones={(Object.keys(MEDIOS) as MedioPago[]).map((m) => ({ v: m, t: MEDIOS[m].nombre, i: MEDIOS[m].icono }))} valor={pago} onElegir={(v) => { setPago(v); if (v !== 'cheque') seguir(); }} />
      {pago === 'cheque' && <Cheque v={cheque} set={(x) => setCheque((c) => ({ ...c, ...x }))} />}
    </Paso>;
  if (paso === 'detalle')
    return <Paso n={n} de={de} pregunta="¿Qué llegó?" ayuda="Por ejemplo: 200 bolsas de cemento y 50 hierros del 8." onSeguir={seguir} puedeSeguir={detalle.trim().length >= 3} onAtras={atras}>
      <textarea className="inf-input" rows={4} value={detalle} onChange={(e) => setDetalle(e.target.value.slice(0, 300))} aria-label="Qué llegó" autoFocus />
    </Paso>;

  // confirmar
  return (
    <Paso n={n} de={de} pregunta="Revisá y guardá" onSeguir={guardar} seguir={documento === 'remito' ? 'Guardar remito' : 'Guardar factura'} enviando={enviando} onAtras={atras}>
      <dl className="inf-resumen">
        {obras.length > 1 && <div><dt>Obra</dt><dd>{obras.find((o) => o.id === obra)?.nombre}</dd></div>}
        <div><dt>Qué es</dt><dd>{tipo && TIPOS_COMPRA[tipo].nombre}</dd></div>
        <div><dt>Proveedor</dt><dd>{prov?.nombre}{prov && !prov.id ? ' (nuevo)' : ''}</dd></div>
        {documento === 'factura' ? (
          <>
            <div className="gran"><dt>Total</dt><dd>{plata(leerMonto(monto), moneda)}</dd></div>
            <div><dt>Pago</dt><dd>{pago && MEDIOS[pago].nombre}{pago === 'cheque' ? ` N° ${cheque.numero}, cobra el ${fechaCorta(cheque.fecha)}` : ''}</dd></div>
            {unir.length > 0 && <div><dt>Remitos</dt><dd>{unir.length === 1 ? '1 remito' : `${unir.length} remitos`}</dd></div>}
          </>
        ) : <div><dt>Llegó</dt><dd>{detalle}</dd></div>}
        <div><dt>Foto</dt><dd>{foto ? 'Sí' : 'Sin foto'}</dd></div>
      </dl>
      <details className="inf-mas">
        <summary>Agregar más datos (opcional)</summary>
        <label>Fecha<input type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value || hoy())} /></label>
        <label>Número {documento === 'remito' ? 'del remito' : 'de factura'}<input value={comprobante} onChange={(e) => setComprobante(e.target.value.slice(0, 40))} placeholder="Ej.: 0001-00012345" /></label>
        {documento === 'factura' && <label>Qué se compró<input value={detalle} onChange={(e) => setDetalle(e.target.value.slice(0, 300))} placeholder="Ej.: cemento y hierro" /></label>}
      </details>
    </Paso>
  );
}

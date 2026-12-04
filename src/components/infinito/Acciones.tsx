'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { plata, leerMonto, TIPOS_UNIDAD, type Moneda } from '@/lib/infinito';
import { toast } from '../Toast';
import { enviar, Opciones, Cheque, CampoPlata } from './Comun';
import { Icono } from './Iconos';

/** Pagar una factura que quedó a pagar: se elige el medio con botones grandes. */
export function PagarCompra({ id, monto, moneda }: { id: string; monto: number; moneda: Moneda }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pago, setPago] = useState<'efectivo' | 'transferencia' | 'cheque' | null>(null);
  const [cheque, setCheque] = useState({ numero: '', banco: '', fecha: '' });
  const [enviando, setEnviando] = useState(false);
  if (!abierto) return <button type="button" className="inf-btn" onClick={() => setAbierto(true)}><Icono n="pago" />Pagar {plata(monto, moneda)}</button>;
  return (
    <div className="inf-caja">
      <p className="inf-label">¿Cómo la pagaste?</p>
      <Opciones columnas={2} opciones={[{ v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'transferencia', t: 'Transferencia', i: 'transferencia' }, { v: 'cheque', t: 'Cheque', i: 'cheque' }]} valor={pago} onElegir={(v) => setPago(v as typeof pago)} />
      {pago === 'cheque' && <Cheque v={cheque} set={(x) => setCheque((c) => ({ ...c, ...x }))} />}
      <div className="inf-paso-botones">
        <button type="button" className="inf-btn" disabled={!pago || enviando || (pago === 'cheque' && (!cheque.numero || !cheque.fecha))} onClick={async () => {
          setEnviando(true);
          const r = await enviar('/api/inf/compra', { id, accion: 'pagar', pago, chequeNumero: cheque.numero, chequeBanco: cheque.banco, chequeFecha: cheque.fecha });
          setEnviando(false);
          if (r) { toast('Listo: quedó pagada.'); router.refresh(); }
        }}>{enviando ? 'Guardando…' : 'Confirmar pago'}</button>
        <button type="button" className="inf-btn linea" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </div>
  );
}

/** Unir un remito con su factura (del mismo proveedor). */
export function UnirRemito({ id, facturas }: { id: string; facturas: { id: string; texto: string }[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  if (!facturas.length) return null;
  if (!abierto) return <button type="button" className="inf-btn linea" onClick={() => setAbierto(true)}><Icono n="unir" />Ya llegó la factura</button>;
  return (
    <div className="inf-caja">
      <p className="inf-label">¿Cuál es la factura de este remito?</p>
      <Opciones opciones={facturas.map((f) => ({ v: f.id, t: f.texto, i: 'factura' as const }))} onElegir={async (v) => {
        if (await enviar('/api/inf/compra', { id, accion: 'unir', factura: v })) { toast('Remito unido a su factura.'); router.refresh(); }
      }} />
      <button type="button" className="inf-btn linea" onClick={() => setAbierto(false)}>Cancelar</button>
    </div>
  );
}

/** Reservar una unidad para alguien. */
export function Reservar({ id }: { id: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [quien, setQuien] = useState('');
  if (!abierto) return <button type="button" className="inf-btn linea" onClick={() => setAbierto(true)}><Icono n="reservar" />Reservar</button>;
  return (
    <div className="inf-caja">
      <label className="inf-campo">¿Para quién es la reserva?<input className="inf-input" value={quien} onChange={(e) => setQuien(e.target.value.slice(0, 160))} autoFocus placeholder="Nombre (y si dejó seña, cuánto)" /></label>
      <div className="inf-paso-botones">
        <button type="button" className="inf-btn" disabled={quien.trim().length < 2} onClick={async () => { if (await enviar('/api/inf/unidad', { id, accion: 'reservar', reserva: quien })) { toast('Unidad reservada.'); router.refresh(); } }}>Reservar</button>
        <button type="button" className="inf-btn linea" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </div>
  );
}

/** El dueño cambia nombre, metros, precio y notas de una unidad. */
export function EditarUnidad({ u }: { u: { id: string; nombre: string; m2: number | null; precio: number | null; moneda: Moneda; notas: string } }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [v, setV] = useState({ nombre: u.nombre, m2: u.m2 ? String(u.m2).replace('.', ',') : '', precio: u.precio ? u.precio.toLocaleString('es-AR') : '', moneda: u.moneda, notas: u.notas });
  if (!abierto) return <button type="button" className="inf-link" onClick={() => setAbierto(true)}><Icono n="editar" />Cambiar precio o datos</button>;
  return (
    <div className="inf-caja">
      <label className="inf-campo">Nombre<input className="inf-input" value={v.nombre} onChange={(e) => setV({ ...v, nombre: e.target.value })} /></label>
      <label className="inf-campo">Metros cuadrados<input className="inf-input" inputMode="decimal" value={v.m2} onChange={(e) => setV({ ...v, m2: e.target.value.replace(/[^\d,]/g, '') })} /></label>
      <span className="inf-label">Precio de lista</span>
      <Opciones columnas={2} opciones={[{ v: 'USD', t: 'Dólares', b: 'US$' }, { v: 'ARS', t: 'Pesos', b: '$' }]} valor={v.moneda} onElegir={(m) => setV({ ...v, moneda: m as Moneda })} />
      <CampoPlata valor={v.precio} onCambio={(p) => setV({ ...v, precio: p })} moneda={v.moneda} />
      <label className="inf-campo">Notas<input className="inf-input" value={v.notas} onChange={(e) => setV({ ...v, notas: e.target.value.slice(0, 300) })} placeholder="Ej.: esquina, frente al espacio verde" /></label>
      <div className="inf-paso-botones">
        <button type="button" className="inf-btn" onClick={async () => { if (await enviar('/api/inf/unidad', { id: u.id, accion: 'editar', ...v })) { toast('Guardado.'); setAbierto(false); router.refresh(); } }}>Guardar</button>
        <button type="button" className="inf-btn linea" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </div>
  );
}

/** Alta o cambio de una persona de mano de obra. */
export function FormPersona({ p }: { p?: { id: string; nombre: string; oficio: string; telefono: string; pago_por: 'dia' | 'semana'; valor: number; moneda: Moneda } }) {
  const router = useRouter();
  const [v, setV] = useState({ nombre: p?.nombre ?? '', oficio: p?.oficio ?? '', telefono: p?.telefono ?? '', pago_por: p?.pago_por ?? 'dia', valor: p?.valor ? p.valor.toLocaleString('es-AR') : '', moneda: p?.moneda ?? 'ARS' as Moneda });
  const [enviando, setEnviando] = useState(false);
  return (
    <form className="inf-form" onSubmit={async (e) => {
      e.preventDefault();
      setEnviando(true);
      const r = await enviar('/api/inf/personal', { id: p?.id, ...v });
      setEnviando(false);
      if (r) { toast('Guardado.'); router.push('/infinito/mano-de-obra'); router.refresh(); }
    }}>
      <label className="inf-campo">Nombre y apellido<input className="inf-input" value={v.nombre} onChange={(e) => setV({ ...v, nombre: e.target.value.slice(0, 80) })} autoFocus={!p} /></label>
      <label className="inf-campo">Oficio <small>(albañil, electricista, plomero…)</small><input className="inf-input" value={v.oficio} onChange={(e) => setV({ ...v, oficio: e.target.value.slice(0, 60) })} /></label>
      <label className="inf-campo">Teléfono <small>(opcional)</small><input className="inf-input" type="tel" inputMode="tel" value={v.telefono} onChange={(e) => setV({ ...v, telefono: e.target.value.slice(0, 30) })} /></label>
      <span className="inf-label">Cobra por</span>
      <Opciones columnas={2} opciones={[{ v: 'dia', t: 'Día', i: 'dia' }, { v: 'semana', t: 'Semana', i: 'calendario' }]} valor={v.pago_por} onElegir={(x) => setV({ ...v, pago_por: x as 'dia' | 'semana' })} />
      <span className="inf-label">¿Cuánto cobra por {v.pago_por === 'semana' ? 'semana' : 'día'}?</span>
      <Opciones columnas={2} opciones={[{ v: 'ARS', t: 'Pesos', b: '$' }, { v: 'USD', t: 'Dólares', b: 'US$' }]} valor={v.moneda} onElegir={(m) => setV({ ...v, moneda: m as Moneda })} />
      <CampoPlata valor={v.valor} onCambio={(x) => setV({ ...v, valor: x })} moneda={v.moneda} />
      <button type="submit" className="inf-btn" disabled={enviando || v.nombre.trim().length < 2}>{enviando ? 'Guardando…' : 'Guardar'}</button>
    </form>
  );
}

/** Ajustes del dueño: nombre y clave de cada usuario. */
export function Usuario({ u }: { u: { id: string; nombre: string; rol: string } }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(u.nombre);
  const [clave, setClave] = useState('');
  return (
    <li className="inf-fila">
      <div className="inf-fila-t">
        <input className="inf-input chico" value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 40))} aria-label="Nombre" />
        <small>{u.rol === 'dueno' ? 'Dueño: ve todo' : 'Administrador: carga compras, ventas y cobros'}</small>
        {clave && <p className="inf-clave">Clave nueva: <b>{clave}</b> <small>(anotala: no se vuelve a mostrar)</small></p>}
      </div>
      <div className="inf-fila-a">
        {nombre.trim() !== u.nombre && <button type="button" className="inf-btn chico" onClick={async () => { if (await enviar('/api/inf/usuario', { id: u.id, accion: 'nombre', nombre })) { toast('Nombre cambiado.'); router.refresh(); } }}>Guardar nombre</button>}
        <button type="button" className="inf-btn chico linea" onClick={async () => {
          if (!confirm(`¿Darle una clave nueva a ${u.nombre}? La de ahora deja de funcionar.`)) return;
          const r = await enviar('/api/inf/usuario', { id: u.id, accion: 'clave' });
          if (r) setClave(String(r.clave));
        }}>Clave nueva</button>
        {clave && <a className="inf-btn chico wa" href={`https://wa.me/?text=${encodeURIComponent(`Tu clave para entrar a Infinito (${location.origin}/infinito) es ${clave}`)}`} target="_blank" rel="noopener noreferrer">Mandar por WhatsApp</a>}
      </div>
    </li>
  );
}

/** Mismo precio para todas las unidades sin vender de un tipo, o agregar unidades. */
export function PrecioMasivo({ obra, tipos }: { obra: string; tipos: { tipo: string; cantidad: number; sinVender: number }[] }) {
  const router = useRouter();
  const [tipo, setTipo] = useState(tipos[0]?.tipo ?? 'lote');
  const [moneda, setMoneda] = useState<Moneda>('USD');
  const [precio, setPrecio] = useState('');
  const [m2, setM2] = useState('');
  const [agregar, setAgregar] = useState('');
  const t = tipos.find((x) => x.tipo === tipo);
  return (
    <div className="inf-caja">
      <Opciones columnas={2} opciones={tipos.map((x) => ({ v: x.tipo, t: `${TIPOS_UNIDAD[x.tipo]?.varios ?? x.tipo} (${x.cantidad})` }))} valor={tipo} onElegir={setTipo} />
      <p className="inf-label">Precio para {t?.sinVender ?? 0} {TIPOS_UNIDAD[tipo]?.varios.toLowerCase()} sin vender</p>
      <Opciones columnas={2} opciones={[{ v: 'USD', t: 'Dólares', b: 'US$' }, { v: 'ARS', t: 'Pesos', b: '$' }]} valor={moneda} onElegir={(m) => setMoneda(m as Moneda)} />
      <CampoPlata valor={precio} onCambio={setPrecio} moneda={moneda} />
      <label className="inf-campo">Metros cuadrados <small>(opcional)</small><input className="inf-input" inputMode="decimal" value={m2} onChange={(e) => setM2(e.target.value.replace(/[^\d,]/g, ''))} /></label>
      <button type="button" className="inf-btn" disabled={!(leerMonto(precio) > 0)} onClick={async () => {
        if (!confirm(`¿Poner ${plata(leerMonto(precio), moneda)} a todos los ${TIPOS_UNIDAD[tipo]?.varios.toLowerCase()} sin vender?`)) return;
        const r = await enviar('/api/inf/unidades', { obra, tipo, precio, moneda, m2 });
        if (r) { toast(`Precio puesto a ${r.cantidad}.`); router.refresh(); }
      }}>Poner este precio</button>
      <div className="inf-agregar">
        <label className="inf-campo">Agregar {TIPOS_UNIDAD[tipo]?.varios.toLowerCase()}<input className="inf-input" inputMode="numeric" value={agregar} onChange={(e) => setAgregar(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="Cantidad" /></label>
        <button type="button" className="inf-btn linea" disabled={!Number(agregar)} onClick={async () => {
          const r = await enviar('/api/inf/unidades', { obra, tipo, accion: 'agregar', cantidad: Number(agregar) });
          if (r) { toast(`Se agregaron ${r.cantidad}.`); setAgregar(''); router.refresh(); }
        }}>Agregar</button>
      </div>
    </div>
  );
}

export function NuevaObra() {
  const router = useRouter();
  const [nombre, setNombre] = useState('');
  return (
    <div className="inf-agregar">
      <label className="inf-campo">Obra nueva<input className="inf-input" value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 80))} placeholder="Nombre de la obra" /></label>
      <button type="button" className="inf-btn linea" disabled={nombre.trim().length < 2} onClick={async () => { if (await enviar('/api/inf/obra', { nombre })) { toast('Obra agregada.'); setNombre(''); router.refresh(); } }}>Agregar</button>
    </div>
  );
}

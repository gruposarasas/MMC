'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { plata, leerMonto, calcularPlan, sumarMeses, hoy, fecha as fechaCorta, MEDIOS_COBRO, type Moneda, type MedioCobro } from '@/lib/infinito';
import { enviar, Paso, Opciones, Listo, CampoPlata, Cheque } from './Comun';
import { Icono } from './Iconos';

const fmt = (n: number) => (n ? n.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '');

// ------------------------------------------------------------ pagar a una persona (mano de obra)
type Persona = { id: string; nombre: string; oficio: string; pago_por: 'dia' | 'semana'; valor: number; moneda: Moneda };

export function PagarPersona({ personas, obras, inicial }: { personas: Persona[]; obras: { id: string; nombre: string }[]; inicial?: string }) {
  const router = useRouter();
  const [p, setP] = useState<Persona | null>(personas.find((x) => x.id === inicial) ?? null);
  const [obra, setObra] = useState(obras.length === 1 ? obras[0].id : '');
  const [cant, setCant] = useState(p?.pago_por === 'semana' ? 1 : 5);
  const [monto, setMonto] = useState(p ? fmt(p.valor * (p.pago_por === 'semana' ? 1 : 5)) : '');
  const [moneda, setMoneda] = useState<Moneda>(p?.moneda ?? 'ARS');
  const [medio, setMedio] = useState<'efectivo' | 'transferencia' | null>(null);
  const [detalle, setDetalle] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const pasos = [...(inicial && p ? [] : ['persona']), ...(obras.length > 1 ? ['obra'] : []), 'cuanto', 'medio', 'confirmar'];
  const [i, setI] = useState(0);
  const paso = pasos[Math.min(i, pasos.length - 1)];
  const seguir = () => setI((x) => Math.min(x + 1, pasos.length - 1));
  const atras = i > 0 ? () => setI((x) => x - 1) : undefined;
  const n = i + 1, de = pasos.length;
  const unidad = p?.pago_por === 'semana' ? (cant === 1 ? 'semana' : 'semanas') : (cant === 1 ? 'día' : 'días');
  const elegir = (x: Persona) => { setP(x); const c = x.pago_por === 'semana' ? 1 : 5; setCant(c); setMoneda(x.moneda); setMonto(fmt(x.valor * c)); };
  const cambiarCant = (c: number) => { const v = Math.max(1, Math.min(c, 60)); setCant(v); if (p?.valor) setMonto(fmt(p.valor * v)); };

  if (listo) return <Listo titulo="¡Pago registrado!" detalle={<p>{p?.nombre}: {plata(leerMonto(monto), moneda)}</p>} botones={[{ t: 'Pagarle a otra persona', onClick: () => window.location.assign('/infinito/mano-de-obra/pagar') }, { t: 'Volver a Mano de obra', href: '/infinito/mano-de-obra', linea: true }]} />;

  if (paso === 'persona')
    return <Paso n={n} de={de} pregunta="¿A quién le pagás?" onSeguir={seguir} puedeSeguir={!!p}>
      <div className="inf-lista-gran">
        {personas.map((x) => <button key={x.id} type="button" className={`inf-opcion${p?.id === x.id ? ' on' : ''}`} onClick={() => { elegir(x); seguir(); }}>
          <span className="inf-opcion-i"><Icono n="persona" /></span><span className="inf-opcion-t">{x.nombre}<small>{[x.oficio, x.valor ? `${plata(x.valor, x.moneda)} por ${x.pago_por === 'semana' ? 'semana' : 'día'}` : ''].filter(Boolean).join(' · ')}</small></span>
        </button>)}
        {!personas.length && <p className="inf-sub">Todavía no hay personas cargadas. Agregalas en Mano de obra.</p>}
      </div>
    </Paso>;
  if (paso === 'obra')
    return <Paso n={n} de={de} pregunta="¿En qué obra trabajó?" onSeguir={seguir} puedeSeguir={!!obra} onAtras={atras}>
      <Opciones opciones={obras.map((o) => ({ v: o.id, t: o.nombre, i: 'obra' }))} valor={obra} onElegir={(v) => { setObra(v); seguir(); }} />
    </Paso>;
  if (paso === 'cuanto')
    return <Paso n={n} de={de} pregunta={`¿Cuántos ${p?.pago_por === 'semana' ? 'semanas' : 'días'} le pagás?`} ayuda={p?.valor ? `${plata(p.valor, p.moneda)} por ${p.pago_por === 'semana' ? 'semana' : 'día'}` : 'Escribí el monto a pagar.'} onSeguir={seguir} puedeSeguir={leerMonto(monto) > 0} onAtras={atras}>
      <div className="inf-contador">
        <button type="button" onClick={() => cambiarCant(cant - 1)} aria-label="Uno menos">−</button>
        <b>{cant} <small>{unidad}</small></b>
        <button type="button" onClick={() => cambiarCant(cant + 1)} aria-label="Uno más">+</button>
      </div>
      <p className="inf-label">Total a pagar</p>
      <Opciones columnas={2} opciones={[{ v: 'ARS', t: 'Pesos', b: '$' }, { v: 'USD', t: 'Dólares', b: 'US$' }]} valor={moneda} onElegir={(v) => setMoneda(v as Moneda)} />
      <CampoPlata valor={monto} onCambio={setMonto} moneda={moneda} />
    </Paso>;
  if (paso === 'medio')
    return <Paso n={n} de={de} pregunta="¿Cómo le pagaste?" onSeguir={seguir} puedeSeguir={!!medio} onAtras={atras}>
      <Opciones columnas={2} opciones={[{ v: 'efectivo', t: 'Efectivo', i: 'efectivo' }, { v: 'transferencia', t: 'Transferencia', i: 'transferencia' }]} valor={medio} onElegir={(v) => { setMedio(v as 'efectivo' | 'transferencia'); seguir(); }} />
    </Paso>;
  return (
    <Paso n={n} de={de} pregunta="Revisá y guardá" onSeguir={async () => {
      const f = new FormData();
      f.set('documento', 'pago'); f.set('obra', obra); f.set('persona', p!.id); f.set('dias', String(cant));
      f.set('monto', monto); f.set('moneda', moneda); f.set('pago', medio || ''); f.set('detalle', detalle || `${cant} ${unidad}`);
      setEnviando(true);
      const r = await enviar('/api/inf/compras', f);
      setEnviando(false);
      if (r) { setListo(true); router.refresh(); }
    }} seguir="Guardar pago" enviando={enviando} onAtras={atras}>
      <dl className="inf-resumen">
        <div><dt>A</dt><dd>{p?.nombre}</dd></div>
        <div><dt>Por</dt><dd>{cant} {unidad}</dd></div>
        <div className="gran"><dt>Total</dt><dd>{plata(leerMonto(monto), moneda)}</dd></div>
        <div><dt>Cómo</dt><dd>{medio === 'efectivo' ? 'Efectivo' : 'Transferencia'}</dd></div>
      </dl>
      <details className="inf-mas"><summary>Agregar una nota (opcional)</summary>
        <label>Nota<input value={detalle} onChange={(e) => setDetalle(e.target.value.slice(0, 300))} placeholder="Ej.: semana del 1 al 5" /></label>
      </details>
    </Paso>
  );
}

// ------------------------------------------------------------ vender una unidad
export function Vender({ unidad }: { unidad: { id: string; nombre: string; precio: number | null; moneda: Moneda; reserva: string } }) {
  const router = useRouter();
  const [comprador, setComprador] = useState(unidad.reserva.split(' · por ')[0] || '');
  const [documento, setDocumento] = useState('');
  const [telefono, setTelefono] = useState('');
  const [moneda, setMoneda] = useState<Moneda>(unidad.moneda);
  const [precio, setPrecio] = useState(unidad.precio ? fmt(unidad.precio) : '');
  const [forma, setForma] = useState<'contado' | 'anticipo' | 'cuotas' | null>(null);
  const [anticipo, setAnticipo] = useState('');
  const [cuotas, setCuotas] = useState(12);
  const [interes, setInteres] = useState('0');
  const [interesTipo, setInteresTipo] = useState<'mensual' | 'total'>('mensual');
  const [primer, setPrimer] = useState(sumarMeses(hoy(), 1));
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<{ id: string } | null>(null);
  const pasos = ['comprador', 'precio', 'forma', ...(forma === 'anticipo' ? ['anticipo'] : []), ...(forma && forma !== 'contado' ? ['cuotas'] : []), 'confirmar'];
  const [i, setI] = useState(0);
  const paso = pasos[Math.min(i, pasos.length - 1)];
  const seguir = () => setI((x) => Math.min(x + 1, pasos.length - 1));
  const atras = i > 0 ? () => setI((x) => x - 1) : undefined;
  const n = i + 1, de = pasos.length;
  const P = leerMonto(precio);
  const A = forma === 'anticipo' ? leerMonto(anticipo) : forma === 'contado' ? P : 0;
  const N = forma === 'contado' ? 0 : cuotas;
  const plan = calcularPlan(P, A, N, leerMonto(interes), interesTipo);

  if (listo) return <Listo titulo={`¡${unidad.nombre} vendido!`} detalle={<p>{comprador} · {plata(plan.total, moneda)}{N ? ` · ${N} cuotas de ${plata(plan.cuota, moneda)}` : ''}</p>}
    botones={[{ t: A > 0 ? (forma === 'contado' ? 'Registrar el pago' : 'Registrar el anticipo') : 'Registrar un cobro', href: `/infinito/ventas/cobrar/${listo.id}` }, { t: 'Volver a Ventas', href: '/infinito/ventas', linea: true }]} />;

  if (paso === 'comprador')
    return <Paso n={n} de={de} pregunta="¿Quién compra?" onSeguir={seguir} puedeSeguir={comprador.trim().length >= 2}>
      <label className="inf-campo">Nombre y apellido<input className="inf-input" value={comprador} onChange={(e) => setComprador(e.target.value.slice(0, 120))} autoFocus /></label>
      <label className="inf-campo">DNI o CUIT <small>(opcional)</small><input className="inf-input" inputMode="numeric" value={documento} onChange={(e) => setDocumento(e.target.value.slice(0, 20))} /></label>
      <label className="inf-campo">Teléfono <small>(opcional)</small><input className="inf-input" type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value.slice(0, 30))} /></label>
    </Paso>;
  if (paso === 'precio')
    return <Paso n={n} de={de} pregunta={`¿A cuánto se vende ${unidad.nombre}?`} onSeguir={seguir} puedeSeguir={P > 0} onAtras={atras}>
      <Opciones columnas={2} opciones={[{ v: 'USD', t: 'Dólares', b: 'US$' }, { v: 'ARS', t: 'Pesos', b: '$' }]} valor={moneda} onElegir={(v) => setMoneda(v as Moneda)} />
      <CampoPlata valor={precio} onCambio={setPrecio} moneda={moneda} />
    </Paso>;
  if (paso === 'forma')
    return <Paso n={n} de={de} pregunta="¿Cómo lo paga?" onSeguir={seguir} puedeSeguir={!!forma} onAtras={atras}>
      <Opciones opciones={[
        { v: 'contado', t: 'Todo junto (contado)', i: 'efectivo' },
        { v: 'anticipo', t: 'Anticipo + cuotas', i: 'calendario', d: 'Paga una parte ahora y el resto en cuotas' },
        { v: 'cuotas', t: 'Todo en cuotas', i: 'pago', d: 'Sin anticipo' },
      ]} valor={forma} onElegir={(v) => { setForma(v as typeof forma); seguir(); }} />
    </Paso>;
  if (paso === 'anticipo')
    return <Paso n={n} de={de} pregunta="¿Cuánto es el anticipo?" ayuda={`Precio: ${plata(P, moneda)}`} onSeguir={seguir} puedeSeguir={A > 0 && A < P} onAtras={atras}>
      <CampoPlata valor={anticipo} onCambio={setAnticipo} moneda={moneda} autoFocus />
      {A > 0 && A < P && <p className="inf-sub">Quedan {plata(P - A, moneda)} para pagar en cuotas.</p>}
      {A >= P && <p className="inf-error">El anticipo tiene que ser menos que el precio.</p>}
    </Paso>;
  if (paso === 'cuotas')
    return <Paso n={n} de={de} pregunta="¿En cuántas cuotas?" ayuda={`A financiar: ${plata(plan.financiado, moneda)}`} onSeguir={seguir} puedeSeguir={N > 0 && !!primer} onAtras={atras}>
      <div className="inf-chips">{[6, 12, 18, 24, 36, 48, 60].map((c) => <button key={c} type="button" className={cuotas === c ? 'on' : ''} aria-pressed={cuotas === c} onClick={() => setCuotas(c)}>{c}</button>)}</div>
      <label className="inf-campo">Otra cantidad<input className="inf-input" inputMode="numeric" value={cuotas || ''} onChange={(e) => setCuotas(Math.min(360, Number(e.target.value.replace(/\D/g, '')) || 0))} /></label>
      <div className="inf-campo">
        <span className="inf-label">Interés</span>
        <div className="inf-interes">
          <input className="inf-input" inputMode="decimal" value={interes} onChange={(e) => setInteres(e.target.value.replace(/[^\d,]/g, '').slice(0, 6))} aria-label="Porcentaje de interés" />
          <span>%</span>
          <Opciones columnas={2} opciones={[{ v: 'mensual', t: 'por mes' }, { v: 'total', t: 'en total' }]} valor={interesTipo} onElegir={(v) => setInteresTipo(v as 'mensual' | 'total')} />
        </div>
      </div>
      <label className="inf-campo">Vence la primera cuota<input className="inf-input" type="date" value={primer} onChange={(e) => setPrimer(e.target.value)} /></label>
      {N > 0 && <p className="inf-plan"><b>{N} cuotas de {plata(plan.cuota, moneda)}</b><span>Total en cuotas: {plata(plan.totalCuotas, moneda)}{plan.totalCuotas > plan.financiado ? ` (${plata(plan.totalCuotas - plan.financiado, moneda)} de interés)` : ''}</span></p>}
    </Paso>;
  return (
    <Paso n={n} de={de} pregunta="Revisá y confirmá la venta" onSeguir={async () => {
      setEnviando(true);
      const r = await enviar('/api/inf/vender', { unidad: unidad.id, comprador, documento, telefono, moneda, precio, anticipo: A, cuotas: N, interes, interesTipo, primerVencimiento: primer });
      setEnviando(false);
      if (r) { setListo({ id: r.id as string }); router.refresh(); }
    }} seguir="Confirmar venta" enviando={enviando} onAtras={atras}>
      <dl className="inf-resumen">
        <div><dt>Unidad</dt><dd>{unidad.nombre}</dd></div>
        <div><dt>Comprador</dt><dd>{comprador}</dd></div>
        <div className="gran"><dt>Precio</dt><dd>{plata(P, moneda)}</dd></div>
        {forma === 'contado' ? <div><dt>Forma</dt><dd>Todo junto, de contado</dd></div> : (
          <>
            {A > 0 && <div><dt>Anticipo</dt><dd>{plata(A, moneda)}</dd></div>}
            <div><dt>Cuotas</dt><dd>{N} de {plata(plan.cuota, moneda)}{plan.ultima !== plan.cuota ? ` (la última, ${plata(plan.ultima, moneda)})` : ''}</dd></div>
            <div><dt>Interés</dt><dd>{leerMonto(interes) ? `${interes}% ${interesTipo === 'mensual' ? 'por mes' : 'en total'}` : 'Sin interés'}</dd></div>
            <div><dt>Primera cuota</dt><dd>{fechaCorta(primer)}</dd></div>
            <div className="gran"><dt>Paga en total</dt><dd>{plata(plan.total, moneda)}</dd></div>
          </>
        )}
      </dl>
    </Paso>
  );
}

// ------------------------------------------------------------ cobrar
type CuotaPend = { numero: number; vence: string; resta: number };

export function Cobrar({ venta, monedaVenta, comprador, unidad, pendientes, deuda }: { venta: string; monedaVenta: Moneda; comprador: string; unidad: string; pendientes: CuotaPend[]; deuda: number }) {
  const router = useRouter();
  const prox = pendientes[0];
  const [cuanto, setCuanto] = useState<'cuota' | 'dos' | 'todo' | 'otro' | null>(null);
  const [monto, setMonto] = useState('');
  const [moneda, setMoneda] = useState<Moneda>(monedaVenta);
  const [cotizacion, setCotizacion] = useState('');
  const [medio, setMedio] = useState<MedioCobro | null>(null);
  const [cheque, setCheque] = useState({ numero: '', banco: '', fecha: '' });
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<{ deuda: number } | null>(null);
  const pasos = ['cuanto', 'moneda', 'medio', 'confirmar'];
  const [i, setI] = useState(0);
  const paso = pasos[i];
  const seguir = () => setI((x) => Math.min(x + 1, pasos.length - 1));
  const atras = i > 0 ? () => setI((x) => x - 1) : undefined;

  // Lo que se aplica a la deuda (en la moneda de la venta) y lo que paga en su moneda.
  const aplicado = cuanto === 'otro' ? leerMonto(monto) : cuanto === 'todo' ? deuda : cuanto === 'dos' ? pendientes.slice(0, 2).reduce((s, c) => s + c.resta, 0) : prox?.resta ?? 0;
  const cot = leerMonto(cotizacion);
  const otraMoneda = moneda !== monedaVenta;
  const paga = !otraMoneda ? aplicado : !cot ? 0 : monedaVenta === 'USD' ? Math.round(aplicado * cot * 100) / 100 : Math.round((aplicado / cot) * 100) / 100;

  if (listo) return <Listo titulo="¡Cobro registrado!" detalle={<p>{comprador} · {unidad}<br />{listo.deuda > 0.009 ? `Le falta pagar ${plata(listo.deuda, monedaVenta)}` : '¡Terminó de pagar!'}</p>}
    botones={[{ t: 'Ver la venta', href: `/infinito/ventas/venta/${venta}` }, { t: 'Volver a Ventas', href: '/infinito/ventas', linea: true }]} />;

  if (paso === 'cuanto')
    return <Paso n={1} de={4} pregunta="¿Qué paga?" ayuda={`${comprador} · ${unidad} · debe ${plata(deuda, monedaVenta)}`} onSeguir={seguir} puedeSeguir={aplicado > 0 && aplicado <= deuda + 0.009}>
      <Opciones opciones={[
        ...(prox ? [{ v: 'cuota' as const, t: `${prox.numero === 0 ? 'El anticipo' : `La cuota ${prox.numero}`}: ${plata(prox.resta, monedaVenta)}`, i: 'calendario' as const, d: `Vence el ${fechaCorta(prox.vence)}` }] : []),
        ...(pendientes.length > 1 ? [{ v: 'dos' as const, t: `Dos cuotas: ${plata(pendientes[0].resta + pendientes[1].resta, monedaVenta)}`, i: 'calendario' as const }] : []),
        ...(pendientes.length > 2 ? [{ v: 'todo' as const, t: `Todo lo que debe: ${plata(deuda, monedaVenta)}`, i: 'cobrar' as const }] : []),
        { v: 'otro' as const, t: 'Otro monto', i: 'editar' as const },
      ]} valor={cuanto} onElegir={(v) => { setCuanto(v); if (v !== 'otro') seguir(); }} />
      {cuanto === 'otro' && <CampoPlata valor={monto} onCambio={setMonto} moneda={monedaVenta} autoFocus />}
      {cuanto === 'otro' && aplicado > deuda + 0.009 && <p className="inf-error">Es más de lo que debe ({plata(deuda, monedaVenta)}).</p>}
    </Paso>;
  if (paso === 'moneda')
    return <Paso n={2} de={4} pregunta="¿En qué moneda pagó?" onSeguir={seguir} puedeSeguir={!otraMoneda || cot > 0} onAtras={atras}>
      <Opciones columnas={2} opciones={[{ v: 'USD', t: 'Dólares', b: 'US$' }, { v: 'ARS', t: 'Pesos', b: '$' }]} valor={moneda} onElegir={(v) => { setMoneda(v as Moneda); if (v === monedaVenta) seguir(); }} />
      {otraMoneda && (
        <>
          <label className="inf-campo">¿A cuánto tomaste el dólar?
            <CampoPlata valor={cotizacion} onCambio={setCotizacion} moneda="ARS" autoFocus />
          </label>
          {cot > 0 && <p className="inf-plan"><b>Paga {plata(paga, moneda)}</b><span>equivale a {plata(aplicado, monedaVenta)}</span></p>}
        </>
      )}
    </Paso>;
  if (paso === 'medio')
    return <Paso n={3} de={4} pregunta="¿Cómo pagó?" onSeguir={seguir} puedeSeguir={!!medio && (medio !== 'cheque' || (!!cheque.numero && !!cheque.fecha))} onAtras={atras}>
      <Opciones columnas={2} opciones={(Object.keys(MEDIOS_COBRO) as MedioCobro[]).map((m) => ({ v: m, t: MEDIOS_COBRO[m], i: m }))} valor={medio} onElegir={(v) => { setMedio(v); if (v !== 'cheque') seguir(); }} />
      {medio === 'cheque' && <Cheque v={cheque} set={(x) => setCheque((c) => ({ ...c, ...x }))} />}
    </Paso>;
  return (
    <Paso n={4} de={4} pregunta="Revisá y registrá el cobro" onSeguir={async () => {
      setEnviando(true);
      const r = await enviar('/api/inf/cobrar', { venta, monto: paga, moneda, cotizacion: otraMoneda ? cotizacion : null, medio, chequeNumero: cheque.numero, chequeBanco: cheque.banco, chequeFecha: cheque.fecha, monedaVenta });
      setEnviando(false);
      if (r) { setListo({ deuda: Number(r.deuda) }); router.refresh(); }
    }} seguir="Registrar cobro" enviando={enviando} onAtras={atras}>
      <dl className="inf-resumen">
        <div><dt>Comprador</dt><dd>{comprador} · {unidad}</dd></div>
        <div className="gran"><dt>Pagó</dt><dd>{plata(paga, moneda)}</dd></div>
        {otraMoneda && <div><dt>Dólar a</dt><dd>{plata(cot, 'ARS')} · equivale a {plata(aplicado, monedaVenta)}</dd></div>}
        <div><dt>Cómo</dt><dd>{medio && MEDIOS_COBRO[medio]}{medio === 'cheque' ? ` N° ${cheque.numero}, se cobra el ${fechaCorta(cheque.fecha)}` : ''}</dd></div>
        <div><dt>Le va a quedar</dt><dd>{deuda - aplicado > 0.009 ? plata(deuda - aplicado, monedaVenta) : 'Nada: termina de pagar'}</dd></div>
      </dl>
    </Paso>
  );
}

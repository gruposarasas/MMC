'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from '../Toast';
import { Marca, Isotipo } from './Logo';
import { Icono, type IconoNombre } from './Iconos';

/** POST con JSON. Devuelve la respuesta o null (y muestra el error). */
export async function enviar(url: string, cuerpo?: object | FormData): Promise<Record<string, unknown> | null> {
  const esForm = cuerpo instanceof FormData;
  const r = await fetch(url, { method: 'POST', headers: esForm ? undefined : { 'content-type': 'application/json' }, body: esForm ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined }).catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!r || !r.ok) {
    toast((j as { error?: string }).error || 'Algo falló. Revisá la conexión y probá de nuevo.');
    return null;
  }
  return j as Record<string, unknown>;
}

/** Barra de arriba: volver, título y la marca chica. */
export function Cabecera({ titulo, volver = '/infinito' }: { titulo: string; volver?: string }) {
  return (
    <header className="inf-cab">
      <Link href={volver} className="inf-volver"><Icono n="izquierda" />Volver</Link>
      <h1>{titulo}</h1>
      <Link href="/infinito" className="inf-cab-marca" aria-label="Inicio"><Isotipo tono="oscuro" /></Link>
    </header>
  );
}

export function Salir() {
  const router = useRouter();
  return <button type="button" className="inf-salir" onClick={async () => { await enviar('/api/inf/salir'); router.refresh(); }}><Icono n="salir" />Salir</button>;
}

const iniciales = (n: string) => {
  const p = n.trim().split(/\s+/);
  return p.length > 1 ? `${p[0][0]}${/^\d+$/.test(p[1]) ? p[1] : p[1][0]}`.toUpperCase() : n.slice(0, 1).toUpperCase();
};

/** Ingreso: tocar el nombre y escribir la clave de 6 números en un teclado grande. */
export function Entrar({ usuarios }: { usuarios: { id: string; nombre: string; rol: string }[] }) {
  const router = useRouter();
  const [quien, setQuien] = useState<{ id: string; nombre: string } | null>(null);
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const entrar = async (c: string) => {
    setEnviando(true);
    const r = await enviar('/api/inf/entrar', { usuario: quien!.id, clave: c });
    setEnviando(false);
    if (r) router.refresh();
    else setClave('');
  };
  const tecla = (t: string) => {
    if (enviando) return;
    if (t === '⌫') return setClave((c) => c.slice(0, -1));
    const c = (clave + t).slice(0, 6);
    setClave(c);
    if (c.length === 6) entrar(c);
  };
  return (
    <main className="inf-entrar">
      <Marca tono="claro" />
      {!quien ? (
        <>
          <h1>¿Quién sos?</h1>
          <div className="inf-lista-gran">
            {usuarios.map((u) => (
              <button key={u.id} type="button" className="inf-usuario" onClick={() => setQuien(u)}>
                <span className="inf-avatar" aria-hidden="true">{iniciales(u.nombre)}</span>
                <span className="inf-opcion-t">{u.nombre}<small>{u.rol === 'dueno' ? 'Dueño' : u.rol === 'carga' ? 'Carga de facturas y remitos' : 'Administración'}</small></span>
                <Icono n="derecha" />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h1>Hola, {quien.nombre}</h1>
          <p className="inf-sub">Escribí tu clave de 6 números</p>
          <div className="inf-puntos" aria-label={`${clave.length} de 6 números`}>{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < clave.length ? 'on' : ''} />)}</div>
          <div className="inf-teclado">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((t, i) => t ? <button key={i} type="button" onClick={() => tecla(t)} aria-label={t === '⌫' ? 'Borrar' : t}>{t === '⌫' ? <Icono n="borrar" /> : t}</button> : <span key={i} />)}
          </div>
          <button type="button" className="inf-link" onClick={() => { setQuien(null); setClave(''); }}>No soy {quien.nombre}</button>
        </>
      )}
    </main>
  );
}

/** Botones grandes para elegir una opción (en vez de listas desplegables). i: ícono · b: un texto corto, como "US$". */
export function Opciones<T extends string>({ opciones, valor, onElegir, columnas = 1 }: { opciones: { v: T; t: string; i?: IconoNombre; b?: string; d?: string }[]; valor?: T | null; onElegir: (v: T) => void; columnas?: 1 | 2 }) {
  return (
    <div className={`inf-opciones c${columnas}`} role="radiogroup">
      {opciones.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={valor === o.v} className={`inf-opcion${valor === o.v ? ' on' : ''}`} onClick={() => onElegir(o.v)}>
          {o.i ? <span className="inf-opcion-i"><Icono n={o.i} /></span> : o.b ? <span className="inf-opcion-i texto">{o.b}</span> : null}
          <span className="inf-opcion-t">{o.t}{o.d && <small>{o.d}</small>}</span>
          {valor === o.v && <Icono n="check" className="inf-opcion-ok" />}
        </button>
      ))}
    </div>
  );
}

/** Un paso de un formulario guiado: la pregunta grande arriba y los botones de seguir y volver abajo. */
export function Paso({ n, de, pregunta, ayuda, children, onSeguir, seguir = 'Siguiente', puedeSeguir = true, onAtras, enviando }: {
  n: number; de: number; pregunta: string; ayuda?: string; children: React.ReactNode; onSeguir?: () => void; seguir?: string; puedeSeguir?: boolean; onAtras?: () => void; enviando?: boolean;
}) {
  return (
    <section className="inf-paso">
      <div className="inf-progreso" aria-hidden="true"><i style={{ width: `${(n / de) * 100}%` }} /></div>
      <p className="inf-paso-n">Paso {n} de {de}</p>
      <h2>{pregunta}</h2>
      {ayuda && <p className="inf-sub">{ayuda}</p>}
      <div className="inf-paso-cuerpo">{children}</div>
      <div className="inf-paso-botones">
        {onSeguir && <button type="button" className="inf-btn" disabled={!puedeSeguir || enviando} onClick={onSeguir}>{enviando ? 'Guardando…' : seguir}</button>}
        {onAtras && <button type="button" className="inf-btn linea" onClick={onAtras}>Atrás</button>}
      </div>
    </section>
  );
}

/** Pantalla final de "listo". */
export function Listo({ titulo, detalle, botones }: { titulo: string; detalle?: React.ReactNode; botones: { t: string; href?: string; onClick?: () => void; linea?: boolean }[] }) {
  return (
    <section className="inf-listo" role="alert">
      <div className="inf-listo-ok" aria-hidden="true"><Icono n="check" /></div>
      <h2>{titulo}</h2>
      {detalle && <div className="inf-listo-d">{detalle}</div>}
      <div className="inf-paso-botones">
        {botones.map((b) => b.href
          ? <Link key={b.t} href={b.href} className={`inf-btn${b.linea ? ' linea' : ''}`}>{b.t}</Link>
          : <button key={b.t} type="button" className={`inf-btn${b.linea ? ' linea' : ''}`} onClick={b.onClick}>{b.t}</button>)}
      </div>
    </section>
  );
}

/** Campo de plata grande, con el símbolo de la moneda. */
export function CampoPlata({ valor, onCambio, moneda, id, autoFocus }: { valor: string; onCambio: (v: string) => void; moneda: 'ARS' | 'USD'; id?: string; autoFocus?: boolean }) {
  return (
    <div className="inf-plata">
      <span aria-hidden="true">{moneda === 'USD' ? 'US$' : '$'}</span>
      <input id={id} inputMode="decimal" autoComplete="off" autoFocus={autoFocus} placeholder="0" value={valor}
        onChange={(e) => {
          // Puntos de miles mientras escribe; la coma es para los centavos.
          const crudo = e.target.value.replace(/[^\d,]/g, '');
          const [ent, dec] = crudo.split(',');
          const entero = ent ? Number(ent).toLocaleString('es-AR') : '';
          onCambio(dec !== undefined ? `${entero || '0'},${dec.slice(0, 2)}` : entero);
        }} />
    </div>
  );
}

export function Cheque({ v, set }: { v: { numero: string; banco: string; fecha: string }; set: (x: Partial<{ numero: string; banco: string; fecha: string }>) => void }) {
  return (
    <div className="inf-cheque">
      <label>Número del cheque<input inputMode="numeric" value={v.numero} onChange={(e) => set({ numero: e.target.value.replace(/[^\d-]/g, '').slice(0, 30) })} /></label>
      <label>Banco<input value={v.banco} onChange={(e) => set({ banco: e.target.value.slice(0, 60) })} placeholder="Ej.: Nación" /></label>
      <label>Fecha de cobro<input type="date" value={v.fecha} onChange={(e) => set({ fecha: e.target.value })} /></label>
    </div>
  );
}

/** Botón que confirma, pide un motivo y hace un POST. */
export function BotonAccion({ url, cuerpo, texto, pregunta, pideMotivo, ok, clase = 'inf-btn linea', alTerminar }: {
  url: string; cuerpo: object; texto: string; pregunta?: string; pideMotivo?: string; ok: string; clase?: string; alTerminar?: (r: Record<string, unknown>) => void;
}) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  return (
    <button type="button" className={clase} disabled={enviando} onClick={async () => {
      let motivo: string | null = '';
      if (pideMotivo) { motivo = prompt(pideMotivo); if (motivo === null) return; }
      else if (pregunta && !confirm(pregunta)) return;
      setEnviando(true);
      const r = await enviar(url, { ...cuerpo, motivo });
      setEnviando(false);
      if (r) { toast(ok); alTerminar?.(r); router.refresh(); }
    }}>{enviando ? 'Un momento…' : texto}</button>
  );
}

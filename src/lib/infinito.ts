// Infinito Desarrollos (demo): textos, formatos y cálculos que usan las pantallas y el servidor.

export type Moneda = 'ARS' | 'USD';
export const MONEDAS: Record<Moneda, { corto: string; largo: string }> = {
  ARS: { corto: '$', largo: 'Pesos' },
  USD: { corto: 'US$', largo: 'Dólares' },
};
export const esMoneda = (m: unknown): m is Moneda => m === 'ARS' || m === 'USD';

/** "US$ 1.400" · "$ 2.350,50" */
export function plata(n: number, m: Moneda = 'ARS') {
  const v = Math.round(Number(n || 0) * 100) / 100;
  const txt = v.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
  return `${MONEDAS[m].corto} ${txt}`;
}

/** "1400,5" o "1.400,50" → 1400.5 */
export function leerMonto(s: string | number | null | undefined) {
  if (typeof s === 'number') return s;
  const t = String(s ?? '').trim().replace(/[^\d.,]/g, '');
  if (!t) return 0;
  // Con coma: la coma es decimal y los puntos son de miles. Sin coma: los puntos son de miles.
  const n = t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t.replace(/\./g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export const ZONA = 'America/Argentina/Mendoza';
export const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: ZONA });
/** 'aaaa-mm-dd' → 'dd/mm/aaaa' */
export const fecha = (d: string | null | undefined) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
/** 'aaaa-mm-dd' → '4 de diciembre' */
export function fechaLinda(d: string) {
  const [a, m, dia] = d.slice(0, 10).split('-').map(Number);
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${dia} de ${MESES[m - 1]}${a !== Number(hoy().slice(0, 4)) ? ` de ${a}` : ''}`;
}
export function sumarDias(d: string, n: number) {
  const f = new Date(`${d}T12:00:00Z`);
  f.setUTCDate(f.getUTCDate() + n);
  return f.toISOString().slice(0, 10);
}
/** Mismo día del mes siguiente (o el último día si no existe), como hace la base. */
export function sumarMeses(d: string, n: number) {
  const [a, m, dia] = d.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  const f = new Date(Date.UTC(a, m - 1 + n, Math.min(dia, ultimo)));
  return f.toISOString().slice(0, 10);
}

export type TipoCompra = 'materiales' | 'mano_obra' | 'otros';
export const TIPOS_COMPRA: Record<TipoCompra, { nombre: string; icono: 'materiales' | 'mano_obra' | 'otros' }> = {
  materiales: { nombre: 'Materiales', icono: 'materiales' },
  mano_obra: { nombre: 'Mano de obra', icono: 'mano_obra' },
  otros: { nombre: 'Otros gastos', icono: 'otros' },
};

export type MedioPago = 'a_pagar' | 'efectivo' | 'transferencia' | 'cheque';
export const MEDIOS: Record<MedioPago, { nombre: string; icono: 'reloj' | 'efectivo' | 'transferencia' | 'cheque' }> = {
  a_pagar: { nombre: 'Queda a pagar', icono: 'reloj' },
  efectivo: { nombre: 'Efectivo', icono: 'efectivo' },
  transferencia: { nombre: 'Transferencia', icono: 'transferencia' },
  cheque: { nombre: 'Cheque', icono: 'cheque' },
};

export const TIPOS_UNIDAD: Record<string, { uno: string; varios: string }> = {
  lote: { uno: 'Lote', varios: 'Lotes' },
  duplex: { uno: 'Dúplex', varios: 'Dúplex' },
  casa: { uno: 'Casa', varios: 'Casas' },
  depto: { uno: 'Departamento', varios: 'Departamentos' },
  local: { uno: 'Local', varios: 'Locales' },
  cochera: { uno: 'Cochera', varios: 'Cocheras' },
};
export const ESTADOS_UNIDAD = {
  disponible: 'Disponible',
  reservada: 'Reservada',
  vendida: 'Vendida',
} as const;
export type EstadoUnidad = keyof typeof ESTADOS_UNIDAD;

/** Nombre para comparar proveedores: sin mayúsculas, acentos ni espacios de más. */
export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();

/** El plan de pagos, igual que lo calcula la base al vender (para mostrarlo antes de confirmar). */
export function calcularPlan(precio: number, anticipo: number, cuotas: number, interes: number, tipo: 'mensual' | 'total') {
  const financiado = Math.max(0, precio - anticipo);
  if (!cuotas || financiado <= 0) return { financiado, totalCuotas: 0, cuota: 0, ultima: 0, total: anticipo };
  const totalCuotas = Math.round(financiado * (1 + (interes / 100) * (tipo === 'total' ? 1 : cuotas)));
  const cuota = Math.round(totalCuotas / cuotas);
  return { financiado, totalCuotas, cuota, ultima: totalCuotas - cuota * (cuotas - 1), total: anticipo + totalCuotas };
}

export const MEDIOS_COBRO = { efectivo: 'Efectivo', transferencia: 'Transferencia', cheque: 'Cheque' } as const;
export type MedioCobro = keyof typeof MEDIOS_COBRO;

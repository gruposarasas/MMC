import { plata, fecha, type Moneda } from '@/lib/infinito';

/** Link de WhatsApp para recordarle una cuota al comprador (se abre con el mensaje armado). */
export function recordatorio(c: { comprador: string; telefono: string; numero: number; vence: string; resta: number; moneda: Moneda; unidad: string }, hoy: string) {
  let n = c.telefono.replace(/\D/g, '').replace(/^0+/, '');
  if (n.length === 10) n = `549${n}`;
  const cuota = c.numero === 0 ? 'el anticipo' : `la cuota ${c.numero}`;
  const cuando = c.vence < hoy ? `venció el ${fecha(c.vence)}` : `vence el ${fecha(c.vence)}`;
  const txt = `Hola ${c.comprador.split(' ')[0]}, te escribimos de Infinito Desarrollos. Te recordamos que ${cuota} de ${c.unidad} (${plata(c.resta, c.moneda)}) ${cuando}. ¡Gracias!`;
  return `https://wa.me/${n}?text=${encodeURIComponent(txt)}`;
}

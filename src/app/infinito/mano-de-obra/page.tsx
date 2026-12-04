import { redirect } from 'next/navigation';

/** Compras y Mano de obra ahora son un solo lugar: Gastos. */
export default function Antes() {
  redirect('/infinito/gastos');
}

// Piezas de servidor comunes de Infinito.
import { usuarios } from '@/lib/infinito-servidor';
import { Entrar } from './Comun';

export const META = (titulo: string) => ({ title: `${titulo} · Infinito Desarrollos`, manifest: '/infinito/app.webmanifest' });

/** Pantalla de ingreso: los usuarios activos, para tocar el nombre. */
export async function PantallaEntrar() {
  const us = (await usuarios()).filter((u) => u.activo).map(({ id, nombre, rol }) => ({ id, nombre, rol }));
  return <Entrar usuarios={us} />;
}

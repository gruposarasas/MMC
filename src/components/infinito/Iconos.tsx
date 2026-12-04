// Íconos de línea de Infinito (24 × 24, trazo fino, del color del texto). Reemplazan a los emojis: más sobrios y parejos.

const P = {
  compras: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  ventas: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></>,
  mano_obra: <><path d="M13.5 4.5l6 6-2.5 2.5-6-6z" /><path d="M11 7l-1.5-1.5L12 3l2 1.5" /><path d="M13 10.5L4.5 19a1.6 1.6 0 0 0 2.3 2.3l8.5-8.5" /></>,
  resumen: <><path d="M4 20h16" /><path d="M7 16v-4M12 16V7M17 16v-7" /></>,
  ajustes: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  calendario: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></>,
  cheque: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 11h6M7 14h3M15 14h2" /></>,
  efectivo: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6.5 9.5v5M17.5 9.5v5" /></>,
  transferencia: <><path d="M4 9h14l-3-3" /><path d="M20 15H6l3 3" /></>,
  reloj: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  factura: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5M10 16h5" /></>,
  remito: <><path d="M3 6h11v10H3z" /><path d="M14 9h4l3 3.5V16h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></>,
  materiales: <><rect x="3" y="6" width="18" height="12" rx="1" /><path d="M3 10h18M3 14h18M9 6v4M15 10v4M9 14v4" /></>,
  otros: <><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></>,
  persona: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  camara: <><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  derecha: <path d="M9 5l7 7-7 7" />,
  izquierda: <path d="M15 5l-7 7 7 7" />,
  mas: <path d="M12 5v14M5 12h14" />,
  buscar: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.3-4.3" /></>,
  cobrar: <><circle cx="12" cy="12" r="8.5" /><path d="M14.6 9.4c-.5-.9-1.4-1.4-2.6-1.4-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.2 0-2.2-.5-2.6-1.4M12 6.5V8M12 16v1.5" /></>,
  llave: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l2.5 2.5M18.5 4.5L21 7" /></>,
  reservar: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  mensaje: <path d="M4 20l1.4-4A8 8 0 1 1 8.5 19z" />,
  editar: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>,
  salir: <><path d="M14 4h5v16h-5" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
  obra: <><path d="M3 20h18" /><path d="M6 20V6h8v14M14 10h4v10" /><path d="M9 9h2M9 13h2M9 17h2" /></>,
  dia: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  pago: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  documento: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /></>,
  imprimir: <><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></>,
  unir: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  alerta: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5.5M12 16.2v.3" /></>,
  borrar: <><path d="M9 6h11v12H9l-5-6z" /><path d="M12.5 9.5l5 5M17.5 9.5l-5 5" /></>,
} satisfies Record<string, React.ReactNode>;
export type IconoNombre = keyof typeof P;

export function Icono({ n, className }: { n: IconoNombre; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`inf-ico${className ? ` ${className}` : ''}`} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[n]}
    </svg>
  );
}

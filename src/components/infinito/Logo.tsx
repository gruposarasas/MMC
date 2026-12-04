// Marca de Infinito Desarrollos: el isotipo (bandas en zigzag a 2:1 y dos rombos) redibujado en vector
// a partir del logo, y la palabra INFINITO con el isotipo en lugar de la segunda N.

const BANDA = (o: number) => `0,${80 + o} 160,${o} 500,${170 + o} 660,${90 + o} 660,${162 + o} 500,${242 + o} 160,${72 + o} 0,${152 + o}`;

/** tono "claro": para fondos oscuros (arena y blanco, como en Instagram). "oscuro": para fondos claros. */
export function Isotipo({ tono = 'claro', className, titulo }: { tono?: 'claro' | 'oscuro'; className?: string; titulo?: string }) {
  const [a, b] = tono === 'claro' ? ['#D0C4AC', '#EEEDE8'] : ['#A89A7C', '#585448'];
  return (
    <svg viewBox="0 0 660 450" className={className} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
      <polygon points={BANDA(0)} fill={a} />
      <polygon points={BANDA(104)} fill={b} />
      <polygon points={BANDA(208)} fill={a} />
      <polygon points="370,75 500,10 630,75 500,140" fill={b} />
      <polygon points="30,377 160,312 290,377 160,442" fill={b} />
    </svg>
  );
}

/** INFI[isotipo]ITO + DESARROLLOS. */
export function Marca({ tono = 'claro', chica }: { tono?: 'claro' | 'oscuro'; chica?: boolean }) {
  return (
    <span className={`inf-wm ${tono}${chica ? ' chica' : ''}`} role="img" aria-label="Infinito Desarrollos">
      <span className="inf-wm-p" aria-hidden="true">INFI<Isotipo tono={tono} className="inf-wm-n" />ITO</span>
      {!chica && <span className="inf-wm-d" aria-hidden="true">DESARROLLOS</span>}
    </span>
  );
}

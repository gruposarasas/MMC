/** Para agregar Infinito a la pantalla de inicio del celular. */
export function GET() {
  return Response.json({
    name: 'Infinito Desarrollos',
    short_name: 'Infinito',
    lang: 'es-AR',
    start_url: '/infinito',
    scope: '/infinito',
    display: 'standalone',
    background_color: '#F5F3EE',
    theme_color: '#1B1A17',
    icons: [
      { src: '/infinito/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/infinito/icono-180.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
    ],
  }, { headers: { 'Content-Type': 'application/manifest+json' } });
}

-- Infinito: un solo lugar de Gastos (en vez de Compras y Mano de obra por separado).
-- Cada gasto: proveedor, qué se pagó, fecha y monto (pesos o dólares), con foto del comprobante opcional.
-- Se suma solo en el Resumen. Las tablas inf_compras e inf_personal quedan sin uso (estaban vacías).

create table public.inf_gastos (
  id             uuid primary key default gen_random_uuid(),
  numero         bigint generated always as identity (start with 1) unique,
  obra_id        uuid not null references public.inf_obras (id),
  proveedor_id   uuid not null references public.inf_proveedores (id),
  fecha          date not null default hoy_mendoza(),
  descripcion    text not null default '' check (length(descripcion) <= 300),
  moneda         text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  monto          numeric(16,2) not null check (monto > 0),
  foto           text,
  foto_tipo      text,
  anulado        boolean not null default false,
  anulado_motivo text not null default '' check (length(anulado_motivo) <= 200),
  anulado_por    uuid references public.inf_usuarios (id),
  anulado_at     timestamptz,
  cargado_por    uuid references public.inf_usuarios (id),
  created_at     timestamptz not null default now()
);
create index inf_gastos_obra on public.inf_gastos (obra_id, fecha desc);
create index inf_gastos_proveedor on public.inf_gastos (proveedor_id);

alter table public.inf_gastos enable row level security;
revoke all on public.inf_gastos from anon, authenticated;

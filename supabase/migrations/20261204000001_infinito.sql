-- Infinito Desarrollos (demo), en /infinito: gestión simple de una desarrolladora.
--   · Compras: facturas, remitos y pagos de mano de obra, por obra, con foto del comprobante.
--   · Ventas: unidades (lotes, dúplex…), con plan de pagos (anticipo + cuotas con interés elegido en cada venta)
--     y cobros en pesos o dólares, en efectivo, transferencia o cheque.
--   · Mano de obra: obreros y contratistas con su valor por día o por semana.
-- Todo pasa por el servidor con la service role: RLS activado, sin políticas, sin permisos para anon/authenticated.
-- Las claves de los usuarios NO van acá (el repositorio es público): se cargan aparte o desde la app.

create table public.inf_usuarios (
  id             uuid primary key default gen_random_uuid(),
  rol            text not null check (rol in ('dueno', 'admin')),
  nombre         text not null check (length(nombre) between 2 and 40),
  orden          integer not null default 1,
  clave_hash     text,
  clave_version  integer not null default 1,      -- cambiar la clave cierra las sesiones abiertas
  activo         boolean not null default true,
  ultimo_ingreso timestamptz,
  created_at     timestamptz not null default now()
);
insert into public.inf_usuarios (rol, nombre, orden) values ('dueno', 'Dueño', 1), ('admin', 'Administrador 1', 2), ('admin', 'Administrador 2', 3);

create table public.inf_obras (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null unique check (length(nombre) between 2 and 80),
  direccion  text not null default '' check (length(direccion) <= 200),
  activa     boolean not null default true,
  orden      integer not null default 1,
  created_at timestamptz not null default now()
);

create table public.inf_proveedores (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null check (length(nombre) between 2 and 80),
  norma      text not null unique,             -- nombre sin mayúsculas, acentos ni espacios de más (para no repetir)
  telefono   text not null default '' check (length(telefono) <= 30),
  activo     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.inf_personal (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null check (length(nombre) between 2 and 80),
  oficio     text not null default '' check (length(oficio) <= 60),
  telefono   text not null default '' check (length(telefono) <= 30),
  pago_por   text not null default 'dia' check (pago_por in ('dia', 'semana')),
  valor      numeric(14,2) not null default 0 check (valor >= 0),
  moneda     text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  activo     boolean not null default true,
  created_at timestamptz not null default now()
);

-- Compras: factura (con monto), remito (lo que llegó, sin monto; después se une a su factura) o pago de mano de obra.
create table public.inf_compras (
  id             uuid primary key default gen_random_uuid(),
  numero         bigint generated always as identity (start with 1) unique,
  obra_id        uuid not null references public.inf_obras (id),
  tipo           text not null check (tipo in ('materiales', 'mano_obra', 'otros')),
  documento      text not null check (documento in ('factura', 'remito', 'pago')),
  proveedor_id   uuid references public.inf_proveedores (id),
  persona_id     uuid references public.inf_personal (id),
  fecha          date not null default hoy_mendoza(),
  comprobante    text not null default '' check (length(comprobante) <= 40),
  detalle        text not null default '' check (length(detalle) <= 300),
  moneda         text not null default 'ARS' check (moneda in ('ARS', 'USD')),
  monto          numeric(16,2) check (monto is null or monto > 0),
  dias           numeric(6,2) check (dias is null or dias > 0),
  pago           text check (pago in ('a_pagar', 'efectivo', 'transferencia', 'cheque')),
  pagado         boolean not null default false,
  pagado_el      date,
  cheque_numero  text not null default '' check (length(cheque_numero) <= 30),
  cheque_banco   text not null default '' check (length(cheque_banco) <= 60),
  cheque_fecha   date,
  factura_id     uuid references public.inf_compras (id) on delete set null,
  foto           text,
  foto_tipo      text,
  anulada        boolean not null default false,
  anulada_motivo text not null default '' check (length(anulada_motivo) <= 200),
  anulada_por    uuid references public.inf_usuarios (id),
  anulada_at     timestamptz,
  cargado_por    uuid references public.inf_usuarios (id),
  created_at     timestamptz not null default now(),
  check (documento = 'remito' or monto is not null),
  check (documento <> 'pago' or persona_id is not null)
);
create index inf_compras_obra on public.inf_compras (obra_id, fecha desc);
create index inf_compras_proveedor on public.inf_compras (proveedor_id);
create index inf_compras_persona on public.inf_compras (persona_id);

create table public.inf_unidades (
  id            uuid primary key default gen_random_uuid(),
  obra_id       uuid not null references public.inf_obras (id),
  tipo          text not null check (tipo in ('lote', 'duplex', 'casa', 'depto', 'local', 'cochera')),
  numero        integer not null default 0,
  nombre        text not null check (length(nombre) between 1 and 60),
  m2            numeric(10,2) check (m2 is null or m2 > 0),
  precio        numeric(16,2) check (precio is null or precio > 0),
  moneda        text not null default 'USD' check (moneda in ('ARS', 'USD')),
  estado        text not null default 'disponible' check (estado in ('disponible', 'reservada', 'vendida')),
  reserva       text not null default '' check (length(reserva) <= 200),
  notas         text not null default '' check (length(notas) <= 300),
  created_at    timestamptz not null default now(),
  unique (obra_id, nombre)
);
create index inf_unidades_obra on public.inf_unidades (obra_id, tipo, numero);

-- Barrio Ozamis: 150 lotes y 10 dúplex (los precios y metros se cargan en la app).
with o as (insert into public.inf_obras (nombre, orden) values ('Barrio Ozamis', 1) returning id)
insert into public.inf_unidades (obra_id, tipo, numero, nombre)
select o.id, 'lote', g, 'Lote ' || g from o, generate_series(1, 150) g
union all
select o.id, 'duplex', g, 'Dúplex ' || g from o, generate_series(1, 10) g;

-- Ventas: precio, anticipo y cuotas con el interés que se pacta en cada venta (por mes o total).
create table public.inf_ventas (
  id                 uuid primary key default gen_random_uuid(),
  numero             bigint generated always as identity (start with 1) unique,
  unidad_id          uuid not null references public.inf_unidades (id),
  comprador          text not null check (length(comprador) between 2 and 120),
  documento          text not null default '' check (length(documento) <= 20),
  telefono           text not null default '' check (length(telefono) <= 30),
  fecha              date not null default hoy_mendoza(),
  moneda             text not null check (moneda in ('ARS', 'USD')),
  precio             numeric(16,2) not null check (precio > 0),
  anticipo           numeric(16,2) not null default 0 check (anticipo >= 0),
  cuotas             integer not null default 0 check (cuotas between 0 and 360),
  interes            numeric(7,3) not null default 0 check (interes between 0 and 1000),
  interes_tipo       text not null default 'mensual' check (interes_tipo in ('mensual', 'total')),
  total              numeric(16,2) not null,            -- lo que paga en total (anticipo + cuotas con interés)
  primer_vencimiento date,
  notas              text not null default '' check (length(notas) <= 300),
  anulada            boolean not null default false,
  anulada_motivo     text not null default '' check (length(anulada_motivo) <= 200),
  anulada_at         timestamptz,
  cargado_por        uuid references public.inf_usuarios (id),
  created_at         timestamptz not null default now()
);
create unique index inf_ventas_unidad_activa on public.inf_ventas (unidad_id) where not anulada;

-- Plan de pagos: la cuota 0 es el anticipo (o el pago de contado).
create table public.inf_cuotas (
  id       uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.inf_ventas (id) on delete cascade,
  numero   integer not null check (numero >= 0),
  vence    date not null,
  monto    numeric(16,2) not null check (monto > 0),
  cobrado  numeric(16,2) not null default 0 check (cobrado >= 0 and cobrado <= monto),
  unique (venta_id, numero)
);
create index inf_cuotas_vence on public.inf_cuotas (vence);

-- Cobros: en la moneda en que pagó (con la cotización si no es la de la venta) y el medio; se aplican a las cuotas.
create table public.inf_cobros (
  id             uuid primary key default gen_random_uuid(),
  numero         bigint generated always as identity (start with 1) unique,
  venta_id       uuid not null references public.inf_ventas (id),
  fecha          date not null default hoy_mendoza(),
  monto          numeric(16,2) not null check (monto > 0),
  moneda         text not null check (moneda in ('ARS', 'USD')),
  cotizacion     numeric(14,4) check (cotizacion is null or cotizacion > 0),
  aplicado       numeric(16,2) not null check (aplicado > 0),   -- en la moneda de la venta
  medio          text not null check (medio in ('efectivo', 'transferencia', 'cheque')),
  cheque_numero  text not null default '' check (length(cheque_numero) <= 30),
  cheque_banco   text not null default '' check (length(cheque_banco) <= 60),
  cheque_fecha   date,
  cheque_estado  text check (cheque_estado in ('en_cartera', 'depositado', 'rechazado')),
  notas          text not null default '' check (length(notas) <= 300),
  anulado        boolean not null default false,
  anulado_motivo text not null default '' check (length(anulado_motivo) <= 200),
  anulado_at     timestamptz,
  anulado_por    uuid references public.inf_usuarios (id),
  cargado_por    uuid references public.inf_usuarios (id),
  created_at     timestamptz not null default now()
);
create index inf_cobros_venta on public.inf_cobros (venta_id);

create table public.inf_imputaciones (
  cobro_id uuid not null references public.inf_cobros (id) on delete cascade,
  cuota_id uuid not null references public.inf_cuotas (id) on delete cascade,
  monto    numeric(16,2) not null check (monto > 0),
  primary key (cobro_id, cuota_id)
);

-- Vender una unidad: bloquea la unidad (dos personas a la vez no la venden dos veces) y arma el plan de pagos.
create function public.inf_vender(
  p_unidad uuid, p_comprador text, p_documento text, p_telefono text, p_fecha date, p_moneda text, p_precio numeric,
  p_anticipo numeric, p_cuotas integer, p_interes numeric, p_interes_tipo text, p_primer_vencimiento date, p_notas text, p_usuario uuid)
returns jsonb
language plpgsql set search_path = public, pg_temp
as $$
declare
  u inf_unidades%rowtype;
  v inf_ventas%rowtype;
  financiado numeric;
  total_fin numeric := 0;
  cuota numeric;
  i integer;
begin
  select * into u from inf_unidades where id = p_unidad for update;
  if not found then return jsonb_build_object('estado', 'no_existe'); end if;
  if u.estado = 'vendida' or exists (select 1 from inf_ventas where unidad_id = u.id and not anulada) then
    return jsonb_build_object('estado', 'ya_vendida');
  end if;
  if p_precio is null or p_precio <= 0 then return jsonb_build_object('estado', 'precio_invalido'); end if;
  if coalesce(p_anticipo, 0) < 0 or coalesce(p_anticipo, 0) > p_precio then return jsonb_build_object('estado', 'anticipo_invalido'); end if;
  if coalesce(p_cuotas, 0) < 0 or coalesce(p_cuotas, 0) > 360 then return jsonb_build_object('estado', 'cuotas_invalidas'); end if;
  financiado := p_precio - coalesce(p_anticipo, 0);
  if coalesce(p_cuotas, 0) = 0 and financiado > 0 then return jsonb_build_object('estado', 'falta_plan'); end if;
  if p_cuotas > 0 and financiado <= 0 then return jsonb_build_object('estado', 'cuotas_sin_saldo'); end if;
  if p_cuotas > 0 and p_primer_vencimiento is null then return jsonb_build_object('estado', 'falta_vencimiento'); end if;

  if p_cuotas > 0 then
    total_fin := round(financiado * (1 + coalesce(p_interes, 0) / 100.0 * (case when p_interes_tipo = 'total' then 1 else p_cuotas end)));
  end if;

  insert into inf_ventas (unidad_id, comprador, documento, telefono, fecha, moneda, precio, anticipo, cuotas, interes, interes_tipo,
                          total, primer_vencimiento, notas, cargado_por)
  values (u.id, trim(p_comprador), coalesce(trim(p_documento), ''), coalesce(trim(p_telefono), ''), coalesce(p_fecha, hoy_mendoza()),
          p_moneda, p_precio, coalesce(p_anticipo, 0), coalesce(p_cuotas, 0), coalesce(p_interes, 0), coalesce(p_interes_tipo, 'mensual'),
          coalesce(p_anticipo, 0) + total_fin, case when p_cuotas > 0 then p_primer_vencimiento end, coalesce(trim(p_notas), ''), p_usuario)
  returning * into v;

  if coalesce(p_anticipo, 0) > 0 then
    insert into inf_cuotas (venta_id, numero, vence, monto) values (v.id, 0, v.fecha, p_anticipo);
  end if;
  if p_cuotas > 0 then
    cuota := round(total_fin / p_cuotas);
    for i in 1 .. p_cuotas loop
      insert into inf_cuotas (venta_id, numero, vence, monto)
      values (v.id, i, (p_primer_vencimiento + make_interval(months => i - 1))::date,
              case when i = p_cuotas then total_fin - cuota * (p_cuotas - 1) else cuota end);
    end loop;
  end if;

  update inf_unidades set estado = 'vendida', reserva = '' where id = u.id;
  return jsonb_build_object('estado', 'ok', 'id', v.id, 'numero', v.numero, 'total', v.total);
end $$;

-- Registrar un cobro: lo convierte a la moneda de la venta si hace falta y lo aplica a las cuotas, de la más vieja a la más nueva.
create function public.inf_cobrar(
  p_venta uuid, p_fecha date, p_monto numeric, p_moneda text, p_cotizacion numeric, p_medio text,
  p_cheque_numero text, p_cheque_banco text, p_cheque_fecha date, p_notas text, p_usuario uuid)
returns jsonb
language plpgsql set search_path = public, pg_temp
as $$
declare
  v inf_ventas%rowtype;
  c inf_cobros%rowtype;
  q record;
  aplicado numeric;
  deuda numeric;
  resto numeric;
  toma numeric;
begin
  select * into v from inf_ventas where id = p_venta for update;
  if not found then return jsonb_build_object('estado', 'no_existe'); end if;
  if v.anulada then return jsonb_build_object('estado', 'anulada'); end if;
  if p_monto is null or p_monto <= 0 then return jsonb_build_object('estado', 'monto_invalido'); end if;
  if p_medio = 'cheque' and (coalesce(trim(p_cheque_numero), '') = '' or p_cheque_fecha is null) then
    return jsonb_build_object('estado', 'falta_cheque');
  end if;

  if p_moneda = v.moneda then
    aplicado := p_monto;
  elsif p_cotizacion is null or p_cotizacion <= 0 then
    return jsonb_build_object('estado', 'falta_cotizacion');
  elsif v.moneda = 'USD' then
    aplicado := round(p_monto / p_cotizacion, 2);   -- pagó en pesos una venta en dólares
  else
    aplicado := round(p_monto * p_cotizacion, 2);   -- pagó en dólares una venta en pesos
  end if;
  if aplicado <= 0 then return jsonb_build_object('estado', 'monto_invalido'); end if;

  select coalesce(sum(monto - cobrado), 0) into deuda from inf_cuotas where venta_id = v.id;
  if aplicado > deuda + 0.009 then return jsonb_build_object('estado', 'excede', 'deuda', deuda); end if;

  insert into inf_cobros (venta_id, fecha, monto, moneda, cotizacion, aplicado, medio, cheque_numero, cheque_banco, cheque_fecha,
                          cheque_estado, notas, cargado_por)
  values (v.id, coalesce(p_fecha, hoy_mendoza()), p_monto, p_moneda, case when p_moneda <> v.moneda then p_cotizacion end, aplicado, p_medio,
          coalesce(trim(p_cheque_numero), ''), coalesce(trim(p_cheque_banco), ''), case when p_medio = 'cheque' then p_cheque_fecha end,
          case when p_medio = 'cheque' then 'en_cartera' end, coalesce(trim(p_notas), ''), p_usuario)
  returning * into c;

  resto := least(aplicado, deuda);
  for q in select * from inf_cuotas where venta_id = v.id and cobrado < monto order by numero for update loop
    exit when resto <= 0;
    toma := least(resto, q.monto - q.cobrado);
    update inf_cuotas set cobrado = cobrado + toma where id = q.id;
    insert into inf_imputaciones (cobro_id, cuota_id, monto) values (c.id, q.id, toma);
    resto := resto - toma;
  end loop;

  return jsonb_build_object('estado', 'ok', 'id', c.id, 'numero', c.numero, 'aplicado', aplicado, 'deuda', deuda - least(aplicado, deuda));
end $$;

-- Anular un cobro (error de carga o cheque rechazado): las cuotas vuelven a quedar como estaban.
create function public.inf_anular_cobro(p_cobro uuid, p_motivo text, p_usuario uuid, p_rechazado boolean)
returns jsonb
language plpgsql set search_path = public, pg_temp
as $$
declare c inf_cobros%rowtype; i record;
begin
  select * into c from inf_cobros where id = p_cobro for update;
  if not found then return jsonb_build_object('estado', 'no_existe'); end if;
  if c.anulado then return jsonb_build_object('estado', 'ya_anulado'); end if;
  perform 1 from inf_ventas where id = c.venta_id for update;
  for i in select * from inf_imputaciones where cobro_id = c.id loop
    update inf_cuotas set cobrado = greatest(0, cobrado - i.monto) where id = i.cuota_id;
  end loop;
  delete from inf_imputaciones where cobro_id = c.id;
  update inf_cobros set anulado = true, anulado_at = now(), anulado_por = p_usuario,
         anulado_motivo = left(coalesce(trim(p_motivo), ''), 200),
         cheque_estado = case when p_rechazado and medio = 'cheque' then 'rechazado' else cheque_estado end
   where id = c.id;
  return jsonb_build_object('estado', 'ok');
end $$;

-- Anular una venta (solo si no tiene cobros vigentes): la unidad vuelve a estar disponible.
create function public.inf_anular_venta(p_venta uuid, p_motivo text)
returns jsonb
language plpgsql set search_path = public, pg_temp
as $$
declare v inf_ventas%rowtype;
begin
  select * into v from inf_ventas where id = p_venta for update;
  if not found then return jsonb_build_object('estado', 'no_existe'); end if;
  if v.anulada then return jsonb_build_object('estado', 'ya_anulada'); end if;
  if exists (select 1 from inf_cobros where venta_id = v.id and not anulado) then return jsonb_build_object('estado', 'tiene_cobros'); end if;
  update inf_ventas set anulada = true, anulada_at = now(), anulada_motivo = left(coalesce(trim(p_motivo), ''), 200) where id = v.id;
  update inf_unidades set estado = 'disponible' where id = v.unidad_id;
  return jsonb_build_object('estado', 'ok');
end $$;

-- Fotos de facturas y remitos: bucket privado (se ven con links temporales desde el servidor).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('infinito', 'infinito', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

alter table public.inf_usuarios     enable row level security;
alter table public.inf_obras        enable row level security;
alter table public.inf_proveedores  enable row level security;
alter table public.inf_personal     enable row level security;
alter table public.inf_compras      enable row level security;
alter table public.inf_unidades     enable row level security;
alter table public.inf_ventas       enable row level security;
alter table public.inf_cuotas       enable row level security;
alter table public.inf_cobros       enable row level security;
alter table public.inf_imputaciones enable row level security;
revoke all on public.inf_usuarios, public.inf_obras, public.inf_proveedores, public.inf_personal, public.inf_compras,
              public.inf_unidades, public.inf_ventas, public.inf_cuotas, public.inf_cobros, public.inf_imputaciones from anon, authenticated;
revoke execute on function public.inf_vender(uuid, text, text, text, date, text, numeric, numeric, integer, numeric, text, date, text, uuid) from public, anon, authenticated;
revoke execute on function public.inf_cobrar(uuid, date, numeric, text, numeric, text, text, text, date, text, uuid) from public, anon, authenticated;
revoke execute on function public.inf_anular_cobro(uuid, text, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.inf_anular_venta(uuid, text) from public, anon, authenticated;
grant execute on function public.inf_vender(uuid, text, text, text, date, text, numeric, numeric, integer, numeric, text, date, text, uuid) to service_role;
grant execute on function public.inf_cobrar(uuid, date, numeric, text, numeric, text, text, text, date, text, uuid) to service_role;
grant execute on function public.inf_anular_cobro(uuid, text, uuid, boolean) to service_role;
grant execute on function public.inf_anular_venta(uuid, text) to service_role;

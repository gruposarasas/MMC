-- Infinito: carga de facturas y remitos para pagar.
--   · Nuevo rol "carga": solo carga facturas y remitos (con foto o a mano). Queda todo "a pagar".
--   · El dueño entra a Pagar: lo pendiente en rojo; al pagarlo (con el medio) queda en verde y pasa al Resumen como pagado.
--   · Con foto, el proveedor y el monto pueden quedar vacíos: los completa el dueño al pagar.

alter table public.inf_usuarios drop constraint if exists inf_usuarios_rol_check;
alter table public.inf_usuarios add constraint inf_usuarios_rol_check check (rol in ('dueno', 'admin', 'carga'));

alter table public.inf_gastos
  add column documento  text not null default 'gasto' check (documento in ('factura', 'remito', 'gasto')),
  add column pagado     boolean not null default true,
  add column pagado_el  date,
  add column pagado_por uuid references public.inf_usuarios (id),
  add column medio      text check (medio in ('efectivo', 'transferencia', 'cheque'));
alter table public.inf_gastos alter column proveedor_id drop not null;
alter table public.inf_gastos alter column monto drop not null;
alter table public.inf_gastos add constraint inf_gastos_pagado_con_monto check (not pagado or monto is not null);
alter table public.inf_gastos add constraint inf_gastos_algo_cargado check (foto is not null or (proveedor_id is not null and monto is not null));
create index inf_gastos_a_pagar on public.inf_gastos (fecha) where not pagado and not anulado;

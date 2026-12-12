-- 060: objetivos del cuestionario, varios a la vez (V2.0). Solo añade una columna; no borra nada.
alter table public.ficha add column if not exists objetivos text[];

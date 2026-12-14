-- 14/12 · teléfono de contacto en la ficha (lo pone la persona o el gestor)
alter table public.ficha add column if not exists telefono text check (telefono is null or char_length(telefono) <= 30);

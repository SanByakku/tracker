-- Las líneas del plan registradas en DIETA llegan como unidad 'linea' sin item_id
-- (la clave es comida#línea). La regla antigua exigía item_id o extra y tiraba cada
-- guardado con líneas del plan (400 «consumo_check»). Se admiten esas filas.
alter table consumo drop constraint if exists consumo_check;
alter table consumo add constraint consumo_check check (extra or item_id is not null or unidad = 'linea');

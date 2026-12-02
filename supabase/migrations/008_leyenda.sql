-- TRACKER XLIV · 008 LEYENDA de la rutina · 02/12/2026
-- La pestaña LEYENDA de la hoja (técnicas, colores, Split, gimnasios) va con
-- la rutina: la app la lee para el orden de días y los gimnasios.
alter table rutinas add column if not exists leyenda jsonb;

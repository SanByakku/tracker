-- TRACKER XLIV · 027 quitar lo que no se usa · 03/12/2026
-- Vacías y sin ninguna pantalla que las use. calculos se queda: la usa la calculadora de gasto.
-- Apple Health queda descartado: fuera peso_atajo y claves_atajo.
drop function if exists peso_atajo(text, text);
drop table if exists claves_atajo;
drop table if exists planes;
drop table if exists preferencias;
drop table if exists notas_gestor;

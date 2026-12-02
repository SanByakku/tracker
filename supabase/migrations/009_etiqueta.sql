-- TRACKER XLIV · 009 etiqueta del microciclo tal cual · 02/12/2026
-- «30NOV · FP» o «25NOV»: la app la escribe así y así la vuelve a leer.
-- fecha y gimnasio_id siguen siendo lo que cuenta para la analítica.
alter table sesiones add column if not exists etiqueta text;

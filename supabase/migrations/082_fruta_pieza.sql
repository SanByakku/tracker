-- 18/12/2026 · Fruta (pieza grande) = 150 g de fruta variada ≈ 80 kcal.
update public.alimentos
   set kcal = 80, hc = 19, prot = 0.9, grasa = 0.3
 where nombre = 'Fruta (pieza grande)' and perfil_id is null;

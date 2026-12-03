-- TRACKER XLIV · 025 optimización (fase 1) · 03/12/2026
-- 1) Reglas de acceso: mi_perfil(), es_gestor() y auth.uid() se calculan una vez por consulta
--    (envueltas en select) en vez de una vez por fila. Mismo significado.
-- 2) Índices en las claves que usan las cargas de la app y las reglas.
-- 3) peso_atajo (Apple Health, descartado): nadie puede llamarla desde la API.

alter policy alimentos_mios on alimentos using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy biblioteca_gestor on biblioteca using ((select es_gestor())) with check ((select es_gestor()));
alter policy calculos_gestor on calculos using ((select es_gestor())) with check ((select es_gestor()));
alter policy claves_atajo_gestor on claves_atajo using ((select es_gestor())) with check ((select es_gestor()));
alter policy frases_gestor on frases using ((select es_gestor())) with check ((select es_gestor()));
alter policy notas_solo_gestor on notas_gestor using ((select es_gestor())) with check ((select es_gestor()));
alter policy perfiles_gestor_escribe on perfiles using ((select es_gestor())) with check ((select es_gestor()));
alter policy plantillas_rutina_gestor on plantillas_rutina using ((select es_gestor())) with check ((select es_gestor()));
alter policy registro_gestor on registro using ((select es_gestor()));
alter policy perfiles_ver on perfiles using (((auth_id = (select auth.uid())) OR (select es_gestor())));
alter policy comidas_mias on comidas using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy consumo_mios on consumo using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy dia_dieta_mios on dia_dieta using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy dias_mias on dias using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy dietas_mias on dietas using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy ejercicios_mias on ejercicios using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy ficha_mia on ficha using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy gimnasios_mias on gimnasios using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy items_mias on items using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy medidas_mias on medidas using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy objetivos_mios on objetivos using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy planes_mias on planes using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy preferencias_mias on preferencias using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy rutinas_mias on rutinas using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy series_mias on series using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy series_prescritas_mias on series_prescritas using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
alter policy sesiones_mias on sesiones using (((perfil_id = (select mi_perfil())) OR (select es_gestor()))) with check (((perfil_id = (select mi_perfil())) OR (select es_gestor())));
create index if not exists sesiones_dia_id_i on sesiones (dia_id);
create index if not exists sesiones_gimnasio_id_i on sesiones (gimnasio_id);
create index if not exists series_serie_prescrita_id_i on series (serie_prescrita_id);
create index if not exists series_prescritas_perfil_id_i on series_prescritas (perfil_id);
create index if not exists ejercicios_perfil_id_i on ejercicios (perfil_id);
create index if not exists dias_perfil_id_i on dias (perfil_id);
create index if not exists items_perfil_id_i on items (perfil_id);
create index if not exists items_alimento_id_i on items (alimento_id);
create index if not exists comidas_perfil_id_i on comidas (perfil_id);
create index if not exists consumo_perfil_id_i on consumo (perfil_id);
create index if not exists consumo_comida_id_i on consumo (comida_id);
create index if not exists consumo_item_id_i on consumo (item_id);
create index if not exists consumo_alimento_id_i on consumo (alimento_id);
create index if not exists dia_dieta_dieta_id_i on dia_dieta (dieta_id);
create index if not exists plantillas_rutina_perfil_id_i on plantillas_rutina (perfil_id);
create index if not exists claves_atajo_perfil_id_i on claves_atajo (perfil_id);
revoke execute on function peso_atajo(text, text) from public, anon, authenticated;

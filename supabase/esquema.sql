-- Esquema real de la base (solo estructura, sin datos), volcado el 17/12/2026
-- Se regenera desde la base; no editar a mano.

create table public.ajustes (
  clave text not null,
  valor text not null default ''::text
);

create table public.alimentos (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid,
  nombre text not null,
  marca text,
  por text not null default '100g'::text,
  kcal numeric(7,2),
  hc numeric(7,2),
  prot numeric(7,2),
  grasa numeric(7,2),
  fuente text,
  confirmado boolean not null default false,
  alias text[],
  grupo text,
  etiquetas text[],
  fibra numeric
);

create table public.biblioteca (
  id uuid not null default gen_random_uuid(),
  nombre text not null,
  enlace text,
  grupo text,
  creado_en timestamp with time zone not null default now(),
  modo text not null default 'fuerza'::text,
  campos text[],
  defectos jsonb
);

create table public.calculos (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  creado_en timestamp with time zone not null default now(),
  peso numeric,
  datos jsonb not null default '{}'::jsonb,
  gasto jsonb not null default '{}'::jsonb,
  objetivo jsonb not null default '{}'::jsonb
);

create table public.cardio_dia (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  fecha date not null default CURRENT_DATE,
  tipos text[] not null default '{}'::text[],
  minutos integer,
  registrada_en timestamp with time zone not null default now(),
  actualizada_en timestamp with time zone not null default now()
);

create table public.checks (
  perfil_id uuid not null,
  lunes date not null,
  texto text,
  cambios jsonb not null default '[]'::jsonb,
  creado_en timestamp with time zone not null default now(),
  actualizado_en timestamp with time zone not null default now(),
  visto_en timestamp with time zone
);

create table public.comidas (
  id uuid not null default gen_random_uuid(),
  dieta_id uuid not null,
  perfil_id uuid not null,
  orden integer not null,
  nombre text not null,
  hora text,
  obj_kcal numeric,
  obj_prot numeric,
  obj_hc numeric,
  obj_grasa numeric,
  bloqueada boolean not null default false,
  obj_prot_r numeric,
  obj_hc_r numeric,
  obj_grasa_r numeric
);

create table public.consentimientos (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  version text not null,
  aceptado_en timestamp with time zone not null default now(),
  agente text
);

create table public.consumo (
  id uuid not null default gen_random_uuid(),
  dia_id uuid not null,
  perfil_id uuid not null,
  comida_id uuid,
  item_id uuid,
  alimento_id uuid,
  texto text,
  cantidad numeric,
  unidad text not null default 'g'::text,
  estado estado_consumo not null default 'hecho'::estado_consumo,
  extra boolean not null default false,
  orden integer not null default 0,
  registrada_en timestamp with time zone not null default now(),
  actualizada_en timestamp with time zone not null default now()
);

create table public.cuotas (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  mes date not null,
  servicio servicio not null,
  importe numeric(8,2),
  pagado boolean not null default false,
  pagado_en date,
  notas text,
  creado_en timestamp with time zone not null default now()
);

create table public.dia_dieta (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  fecha date not null default CURRENT_DATE,
  tipo_dia tipo_dia not null default 'entreno'::tipo_dia,
  dieta_id uuid,
  notas text,
  creado_en timestamp with time zone not null default now(),
  actualizada_en timestamp with time zone not null default now()
);

create table public.dias (
  id uuid not null default gen_random_uuid(),
  rutina_id uuid not null,
  perfil_id uuid,
  nombre text not null,
  orden integer not null,
  es_descanso boolean not null default false
);

create table public.dieta_migracion (
  perfil_id uuid not null,
  hecha_en timestamp with time zone not null default now(),
  resultado text not null,
  lineas integer
);

create table public.dietas (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  vigente_desde date not null,
  activa boolean not null default false,
  notas text,
  origen text not null default 'hoja'::text,
  creada_en timestamp with time zone not null default now(),
  tipo text not null default 'dieta'::text,
  nombre text,
  kcal_origen jsonb,
  cambios text,
  extra jsonb
);

create table public.ejercicios (
  id uuid not null default gen_random_uuid(),
  dia_id uuid not null,
  perfil_id uuid,
  orden integer not null,
  bloque text,
  aviso text,
  nombre text not null,
  config text,
  tecnica text,
  notas text,
  enlace text,
  modo text not null default 'fuerza'::text
);

create table public.enlace_alta (
  id integer not null default 1,
  codigo text not null,
  activo boolean not null default true,
  altas integer not null default 0,
  ultima timestamp with time zone,
  creado timestamp with time zone not null default now()
);

create table public.equivalencias (
  id uuid not null default gen_random_uuid(),
  base_id uuid not null,
  alt_id uuid not null,
  factor numeric not null,
  creada_en timestamp with time zone not null default now()
);

create table public.errores_app (
  id bigint not null default nextval('errores_app_id_seq'::regclass),
  perfil_id uuid,
  creado_en timestamp with time zone not null default now(),
  version text,
  donde text,
  mensaje text not null,
  detalle text,
  ua text
);

create table public.estado_sistema (
  fecha date not null default CURRENT_DATE,
  creado_en timestamp with time zone not null default now(),
  ok boolean not null,
  avisos jsonb not null default '[]'::jsonb
);

create table public.ficha (
  perfil_id uuid not null,
  sexo text,
  nacimiento date,
  altura numeric,
  pasos integer,
  fase fase_dieta,
  experiencia nivel,
  dias_entreno integer,
  gimnasio text,
  comidas integer,
  alergias text,
  no_come text,
  objetivo_3m text,
  paso integer not null default 1,
  completada_en timestamp with time zone,
  creada_en timestamp with time zone not null default now(),
  actualizada_en timestamp with time zone not null default now(),
  grasa_pct numeric,
  peso_manual numeric,
  min_sesion integer,
  cardio_min integer,
  cardio_tipo text,
  cocina text,
  restricciones text,
  dia_check smallint,
  volumen_obj jsonb,
  objetivos text[],
  telefono text
);

create table public.frases (
  id uuid not null default gen_random_uuid(),
  texto text not null,
  orden integer not null default 0,
  creada_en timestamp with time zone not null default now()
);

create table public.gimnasios (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  nombre text not null,
  habitual boolean not null default false,
  orden integer not null default 0
);

create table public.invitaciones (
  huella text not null,
  nombre text not null default ''::text,
  servicio text not null default 'completo'::text,
  caduca timestamp with time zone,
  usada timestamp with time zone,
  clave text,
  creada timestamp with time zone not null default now()
);

create table public.items (
  id uuid not null default gen_random_uuid(),
  comida_id uuid not null,
  perfil_id uuid not null,
  alimento_id uuid,
  texto text,
  cantidad numeric(8,2),
  unidad text default 'g'::text,
  tipo_dia tipo_dia not null default 'ambos'::tipo_dia,
  grupo integer not null default 0,
  orden integer not null default 0,
  nota text,
  etiqueta text
);

create table public.limites (
  clave text not null,
  ventana timestamp with time zone not null,
  n integer not null default 0
);

create table public.maquinas (
  id uuid not null default gen_random_uuid(),
  gimnasio text not null,
  nombre text not null,
  libras boolean not null default false,
  perfil_id uuid,
  creada_en timestamp with time zone not null default now(),
  actualizada_en timestamp with time zone not null default now()
);

create table public.medidas (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  fecha date not null default CURRENT_DATE,
  peso numeric,
  datos jsonb,
  notas text,
  registrada_en timestamp with time zone not null default now(),
  actualizada_en timestamp with time zone not null default now()
);

create table public.objetivos (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  tipo_dia tipo_dia not null,
  kcal numeric,
  hc numeric,
  prot numeric,
  grasa numeric,
  desde date not null default CURRENT_DATE
);

create table public.parejas (
  id uuid not null default gen_random_uuid(),
  a uuid not null,
  b uuid not null,
  creado_en timestamp with time zone not null default now()
);

create table public.perfiles (
  id uuid not null default gen_random_uuid(),
  auth_id uuid,
  nombre text not null,
  correo text not null,
  sexo text,
  servicio servicio not null default 'completo'::servicio,
  estado estado_perfil not null default 'activo'::estado_perfil,
  inicio date not null default CURRENT_DATE,
  objetivo text,
  gestor boolean not null default false,
  creado_en timestamp with time zone not null default now(),
  hoja text,
  compartida text,
  prefs jsonb not null default '{}'::jsonb,
  modulos text[]
);

create table public.periodos (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  desde date not null default CURRENT_DATE,
  hasta date,
  servicio servicio not null,
  estado estado_perfil not null,
  cuota numeric(8,2),
  notas text,
  creado_en timestamp with time zone not null default now()
);

create table public.planes (
  id bigint not null,
  perfil_id uuid,
  clave text not null,
  fecha date not null default CURRENT_DATE,
  tipo text not null,
  plan text,
  comentario text,
  creado_en timestamp with time zone not null default now()
);

create table public.plantillas_rutina (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid,
  tipo text not null,
  nombre text not null,
  datos jsonb not null,
  creada_en timestamp with time zone not null default now()
);

create table public.push_avisos (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  enviar_en timestamp with time zone not null,
  texto text,
  estado text not null default 'pendiente'::text,
  creado timestamp with time zone not null default now(),
  tipo text not null default 'descanso'::text
);

create table public.push_claves (
  id integer not null default 1,
  publica text not null,
  privada text not null,
  creado timestamp with time zone not null default now()
);

create table public.push_subs (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  agente text,
  creado timestamp with time zone not null default now(),
  ultimo_ok timestamp with time zone
);

create table public.registro (
  id bigint not null,
  cuando timestamp with time zone not null default now(),
  quien uuid default auth.uid(),
  rol text default current_setting('request.jwt.claim.role'::text, true),
  tabla text not null,
  op text not null,
  fila uuid,
  perfil_id uuid,
  antes jsonb,
  despues jsonb
);

create table public.rutinas (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid,
  nombre text not null,
  activa boolean not null default false,
  es_plantilla boolean not null default false,
  desde date,
  notas text,
  creado_en timestamp with time zone not null default now(),
  borrador boolean not null default false,
  hasta date,
  leyenda jsonb,
  hoja text,
  plantilla_nom text
);

create table public.series (
  id uuid not null default gen_random_uuid(),
  sesion_id uuid not null,
  serie_prescrita_id uuid,
  perfil_id uuid not null,
  orden integer not null,
  peso numeric(7,3),
  peso_texto text,
  reps text,
  rir text,
  ajuste text,
  auto boolean not null default false,
  ejercicio_alt text,
  registrada_en timestamp with time zone not null default now(),
  actualizada_en timestamp with time zone not null default now(),
  distancia numeric,
  tiempo numeric,
  pulso integer,
  esfuerzo numeric
);

create table public.series_prescritas (
  id uuid not null default gen_random_uuid(),
  ejercicio_id uuid not null,
  perfil_id uuid,
  orden integer not null,
  reps text,
  rir text,
  descanso integer,
  aproximacion boolean not null default false,
  tecnica text,
  notas text,
  distancia numeric,
  tiempo numeric,
  pulso integer,
  esfuerzo numeric,
  peso numeric
);

create table public.sesiones (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  dia_id uuid not null,
  ciclo integer not null,
  fecha date,
  gimnasio_id uuid,
  gimnasio_libre text,
  creada_en timestamp with time zone not null default now(),
  etiqueta text,
  cardio text,
  actualizada_en timestamp with time zone default now()
);

create table public.suple_stock (
  id uuid not null default gen_random_uuid(),
  perfil_id uuid not null,
  nombre text not null,
  unidad text not null default 'g'::text,
  formato numeric,
  tienda text,
  envases numeric not null default 0,
  sueltos numeric not null default 0,
  actualizado_en timestamp with time zone not null default now()
);

create table public.usuarios (
  clave text not null,
  nombre text not null default ''::text,
  correo text not null default ''::text,
  servicio text not null default 'completo'::text,
  estado text not null default 'activo'::text,
  inicio text not null default ''::text,
  objetivo text not null default ''::text,
  hoja text not null default ''::text,
  compartida text not null default ''::text,
  notas text not null default ''::text,
  sexo text not null default ''::text,
  perfil_id uuid,
  orden integer not null default 0,
  actualizado_en timestamp with time zone not null default now(),
  fijo boolean not null default false,
  prep boolean not null default false
);

alter table ajustes add constraint ajustes_pkey PRIMARY KEY (clave);

alter table alimentos add constraint alimentos_grupo_check CHECK (((grupo IS NULL) OR (grupo = ANY (ARRAY['hc'::text, 'prot'::text, 'grasa'::text, 'otro'::text]))));

alter table alimentos add constraint alimentos_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table alimentos add constraint alimentos_pkey PRIMARY KEY (id);

alter table biblioteca add constraint biblioteca_enlace_check CHECK (((enlace IS NULL) OR (enlace ~* '^https?://'::text)));

alter table biblioteca add constraint biblioteca_modo_valido CHECK ((modo = ANY (ARRAY['fuerza'::text, 'cardio'::text, 'estacion'::text])));

alter table biblioteca add constraint biblioteca_pkey PRIMARY KEY (id);

alter table calculos add constraint calculos_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table calculos add constraint calculos_pkey PRIMARY KEY (id);

alter table cardio_dia add constraint cardio_dia_minutos_check CHECK (((minutos IS NULL) OR ((minutos >= 0) AND (minutos <= 600))));

alter table cardio_dia add constraint cardio_dia_perfil_id_fecha_key UNIQUE (perfil_id, fecha);

alter table cardio_dia add constraint cardio_dia_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table cardio_dia add constraint cardio_dia_pkey PRIMARY KEY (id);

alter table checks add constraint checks_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table checks add constraint checks_pkey PRIMARY KEY (perfil_id, lunes);

alter table comidas add constraint comidas_dieta_id_fkey FOREIGN KEY (dieta_id) REFERENCES dietas(id) ON DELETE CASCADE;

alter table comidas add constraint comidas_dieta_id_orden_key UNIQUE (dieta_id, orden);

alter table comidas add constraint comidas_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table comidas add constraint comidas_pkey PRIMARY KEY (id);

alter table consentimientos add constraint consentimientos_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table consentimientos add constraint consentimientos_pkey PRIMARY KEY (id);

alter table consumo add constraint consumo_alimento_id_fkey FOREIGN KEY (alimento_id) REFERENCES alimentos(id);

alter table consumo add constraint consumo_cantidad_check CHECK (((cantidad IS NULL) OR (cantidad >= (0)::numeric)));

alter table consumo add constraint consumo_check CHECK ((extra OR (item_id IS NOT NULL) OR (unidad = 'linea'::text)));

alter table consumo add constraint consumo_comida_id_fkey FOREIGN KEY (comida_id) REFERENCES comidas(id);

alter table consumo add constraint consumo_dia_id_fkey FOREIGN KEY (dia_id) REFERENCES dia_dieta(id) ON DELETE CASCADE;

alter table consumo add constraint consumo_item_id_fkey FOREIGN KEY (item_id) REFERENCES items(id);

alter table consumo add constraint consumo_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id);

alter table consumo add constraint consumo_pkey PRIMARY KEY (id);

alter table cuotas add constraint cuotas_dia1 CHECK ((mes = (date_trunc('month'::text, (mes)::timestamp with time zone))::date));

alter table cuotas add constraint cuotas_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table cuotas add constraint cuotas_pkey PRIMARY KEY (id);

alter table cuotas add constraint cuotas_una_por_mes UNIQUE (perfil_id, mes);

alter table dia_dieta add constraint dia_dieta_dieta_id_fkey FOREIGN KEY (dieta_id) REFERENCES dietas(id);

alter table dia_dieta add constraint dia_dieta_perfil_id_fecha_key UNIQUE (perfil_id, fecha);

alter table dia_dieta add constraint dia_dieta_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id);

alter table dia_dieta add constraint dia_dieta_pkey PRIMARY KEY (id);

alter table dia_dieta add constraint dia_dieta_tipo_dia_check CHECK (((tipo_dia)::text = ANY (ARRAY['entreno'::text, 'descanso'::text, 'alto'::text, 'carrera'::text])));

alter table dias add constraint dias_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table dias add constraint dias_pkey PRIMARY KEY (id);

alter table dias add constraint dias_rutina_id_fkey FOREIGN KEY (rutina_id) REFERENCES rutinas(id) ON DELETE CASCADE;

alter table dias add constraint dias_rutina_id_orden_key UNIQUE (rutina_id, orden);

alter table dieta_migracion add constraint dieta_migracion_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table dieta_migracion add constraint dieta_migracion_pkey PRIMARY KEY (perfil_id);

alter table dieta_migracion add constraint dieta_migracion_resultado_check CHECK ((resultado = ANY (ARRAY['importada'::text, 'igual'::text, 'vacia'::text])));

alter table dietas add constraint dietas_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table dietas add constraint dietas_pkey PRIMARY KEY (id);

alter table dietas add constraint dietas_tipo_check CHECK ((tipo = ANY (ARRAY['dieta'::text, 'plantilla'::text, 'comida'::text])));

alter table ejercicios add constraint ejercicios_dia_id_fkey FOREIGN KEY (dia_id) REFERENCES dias(id) ON DELETE CASCADE;

alter table ejercicios add constraint ejercicios_dia_id_orden_key UNIQUE (dia_id, orden);

alter table ejercicios add constraint ejercicios_enlace_check CHECK (((enlace IS NULL) OR (enlace ~* '^https?://'::text)));

alter table ejercicios add constraint ejercicios_modo_valido CHECK ((modo = ANY (ARRAY['fuerza'::text, 'cardio'::text, 'estacion'::text])));

alter table ejercicios add constraint ejercicios_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table ejercicios add constraint ejercicios_pkey PRIMARY KEY (id);

alter table enlace_alta add constraint enlace_alta_id_check CHECK ((id = 1));

alter table enlace_alta add constraint enlace_alta_pkey PRIMARY KEY (id);

alter table equivalencias add constraint equivalencias_alt_id_fkey FOREIGN KEY (alt_id) REFERENCES alimentos(id) ON DELETE CASCADE;

alter table equivalencias add constraint equivalencias_base_id_alt_id_key UNIQUE (base_id, alt_id);

alter table equivalencias add constraint equivalencias_base_id_fkey FOREIGN KEY (base_id) REFERENCES alimentos(id) ON DELETE CASCADE;

alter table equivalencias add constraint equivalencias_factor_check CHECK (((factor > (0)::numeric) AND (factor < (100)::numeric)));

alter table equivalencias add constraint equivalencias_pkey PRIMARY KEY (id);

alter table errores_app add constraint errores_app_detalle_check CHECK ((length(detalle) <= 2000));

alter table errores_app add constraint errores_app_mensaje_check CHECK ((length(mensaje) <= 500));

alter table errores_app add constraint errores_app_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table errores_app add constraint errores_app_pkey PRIMARY KEY (id);

alter table errores_app add constraint errores_app_ua_check CHECK ((length(ua) <= 300));

alter table estado_sistema add constraint estado_sistema_pkey PRIMARY KEY (fecha);

alter table ficha add constraint ficha_altura_check CHECK (((altura IS NULL) OR ((altura > (100)::numeric) AND (altura < (250)::numeric))));

alter table ficha add constraint ficha_cardio_min_check CHECK (((cardio_min IS NULL) OR ((cardio_min >= 0) AND (cardio_min <= 2000))));

alter table ficha add constraint ficha_comidas_check CHECK (((comidas IS NULL) OR ((comidas >= 1) AND (comidas <= 12))));

alter table ficha add constraint ficha_dia_check_check CHECK (((dia_check >= 1) AND (dia_check <= 7)));

alter table ficha add constraint ficha_dias_entreno_check CHECK (((dias_entreno IS NULL) OR ((dias_entreno >= 1) AND (dias_entreno <= 7))));

alter table ficha add constraint ficha_grasa_pct_check CHECK (((grasa_pct IS NULL) OR ((grasa_pct > (2)::numeric) AND (grasa_pct < (60)::numeric))));

alter table ficha add constraint ficha_min_sesion_check CHECK (((min_sesion IS NULL) OR ((min_sesion >= 0) AND (min_sesion <= 300))));

alter table ficha add constraint ficha_nacimiento_check CHECK (((nacimiento IS NULL) OR (nacimiento < CURRENT_DATE)));

alter table ficha add constraint ficha_paso_check CHECK (((paso >= 1) AND (paso <= 9)));

alter table ficha add constraint ficha_pasos_check CHECK (((pasos IS NULL) OR ((pasos >= 0) AND (pasos < 100000))));

alter table ficha add constraint ficha_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table ficha add constraint ficha_peso_manual_check CHECK (((peso_manual IS NULL) OR ((peso_manual > (25)::numeric) AND (peso_manual < (300)::numeric))));

alter table ficha add constraint ficha_pkey PRIMARY KEY (perfil_id);

alter table ficha add constraint ficha_sexo_check CHECK (((sexo IS NULL) OR (sexo = ANY (ARRAY['h'::text, 'm'::text]))));

alter table ficha add constraint ficha_telefono_check CHECK (((telefono IS NULL) OR (char_length(telefono) <= 30)));

alter table frases add constraint frases_pkey PRIMARY KEY (id);

alter table gimnasios add constraint gimnasios_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table gimnasios add constraint gimnasios_perfil_id_nombre_key UNIQUE (perfil_id, nombre);

alter table gimnasios add constraint gimnasios_pkey PRIMARY KEY (id);

alter table invitaciones add constraint invitaciones_pkey PRIMARY KEY (huella);

alter table items add constraint items_alimento_id_fkey FOREIGN KEY (alimento_id) REFERENCES alimentos(id) ON DELETE RESTRICT;

alter table items add constraint items_comida_id_fkey FOREIGN KEY (comida_id) REFERENCES comidas(id) ON DELETE CASCADE;

alter table items add constraint items_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table items add constraint items_pkey PRIMARY KEY (id);

alter table limites add constraint limites_pkey PRIMARY KEY (clave, ventana);

alter table maquinas add constraint maquinas_nombre_check CHECK (((length(TRIM(BOTH FROM nombre)) >= 1) AND (length(TRIM(BOTH FROM nombre)) <= 40)));

alter table maquinas add constraint maquinas_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE SET NULL;

alter table maquinas add constraint maquinas_pkey PRIMARY KEY (id);

alter table medidas add constraint medidas_perfil_id_fecha_key UNIQUE (perfil_id, fecha);

alter table medidas add constraint medidas_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id);

alter table medidas add constraint medidas_peso_check CHECK (((peso IS NULL) OR ((peso > (20)::numeric) AND (peso < (300)::numeric))));

alter table medidas add constraint medidas_pkey PRIMARY KEY (id);

alter table objetivos add constraint objetivos_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id);

alter table objetivos add constraint objetivos_perfil_id_tipo_dia_desde_key UNIQUE (perfil_id, tipo_dia, desde);

alter table objetivos add constraint objetivos_pkey PRIMARY KEY (id);

alter table objetivos add constraint objetivos_tipo_dia_check CHECK (((tipo_dia)::text = ANY (ARRAY['entreno'::text, 'descanso'::text, 'alto'::text, 'carrera'::text])));

alter table parejas add constraint parejas_a_fkey FOREIGN KEY (a) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table parejas add constraint parejas_b_fkey FOREIGN KEY (b) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table parejas add constraint parejas_distintos CHECK ((a <> b));

alter table parejas add constraint parejas_orden CHECK ((a < b));

alter table parejas add constraint parejas_pkey PRIMARY KEY (id);

alter table parejas add constraint parejas_una UNIQUE (a, b);

alter table perfiles add constraint perfiles_auth_id_fkey FOREIGN KEY (auth_id) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table perfiles add constraint perfiles_auth_id_key UNIQUE (auth_id);

alter table perfiles add constraint perfiles_correo_key UNIQUE (correo);

alter table perfiles add constraint perfiles_modulos_validos CHECK (((modulos IS NULL) OR (modulos <@ ARRAY['entreno_fuerza'::text, 'entreno_hyrox'::text, 'dieta'::text, 'prep'::text])));

alter table perfiles add constraint perfiles_pkey PRIMARY KEY (id);

alter table perfiles add constraint perfiles_sexo_check CHECK ((sexo = ANY (ARRAY['h'::text, 'm'::text])));

alter table periodos add constraint periodos_fechas CHECK (((hasta IS NULL) OR (hasta >= desde)));

alter table periodos add constraint periodos_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table periodos add constraint periodos_pkey PRIMARY KEY (id);

alter table planes add constraint planes_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE SET NULL;

alter table planes add constraint planes_pkey PRIMARY KEY (id);

alter table planes add constraint planes_tipo_check CHECK ((tipo = ANY (ARRAY['rutina'::text, 'dieta'::text])));

alter table plantillas_rutina add constraint plantillas_rutina_nombre_check CHECK ((length(TRIM(BOTH FROM nombre)) > 0));

alter table plantillas_rutina add constraint plantillas_rutina_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE SET NULL;

alter table plantillas_rutina add constraint plantillas_rutina_pkey PRIMARY KEY (id);

alter table plantillas_rutina add constraint plantillas_rutina_tipo_check CHECK ((tipo = ANY (ARRAY['ejercicio'::text, 'dia'::text])));

alter table push_avisos add constraint push_avisos_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table push_avisos add constraint push_avisos_pkey PRIMARY KEY (id);

alter table push_avisos add constraint push_avisos_tipo_chk CHECK ((tipo = ANY (ARRAY['descanso'::text, 'acceso'::text, 'check'::text])));

alter table push_claves add constraint push_claves_pkey PRIMARY KEY (id);

alter table push_claves add constraint push_claves_una CHECK ((id = 1));

alter table push_subs add constraint push_subs_endpoint_key UNIQUE (endpoint);

alter table push_subs add constraint push_subs_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table push_subs add constraint push_subs_pkey PRIMARY KEY (id);

alter table registro add constraint registro_op_check CHECK ((op = ANY (ARRAY['INSERT'::text, 'UPDATE'::text, 'DELETE'::text])));

alter table registro add constraint registro_pkey PRIMARY KEY (id);

alter table rutinas add constraint rutinas_borrador_no_activa CHECK ((NOT (borrador AND activa)));

alter table rutinas add constraint rutinas_check CHECK ((es_plantilla = (perfil_id IS NULL)));

alter table rutinas add constraint rutinas_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table rutinas add constraint rutinas_pkey PRIMARY KEY (id);

alter table series_prescritas add constraint series_prescritas_ejercicio_id_fkey FOREIGN KEY (ejercicio_id) REFERENCES ejercicios(id) ON DELETE CASCADE;

alter table series_prescritas add constraint series_prescritas_ejercicio_id_orden_key UNIQUE (ejercicio_id, orden);

alter table series_prescritas add constraint series_prescritas_metricas_validas CHECK ((((distancia IS NULL) OR (distancia >= (0)::numeric)) AND ((tiempo IS NULL) OR (tiempo >= (0)::numeric)) AND ((pulso IS NULL) OR ((pulso >= 30) AND (pulso <= 250))) AND ((esfuerzo IS NULL) OR ((esfuerzo >= (1)::numeric) AND (esfuerzo <= (10)::numeric)))));

alter table series_prescritas add constraint series_prescritas_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table series_prescritas add constraint series_prescritas_peso_valido CHECK (((peso IS NULL) OR (peso >= (0)::numeric)));

alter table series_prescritas add constraint series_prescritas_pkey PRIMARY KEY (id);

alter table series add constraint series_metricas_validas CHECK ((((distancia IS NULL) OR (distancia >= (0)::numeric)) AND ((tiempo IS NULL) OR (tiempo >= (0)::numeric)) AND ((pulso IS NULL) OR ((pulso >= 30) AND (pulso <= 250))) AND ((esfuerzo IS NULL) OR ((esfuerzo >= (1)::numeric) AND (esfuerzo <= (10)::numeric)))));

alter table series add constraint series_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table series add constraint series_pkey PRIMARY KEY (id);

alter table series add constraint series_serie_prescrita_id_fkey FOREIGN KEY (serie_prescrita_id) REFERENCES series_prescritas(id) ON DELETE SET NULL;

alter table series add constraint series_sesion_id_fkey FOREIGN KEY (sesion_id) REFERENCES sesiones(id) ON DELETE CASCADE;

alter table series add constraint series_sesion_id_serie_prescrita_id_key UNIQUE (sesion_id, serie_prescrita_id);

alter table sesiones add constraint sesiones_cardio_check CHECK (((cardio IS NULL) OR ((char_length(cardio) >= 1) AND (char_length(cardio) <= 60))));

alter table sesiones add constraint sesiones_dia_id_fkey FOREIGN KEY (dia_id) REFERENCES dias(id) ON DELETE CASCADE;

alter table sesiones add constraint sesiones_gimnasio_id_fkey FOREIGN KEY (gimnasio_id) REFERENCES gimnasios(id) ON DELETE SET NULL;

alter table sesiones add constraint sesiones_perfil_id_dia_id_ciclo_key UNIQUE (perfil_id, dia_id, ciclo);

alter table sesiones add constraint sesiones_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table sesiones add constraint sesiones_pkey PRIMARY KEY (id);

alter table suple_stock add constraint suple_stock_formato CHECK (((formato IS NULL) OR (formato > (0)::numeric)));

alter table suple_stock add constraint suple_stock_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE CASCADE;

alter table suple_stock add constraint suple_stock_pkey PRIMARY KEY (id);

alter table suple_stock add constraint suple_stock_signo CHECK (((envases >= (0)::numeric) AND (sueltos >= (0)::numeric)));

alter table suple_stock add constraint suple_stock_unidad CHECK ((unidad = ANY (ARRAY['g'::text, 'ml'::text, 'ud'::text])));

alter table suple_stock add constraint suple_stock_uno_por_persona UNIQUE (perfil_id, nombre);

alter table usuarios add constraint usuarios_clave_check CHECK (((clave = lower(clave)) AND (clave <> ''::text)));

alter table usuarios add constraint usuarios_estado_check CHECK ((estado = ANY (ARRAY['activo'::text, 'pausa'::text, 'baja'::text])));

alter table usuarios add constraint usuarios_perfil_id_fkey FOREIGN KEY (perfil_id) REFERENCES perfiles(id) ON DELETE SET NULL;

alter table usuarios add constraint usuarios_pkey PRIMARY KEY (clave);

alter table usuarios add constraint usuarios_servicio_check CHECK ((servicio = ANY (ARRAY['entreno'::text, 'dieta'::text, 'completo'::text])));

CREATE INDEX alimentos_nombre ON public.alimentos USING btree (lower(nombre));

CREATE UNIQUE INDEX alimentos_perfil_nombre ON public.alimentos USING btree (perfil_id, nombre);

CREATE UNIQUE INDEX biblioteca_nombre ON public.biblioteca USING btree (lower(nombre));

CREATE INDEX calculos_perfil ON public.calculos USING btree (perfil_id, creado_en DESC);

CREATE INDEX comidas_perfil_id_i ON public.comidas USING btree (perfil_id);

CREATE INDEX consentimientos_perfil_id_i ON public.consentimientos USING btree (perfil_id);

CREATE INDEX consumo_alimento_id_i ON public.consumo USING btree (alimento_id);

CREATE INDEX consumo_comida_id_i ON public.consumo USING btree (comida_id);

CREATE INDEX consumo_dia ON public.consumo USING btree (dia_id);

CREATE INDEX consumo_item_id_i ON public.consumo USING btree (item_id);

CREATE UNIQUE INDEX consumo_item_unico ON public.consumo USING btree (dia_id, item_id) WHERE ((item_id IS NOT NULL) AND (NOT extra));

CREATE INDEX consumo_perfil_id_i ON public.consumo USING btree (perfil_id);

CREATE INDEX cuotas_mes ON public.cuotas USING btree (mes DESC);

CREATE INDEX cuotas_sin_pagar ON public.cuotas USING btree (perfil_id) WHERE (NOT pagado);

CREATE INDEX dia_dieta_dieta_id_i ON public.dia_dieta USING btree (dieta_id);

CREATE INDEX dias_perfil_id_i ON public.dias USING btree (perfil_id);

CREATE UNIQUE INDEX dietas_una_activa ON public.dietas USING btree (perfil_id) WHERE activa;

CREATE INDEX ejercicios_perfil_id_i ON public.ejercicios USING btree (perfil_id);

CREATE INDEX equivalencias_alt_id_i ON public.equivalencias USING btree (alt_id);

CREATE INDEX errores_app_creado ON public.errores_app USING btree (creado_en DESC);

CREATE INDEX errores_app_perfil_id_i ON public.errores_app USING btree (perfil_id);

CREATE UNIQUE INDEX gimnasios_un_habitual ON public.gimnasios USING btree (perfil_id) WHERE habitual;

CREATE INDEX items_alimento_id_i ON public.items USING btree (alimento_id);

CREATE INDEX items_comida ON public.items USING btree (comida_id);

CREATE INDEX items_perfil_id_i ON public.items USING btree (perfil_id);

CREATE UNIQUE INDEX maquinas_gym_nombre ON public.maquinas USING btree (gimnasio, lower(nombre));

CREATE INDEX maquinas_perfil_id_i ON public.maquinas USING btree (perfil_id);

CREATE INDEX parejas_b_i ON public.parejas USING btree (b);

CREATE INDEX periodos_perfil ON public.periodos USING btree (perfil_id, desde DESC);

CREATE UNIQUE INDEX periodos_uno_abierto ON public.periodos USING btree (perfil_id) WHERE (hasta IS NULL);

CREATE INDEX planes_clave_idx ON public.planes USING btree (lower(clave), fecha);

CREATE INDEX planes_perfil_id_i ON public.planes USING btree (perfil_id);

CREATE INDEX plantillas_rutina_perfil_id_i ON public.plantillas_rutina USING btree (perfil_id);

CREATE INDEX plantillas_rutina_tipo ON public.plantillas_rutina USING btree (tipo, nombre);

CREATE INDEX push_avisos_pend ON public.push_avisos USING btree (enviar_en) WHERE (estado = 'pendiente'::text);

CREATE INDEX push_avisos_perfil_id_i ON public.push_avisos USING btree (perfil_id);

CREATE INDEX push_subs_perfil ON public.push_subs USING btree (perfil_id);

CREATE INDEX registro_cuando ON public.registro USING btree (cuando DESC);

CREATE INDEX registro_perfil ON public.registro USING btree (perfil_id, cuando DESC);

CREATE INDEX registro_tabla_cuando ON public.registro USING btree (tabla, cuando);

CREATE UNIQUE INDEX rutinas_una_activa ON public.rutinas USING btree (perfil_id) WHERE (activa AND (perfil_id IS NOT NULL));

CREATE INDEX series_perfil ON public.series USING btree (perfil_id);

CREATE INDEX series_prescritas_perfil_id_i ON public.series_prescritas USING btree (perfil_id);

CREATE INDEX series_serie_prescrita_id_i ON public.series USING btree (serie_prescrita_id);

CREATE INDEX series_sesion ON public.series USING btree (sesion_id);

CREATE INDEX sesiones_dia_id_i ON public.sesiones USING btree (dia_id);

CREATE INDEX sesiones_gimnasio_id_i ON public.sesiones USING btree (gimnasio_id);

CREATE INDEX sesiones_perfil_fecha ON public.sesiones USING btree (perfil_id, fecha DESC);

CREATE UNIQUE INDEX suple_stock_uno ON public.suple_stock USING btree (perfil_id, lower(nombre));

CREATE INDEX usuarios_perfil_id_i ON public.usuarios USING btree (perfil_id);

create view public.v_adherencia with (security_invoker=on) as
 SELECT perfil_id,
    (date_trunc('week'::text, (fecha)::timestamp with time zone))::date AS semana,
    count(DISTINCT sesion_id) AS sesiones,
    sum(tonelaje) AS tonelaje,
    count(*) FILTER (WHERE efectiva) AS series_efectivas,
    max(fecha) AS ultima
   FROM v_series
  WHERE (fecha IS NOT NULL)
  GROUP BY perfil_id, (date_trunc('week'::text, (fecha)::timestamp with time zone));

create view public.v_estancamiento with (security_invoker=on) as
 WITH mejor AS (
         SELECT v_progresion.perfil_id,
            v_progresion.ejercicio,
            v_progresion.ciclo,
            max(v_progresion.peso_max) AS peso
           FROM v_progresion
          WHERE ((NOT v_progresion.es_alternativo) AND v_progresion.todo_habitual)
          GROUP BY v_progresion.perfil_id, v_progresion.ejercicio, v_progresion.ciclo
        ), cumbre AS (
         SELECT mejor.perfil_id,
            mejor.ejercicio,
            max(mejor.peso) AS techo,
            max(mejor.ciclo) AS ultimo_ciclo
           FROM mejor
          GROUP BY mejor.perfil_id, mejor.ejercicio
        ), cuando AS (
         SELECT m.perfil_id,
            m.ejercicio,
            max(m.ciclo) AS ciclo_techo
           FROM (mejor m
             JOIN cumbre c_1 ON (((c_1.perfil_id = m.perfil_id) AND (c_1.ejercicio = m.ejercicio) AND (m.peso = c_1.techo))))
          GROUP BY m.perfil_id, m.ejercicio
        )
 SELECT c.perfil_id,
    c.ejercicio,
    c.techo,
    w.ciclo_techo,
    c.ultimo_ciclo,
    (c.ultimo_ciclo - w.ciclo_techo) AS ciclos_sin_subir
   FROM (cumbre c
     JOIN cuando w ON (((w.perfil_id = c.perfil_id) AND (w.ejercicio = c.ejercicio))))
  WHERE ((c.ultimo_ciclo - w.ciclo_techo) >= 3);

create view public.v_progresion with (security_invoker=on) as
 SELECT perfil_id,
    rutina_id,
    ejercicio,
    es_alternativo,
    ciclo,
    min(fecha) AS fecha,
    bool_and(habitual) AS todo_habitual,
    count(*) AS series,
    sum(tonelaje) AS tonelaje,
    max(peso) AS peso_max,
    max(segundos) AS segundos_max,
    avg(peso) FILTER (WHERE (NOT COALESCE(aproximacion, false))) AS peso_medio,
    avg(rir_n) AS rir_medio
   FROM v_series
  GROUP BY perfil_id, rutina_id, ejercicio, es_alternativo, ciclo;

create view public.v_records with (security_invoker=on) as
 SELECT DISTINCT ON (perfil_id, ejercicio) perfil_id,
    ejercicio,
    peso AS peso_record,
    reps_n AS reps_record,
    rir,
    fecha,
    ciclo,
    round((peso * ((1)::numeric + (reps_n / 30.0))), 1) AS rm_estimado
   FROM v_series
  WHERE (habitual AND (NOT es_alternativo) AND (NOT COALESCE(aproximacion, false)) AND (peso IS NOT NULL) AND (reps_n IS NOT NULL))
  ORDER BY perfil_id, ejercicio, peso DESC, reps_n DESC, fecha;

create view public.v_series with (security_invoker=on) as
 SELECT s.id,
    s.perfil_id,
    se.id AS sesion_id,
    se.ciclo,
    se.fecha,
    d.id AS dia_id,
    d.nombre AS dia,
    r.id AS rutina_id,
    r.nombre AS rutina,
    e.bloque,
    COALESCE(s.ejercicio_alt, e.nombre) AS ejercicio,
    e.nombre AS ejercicio_rutina,
    (s.ejercicio_alt IS NOT NULL) AS es_alternativo,
    sp.aproximacion,
    sp.tecnica,
    s.peso,
    s.peso_texto,
    s.reps,
    reps_num(s.reps) AS reps_n,
    dur_seg(s.reps) AS segundos,
    s.rir,
    rir_num(s.rir) AS rir_n,
    s.ajuste,
    s.auto,
        CASE
            WHEN (s.peso IS NOT NULL) THEN (s.peso * reps_num(s.reps))
            ELSE NULL::numeric
        END AS tonelaje,
    ((rir_num(s.rir) IS NOT NULL) AND (rir_num(s.rir) <= (3)::numeric) AND (NOT COALESCE(sp.aproximacion, false))) AS efectiva,
    ((se.gimnasio_libre IS NULL) AND ((se.gimnasio_id IS NULL) OR g.habitual)) AS habitual,
    COALESCE(g.nombre, se.gimnasio_libre) AS gimnasio,
    s.registrada_en
   FROM ((((((series s
     JOIN sesiones se ON ((se.id = s.sesion_id)))
     JOIN dias d ON ((d.id = se.dia_id)))
     JOIN rutinas r ON ((r.id = d.rutina_id)))
     LEFT JOIN series_prescritas sp ON ((sp.id = s.serie_prescrita_id)))
     LEFT JOIN ejercicios e ON ((e.id = sp.ejercicio_id)))
     LEFT JOIN gimnasios g ON ((g.id = se.gimnasio_id)));

create view public.v_tonelaje_bloque with (security_invoker=on) as
 SELECT perfil_id,
    rutina_id,
    ciclo,
    dia_id,
    dia,
    bloque,
    count(*) AS series,
    count(*) FILTER (WHERE efectiva) AS series_efectivas,
    sum(tonelaje) AS tonelaje,
    min(fecha) AS fecha
   FROM v_series
  GROUP BY perfil_id, rutina_id, ciclo, dia_id, dia, bloque;

CREATE OR REPLACE FUNCTION public._alta(p_correo text, p_nombre text, p_servicio text, p_nota text, p_sexo text DEFAULT ''::text, p_objetivo text DEFAULT ''::text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare k text; pid uuid; s text; x text; c text := lower(trim(coalesce(p_correo, '')));
begin
  s := case when p_servicio in ('entreno', 'dieta', 'completo') then p_servicio else 'completo' end;
  x := case when lower(left(coalesce(p_sexo, ''), 1)) in ('h', 'm') then lower(left(p_sexo, 1)) else '' end;
  k := _clave_nueva(p_nombre);
  select pf.id into pid from perfiles pf where lower(pf.correo) = c limit 1;
  if pid is null then
    insert into perfiles (nombre, correo, servicio, estado, gestor, sexo, objetivo)
    values (trim(p_nombre), c, s::servicio, 'pausa'::estado_perfil, false, nullif(x, ''), nullif(p_objetivo, ''))
    returning id into pid;
  end if;
  insert into usuarios (clave, nombre, correo, servicio, estado, inicio, objetivo, hoja, compartida, notas, sexo, perfil_id, orden)
  values (k, trim(p_nombre), c, s, 'pausa', _hoy_txt(), coalesce(p_objetivo, ''), '', 'no', coalesce(p_nota, ''), x, pid,
          coalesce((select max(uu.orden) from usuarios uu), 0) + 1);
  return k;
end $function$
;

CREATE OR REPLACE FUNCTION public._clave_nueva(nombre text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare base text; id text; n int := 2;
begin
  base := lower(coalesce(nombre, ''));
  base := translate(base, 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc');
  base := regexp_replace(base, '[^a-z0-9]+', '-', 'g');
  base := left(regexp_replace(base, '^-+|-+$', '', 'g'), 24);
  if base = '' then base := 'usuario'; end if;
  id := base;
  while exists (select 1 from usuarios where clave = id) loop id := base || '-' || n; n := n + 1; end loop;
  return id;
end $function$
;

CREATE OR REPLACE FUNCTION public._cod_nuevo()
 RETURNS text
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$ select left(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 24) $function$
;

CREATE OR REPLACE FUNCTION public._correos(t text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ select coalesce(array_agg(x) filter (where x <> ''), '{}')
      from unnest(regexp_split_to_array(lower(coalesce(t, '')), '[\s,;]+')) x $function$
;

CREATE OR REPLACE FUNCTION public._dueno_correo(c text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select u.clave from usuarios u left join perfiles p on p.id = u.perfil_id
  where (u.fijo or u.estado <> 'baja')
    and (lower(trim(c)) = any(_correos(u.correo)) or (u.fijo and lower(trim(c)) = lower(coalesce(p.correo, ''))))
  limit 1
$function$
;

CREATE OR REPLACE FUNCTION public._hoy_txt()
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ select to_char((now() at time zone 'Europe/Madrid')::date, 'DD/MM/YYYY') $function$
;

CREATE OR REPLACE FUNCTION public._huella(cod text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ select encode(sha256(convert_to(coalesce(cod, ''), 'UTF8')), 'hex') $function$
;

CREATE OR REPLACE FUNCTION public._modulos_al_crear()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if new.modulos is null then new.modulos := _modulos_def(new.servicio::text, coalesce(new.gestor, false)); end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public._modulos_def(s text, g boolean DEFAULT false)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case
    when g then array['entreno_fuerza','entreno_hyrox','dieta','prep']
    when s = 'entreno' then array['entreno_fuerza']
    when s = 'dieta' then array['dieta','prep']
    else array['entreno_fuerza','dieta','prep'] end
$function$
;

CREATE OR REPLACE FUNCTION public.activa_borrador(p_rutina uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_perfil uuid; malos text;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  select perfil_id into v_perfil from rutinas where id = p_rutina and borrador and not es_plantilla;
  if v_perfil is null then raise exception 'ese borrador ya no está'; end if;
  if not exists (select 1 from dias where rutina_id = p_rutina and not es_descanso) then
    raise exception 'el borrador no tiene ningún día de entrenamiento'; end if;
  select string_agg(d.nombre, ', ' order by d.orden) into malos from dias d
   where d.rutina_id = p_rutina and not d.es_descanso
     and not exists (select 1 from ejercicios e where e.dia_id = d.id);
  if malos is not null then raise exception 'estos días no tienen ejercicios: %', malos; end if;
  select string_agg(distinct e.nombre, ', ') into malos from ejercicios e join dias d on d.id = e.dia_id
   where d.rutina_id = p_rutina and not exists (select 1 from series_prescritas s where s.ejercicio_id = e.id);
  if malos is not null then raise exception 'estos ejercicios no tienen series: %', malos; end if;

  update rutinas set activa = false, hasta = coalesce(hasta, current_date)
   where perfil_id = v_perfil and activa and not es_plantilla;
  update rutinas set activa = true, borrador = false, desde = current_date, hasta = null where id = p_rutina;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.anota_cambio()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v jsonb; a jsonb; pid uuid;
begin
  if current_setting('tracker.importando', true) = 'si' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then a := to_jsonb(old); v := null;
  elsif tg_op = 'UPDATE' then
    a := to_jsonb(old); v := to_jsonb(new);
    if a - 'actualizada_en' = v - 'actualizada_en' then return new; end if;
  else a := null; v := to_jsonb(new); end if;
  pid := nullif(coalesce(v, a) ->> 'perfil_id', '')::uuid;
  if tg_table_name = 'perfiles' then pid := nullif(coalesce(v, a) ->> 'id', '')::uuid; end if;
  insert into registro (tabla, op, fila, perfil_id, antes, despues)
  values (tg_table_name, tg_op, nullif(coalesce(v, a) ->> 'id', '')::uuid, pid, a, v);
  -- la limpieza vive ahora en comprueba_sistema(), una vez al día
  return coalesce(new, old);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.avisa_dia_check()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  HORA     constant int := 9;
  local    timestamp := now() at time zone 'Europe/Madrid';
  hoy      date := local::date;
  diasem   int  := extract(isodow from local)::int;
  metidos  int  := 0;
begin
  if extract(hour from local)::int <> HORA then
    return jsonb_build_object('hora', extract(hour from local)::int, 'avisados', 0);
  end if;
  with toca as (
    select f.perfil_id from ficha f
     where f.dia_check = diasem
       and not exists (select 1 from medidas m where m.perfil_id = f.perfil_id and m.fecha = hoy)
       and not exists (select 1 from push_avisos a where a.perfil_id = f.perfil_id and a.tipo = 'check'
                          and (a.enviar_en at time zone 'Europe/Madrid')::date = hoy))
  insert into push_avisos (perfil_id, enviar_en, texto, tipo)
  select perfil_id, now(), 'Hoy toca check: apunta tu peso.', 'check' from toca;
  get diagnostics metidos = row_count;
  return jsonb_build_object('dia', diasem, 'avisados', metidos);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.aviso_acceso_gestor()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare p uuid; disp text := coalesce(new.user_agent, '');
begin
  select id into p from perfiles where auth_id = new.user_id and gestor;
  if p is null then return new; end if;
  disp := case
    when disp ~* 'iphone' then 'iPhone' when disp ~* 'ipad' then 'iPad' when disp ~* 'android' then 'Android'
    when disp ~* 'windows' then 'Windows' when disp ~* 'mac os' then 'Mac' when disp ~* 'linux' then 'Linux'
    else 'otro dispositivo' end;
  insert into push_avisos (perfil_id, enviar_en, texto, tipo)
  values (p, now(), left('Nuevo acceso de gestor · ' || to_char(now() at time zone 'Europe/Madrid', 'DD/MM HH24:MI')
          || ' · ' || disp || coalesce(' · IP ' || host(new.ip), '') || '. Si no eras tú, cierra todas las sesiones.', 160), 'acceso');
  return new;
exception when others then return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.borra_perfil(perfil uuid, nombre_confirma text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare P uuid := borra_perfil.perfil; nom text; n int; u uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if P = mi_perfil() then raise exception 'no puedes borrar tu propio perfil'; end if;
  select nombre, auth_id into nom, u from perfiles where id = P;
  if nom is null then raise exception 'perfil desconocido'; end if;
  if lower(btrim(coalesce(nombre_confirma, ''))) <> lower(btrim(nom)) then raise exception 'el nombre no coincide'; end if;
  delete from consumo where perfil_id = P;
  delete from dia_dieta where perfil_id = P;
  delete from medidas where perfil_id = P;
  delete from objetivos where perfil_id = P;
  delete from cardio_dia where perfil_id = P;
  delete from perfiles where id = P;
  delete from registro where perfil_id = P;
  get diagnostics n = row_count;
  if u is not null and not exists (select 1 from perfiles where auth_id = u) then delete from auth.users where id = u; end if;
  return jsonb_build_object('ok', true, 'nombre', nom);
end; $function$
;

CREATE OR REPLACE FUNCTION public.canjea_invitacion(p_cod text, p_correo text, p_nombre text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e enlace_alta; i invitaciones; k text; nom text; c text := lower(trim(coalesce(p_correo, '')));
begin
  perform limita('canje:' || c, 10);
  if c = '' or length(coalesce(p_cod, '')) < 16 then return jsonb_build_object('r', 'desconocida'); end if;
  nom := coalesce(nullif(trim(p_nombre), ''), split_part(c, '@', 1));
  select * into e from enlace_alta where id = 1 for update;
  if found and e.activo and e.codigo = p_cod then
    if _dueno_correo(c) is not null then return jsonb_build_object('r', 'ya'); end if;
    k := _alta(c, nom, 'completo', 'Alta por enlace · pendiente de aprobar');
    update enlace_alta set altas = altas + 1, ultima = now() where id = 1;
    return jsonb_build_object('r', 'ok', 'id', k);
  end if;
  select * into i from invitaciones where huella = _huella(p_cod) for update;
  if not found or i.usada is not null or (i.caduca is not null and i.caduca < now()) then
    return jsonb_build_object('r', 'desconocida');
  end if;
  if _dueno_correo(c) is not null then return jsonb_build_object('r', 'ya'); end if;
  k := _alta(c, coalesce(nullif(i.nombre, ''), nom), i.servicio, 'Alta por invitación');
  update invitaciones set usada = now(), clave = k where huella = i.huella;
  return jsonb_build_object('r', 'ok', 'id', k);
end $function$
;

CREATE OR REPLACE FUNCTION public.check_visto(p_lunes date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.checks set visto_en = now()
   where perfil_id = mi_perfil() and lunes = p_lunes and visto_en is null;
end $function$
;

CREATE OR REPLACE FUNCTION public.cierra_sesiones(perfil uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare u uuid; n int;
begin
  if not es_gestor() and perfil is distinct from mi_perfil() then
    raise exception 'solo el gestor o la propia persona';
  end if;
  select auth_id into u from perfiles where id = perfil;
  if u is null then return 0; end if;
  delete from auth.sessions where user_id = u;
  get diagnostics n = row_count;
  insert into registro (tabla, op, fila, perfil_id, despues)
  values ('sesiones_auth', 'DELETE', u, perfil, jsonb_build_object('cerradas', n));
  return n;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.cocina_con(p uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from parejas
     where (a = mi_perfil() and b = p) or (b = mi_perfil() and a = p));
$function$
;

CREATE OR REPLACE FUNCTION public.comprueba_padre()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare madre text := tg_argv[0]; col text := tg_argv[1]; v uuid; ok boolean;
begin
  v := (to_jsonb(new) ->> col)::uuid;
  if v is null then return new; end if;
  execute format('select exists (select 1 from public.%I where id = $1 and perfil_id is not distinct from $2)', madre)
    into ok using v, new.perfil_id;
  if not ok then raise exception 'esa fila no es de esta persona (%.%)', tg_table_name, col using errcode = '42501'; end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.comprueba_sistema()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'respaldo', 'vault'
AS $function$
declare av jsonb := '[]'::jsonb; ult timestamptz; n int; r record; faltan text;
begin
  select max(creada_en) into ult from respaldo.copias;
  if ult is null or ult < now() - interval '8 days' then
    av := av || jsonb_build_array(jsonb_build_object('tipo','copia','texto','La copia de seguridad semanal no se ha hecho'||coalesce(' desde el '||to_char(ult at time zone 'Europe/Madrid','DD/MM'),'')));
  end if;

  /* Antes este aviso decia «los avisos del movil no pueden salir», y era falso:
     los avisos normales los manda la funcion del servidor por su cuenta y han
     salido siempre. La service_key solo la usa rescata_avisos(), el repesque de
     los que se quedan atrasados mas de un minuto. Sin ella el envio normal va
     igual; lo que no hay es red de seguridad. */
  select string_agg(x.q, ' y ') into faltan
    from (select q from unnest(array['service_key','functions_url']) q
           where not exists (select 1 from vault.secrets s where s.name = q)) x;
  if faltan is not null then
    av := av || jsonb_build_array(jsonb_build_object('tipo','clave',
      'texto','Falta '||faltan||' en el Vault: los avisos salen igual, pero si alguno se atrasa no hay quien lo repesque'));
  end if;

  select count(*) into n from push_avisos
   where estado = 'pendiente' and enviar_en < now() - interval '30 minutes';
  if n > 0 then
    av := av || jsonb_build_array(jsonb_build_object('tipo','avisos',
      'texto',n||(case when n=1 then ' aviso lleva' else ' avisos llevan' end)||' más de media hora sin salir'));
  end if;

  /* La sesion de la base caduca cada 180 dias y la app pide volver a entrar con
     Google: eso es lo que tiene que pasar, no un fallo. Contarlo como error de
     la app hacia saltar el aviso por algo normal. */
  select count(*) into n from errores_app
   where creado_en > now() - interval '24 hours'
     and mensaje not ilike '%sesión de la base ha caducado%';
  if n > 0 then
    av := av || jsonb_build_array(jsonb_build_object('tipo','errores',
      'texto',n||(case when n=1 then ' error de la app' else ' errores de la app' end)||' en las últimas 24 horas'));
  end if;

  for r in select p.nombre from perfiles p where p.estado='activo' and p.servicio::text in ('completo','entreno')
             and not exists (select 1 from rutinas ru where ru.perfil_id=p.id and ru.activa) and p.hoja is null loop
    av := av || jsonb_build_array(jsonb_build_object('tipo','rutina','texto',r.nombre||' no tiene rutina'));
  end loop;
  for r in select p.nombre from perfiles p where p.estado='activo' and p.auth_id is null loop
    av := av || jsonb_build_array(jsonb_build_object('tipo','acceso','texto',r.nombre||' todavía no ha entrado nunca en la app'));
  end loop;

  insert into estado_sistema(fecha, ok, avisos) values (current_date, jsonb_array_length(av)=0, av)
    on conflict (fecha) do update set ok=excluded.ok, avisos=excluded.avisos, creado_en=now();
  delete from estado_sistema where fecha < current_date - 60;
  delete from errores_app where creado_en < now() - interval '90 days';
  /* Historial del registro: de 30 a 90 dias. Con 791 filas al dia se queda en
     unos 55 MB, holgado en el plan de 500 MB, y deja mirar tres meses atras. */
  delete from registro where cuando < now() - interval '90 days';
  return jsonb_build_object('ok', jsonb_array_length(av)=0, 'avisos', av);
end $function$
;

CREATE OR REPLACE FUNCTION public.crea_rutina(p_perfil uuid, p_nombre text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = p_perfil) then raise exception 'ese perfil no existe'; end if;
  update rutinas set activa = false, hasta = coalesce(hasta, current_date)
   where perfil_id = p_perfil and activa and not es_plantilla;
  insert into rutinas (perfil_id, nombre, activa, es_plantilla, desde, borrador)
  values (p_perfil, coalesce(nullif(trim(p_nombre), ''), 'Rutina'), true, false, current_date, false)
  returning id into v_id;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.cuotas_del_mes(m date DEFAULT (date_trunc('month'::text, (CURRENT_DATE)::timestamp with time zone))::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n integer;
begin
  insert into cuotas (perfil_id, mes, servicio, importe)
  select p.id, date_trunc('month', m)::date, p.servicio,
         (select pe.cuota from periodos pe where pe.perfil_id = p.id order by pe.desde desc limit 1)
    from perfiles p
   where p.estado = 'activo' and not p.gestor
  on conflict (perfil_id, mes) do nothing;
  get diagnostics n = row_count;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.descarta_borrador(p_rutina uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from rutinas where id = p_rutina and borrador and not activa and not es_plantilla) then
    raise exception 'ese borrador ya no está'; end if;
  if exists (select 1 from sesiones s join dias d on d.id = s.dia_id where d.rutina_id = p_rutina) then
    raise exception 'ese borrador tiene entrenos apuntados: no se borra'; end if;
  delete from rutinas where id = p_rutina and borrador and not activa;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.dieta_vigente(perfil uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select id from dietas
   where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and vigente_desde <= current_date
     and (perfil = mi_perfil() or es_gestor())
   order by vigente_desde desc, creada_en desc limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.dur_seg(t text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case
    when t is null then null
    when t ~* '^\s*\d+(?:[.,]\d+)?\s*(s|seg|segs|segundos?)\s*$'
      then replace((regexp_match(t, '\d+(?:[.,]\d+)?'))[1], ',', '.')::numeric
    when t ~* '^\s*\d+(?:[.,]\d+)?\s*(m|min|mins|minutos?)\s*$'
      then replace((regexp_match(t, '\d+(?:[.,]\d+)?'))[1], ',', '.')::numeric * 60
    else null end;
$function$
;

CREATE OR REPLACE FUNCTION public.enlazar_perfil()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update perfiles set auth_id = new.id
   where lower(correo) = lower(new.email) and auth_id is null;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.errores_tope()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform limita('err:' || coalesce(auth.uid()::text, 'anon'), 60);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.es_gestor()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select gestor from perfiles
                    where auth_id = auth.uid() and estado = 'activo'), false);
$function$
;

CREATE OR REPLACE FUNCTION public.espejo(desde timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(perfil text, hoja text, dia text, ciclo integer, etiqueta text, ejercicio text, ej_orden integer, ej_n integer, serie integer, peso text, reps text, rir text, ajuste text, cambiado timestamp with time zone, exacto boolean, borrar boolean, cardio text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with b as (
    select distinct on (rg.antes ->> 'sesion_id', rg.antes ->> 'serie_prescrita_id')
           (rg.antes ->> 'sesion_id')::uuid ses, (rg.antes ->> 'serie_prescrita_id')::uuid sp, rg.cuando
      from registro rg
     where espejo.desde is not null and rg.tabla = 'series' and rg.op = 'DELETE' and rg.cuando >= espejo.desde
     order by rg.antes ->> 'sesion_id', rg.antes ->> 'serie_prescrita_id', rg.cuando desc
  ), sb as (
    select (rg.antes ->> 'id')::uuid id, (rg.antes ->> 'dia_id')::uuid dia_id,
           (rg.antes ->> 'ciclo')::int ciclo, rg.cuando
      from registro rg
     where espejo.desde is not null and rg.tabla = 'sesiones' and rg.op = 'DELETE' and rg.cuando >= espejo.desde
  ), filas as (
    select 2 as o, p.nombre perfil, p.hoja, d.nombre dia, d.orden dorden, s.ciclo, s.etiqueta,
           e.nombre ejercicio, e.orden ej_orden,
           (select count(*)::int from ejercicios e2 where e2.dia_id = d.id and lower(e2.nombre) = lower(e.nombre) and e2.orden <= e.orden) ej_n,
           sp.orden serie,
           coalesce(nullif(x.peso_texto, ''), replace(trim(trailing '.' from trim(trailing '0' from x.peso::text)), '.', ',')) peso,
           x.reps, x.rir, x.ajuste, greatest(x.actualizada_en, s.creada_en, s.actualizada_en) cambiado,
           espejo.desde is not null as exacto, false as borrar, s.cardio
      from perfiles p
      join rutinas r  on r.perfil_id = p.id and r.activa
      join dias d     on d.rutina_id = r.id
      join sesiones s on s.dia_id = d.id
      left join series x             on x.sesion_id = s.id
      left join series_prescritas sp on sp.id = x.serie_prescrita_id
      left join ejercicios e         on e.id = sp.ejercicio_id
     where p.hoja is not null
       and (espejo.desde is null or greatest(x.actualizada_en, s.creada_en, s.actualizada_en) >= espejo.desde)
    union all
    select 1, p.nombre, p.hoja, d.nombre, d.orden, coalesce(s.ciclo, sb.ciclo), null,
           e.nombre, e.orden,
           (select count(*)::int from ejercicios e2 where e2.dia_id = d.id and lower(e2.nombre) = lower(e.nombre) and e2.orden <= e.orden),
           sp.orden, null, null, null, null, b.cuando, true, true, s.cardio
      from b
      join series_prescritas sp on sp.id = b.sp
      join ejercicios e on e.id = sp.ejercicio_id
      join dias d on d.id = e.dia_id
      join rutinas r on r.id = d.rutina_id and r.activa
      join perfiles p on p.id = r.perfil_id and p.hoja is not null
      left join sesiones s on s.id = b.ses
      left join sb on sb.id = b.ses
     where coalesce(s.ciclo, sb.ciclo) is not null
       and not exists (select 1 from series x where x.sesion_id = b.ses and x.serie_prescrita_id = b.sp)
    union all
    select 0, p.nombre, p.hoja, d.nombre, d.orden, sb.ciclo, null,
           null, null, null, null, null, null, null, null, sb.cuando, true, true, null::text
      from sb
      join dias d on d.id = sb.dia_id
      join rutinas r on r.id = d.rutina_id and r.activa
      join perfiles p on p.id = r.perfil_id and p.hoja is not null
     where not exists (select 1 from sesiones s where s.dia_id = sb.dia_id and s.ciclo = sb.ciclo)
  )
  select perfil, hoja, dia, ciclo, etiqueta, ejercicio, ej_orden, ej_n, serie,
         peso, reps, rir, ajuste, cambiado, exacto, borrar, cardio
    from filas
   order by perfil, dorden, ciclo, o, ej_orden nulls first, serie;
$function$
;

CREATE OR REPLACE FUNCTION public.exporta_perfil(perfil uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare P uuid := exporta_perfil.perfil; out jsonb; r jsonb; t text;
begin
  if not es_gestor() and P is distinct from mi_perfil() then raise exception 'solo el gestor o la propia persona'; end if;
  if not exists (select 1 from perfiles where id = P) then raise exception 'perfil desconocido'; end if;
  out := jsonb_build_object('exportado_en', now(), 'perfil', (select to_jsonb(x) from perfiles x where x.id = P));
  foreach t in array array['ficha','consentimientos','medidas','objetivos','calculos','gimnasios','rutinas','dias','ejercicios',
                           'series_prescritas','sesiones','series','dietas','comidas','items','dia_dieta','consumo','alimentos','registro'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from %I x where x.perfil_id = $1', t) into r using P;
    out := out || jsonb_build_object(t, r);
  end loop;
  return out;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.gestor_alta(j jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_nombre text := trim(coalesce(j->>'nombre', '')); v_correo text := lower(trim(coalesce(j->>'correo', ''))); k text;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  if v_nombre = '' then raise exception 'falta el nombre'; end if;
  if v_correo = '' then raise exception 'sin hoja hace falta su correo de Google: es por donde entra'; end if;
  if v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo no válido'; end if;
  if _dueno_correo(v_correo) is not null then raise exception 'ese correo ya tiene acceso'; end if;
  k := _alta(v_correo, v_nombre, j->>'servicio', coalesce(j->>'notas', ''), coalesce(j->>'sexo', ''), coalesce(j->>'objetivo', ''));
  return jsonb_build_object('ok', true, 'id', k, 'hoja', '', 'sinHoja', true, 'estado', 'pausa', 'avisos', '[]'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_baja(p_clave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u usuarios;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  select * into u from usuarios where clave = lower(p_clave);
  if not found then raise exception 'perfil desconocido'; end if;
  if u.fijo then raise exception 'ese usuario es fijo: no se da de baja desde aquí'; end if;
  update usuarios set estado = 'baja', actualizado_en = now() where clave = u.clave;
  if u.perfil_id is not null then
    update perfiles set estado = 'baja' where id = u.perfil_id;
    perform cierra_sesiones(u.perfil_id);
  end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_enlace(p_nuevo boolean DEFAULT false, p_on boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e enlace_alta;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  select * into e from enlace_alta where id = 1;
  if not found then insert into enlace_alta (id, codigo) values (1, _cod_nuevo()) returning * into e;
  elsif p_nuevo then update enlace_alta set codigo = _cod_nuevo(), activo = true where id = 1 returning * into e; end if;
  if p_on is not null then update enlace_alta set activo = p_on where id = 1 returning * into e; end if;
  return jsonb_build_object('ok', true, 'codigo', e.codigo, 'on', e.activo, 'altas', e.altas,
                            'ultima', coalesce((extract(epoch from e.ultima) * 1000)::bigint, 0));
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_ficha(p_clave text, campos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u usuarios; c text; cs text[]; d text;
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  select * into u from usuarios where clave = lower(p_clave);
  if not found then raise exception 'perfil desconocido'; end if;
  if campos ? 'servicio' then
    if campos->>'servicio' not in ('entreno', 'dieta', 'completo') then raise exception 'servicio no válido'; end if;
    u.servicio := campos->>'servicio';
  end if;
  if campos ? 'inicio' then u.inicio := coalesce(campos->>'inicio', ''); end if;
  if campos ? 'objetivo' then u.objetivo := coalesce(campos->>'objetivo', ''); end if;
  if campos ? 'notas' then u.notas := coalesce(campos->>'notas', ''); end if;
  if campos ? 'sexo' then u.sexo := case when lower(left(coalesce(campos->>'sexo', ''), 1)) in ('h', 'm') then lower(left(campos->>'sexo', 1)) else '' end; end if;
  if not u.fijo then
    if coalesce(trim(campos->>'nombre'), '') <> '' then u.nombre := trim(campos->>'nombre'); end if;
    if campos ? 'estado' then
      if campos->>'estado' not in ('activo', 'pausa', 'baja') then raise exception 'estado no válido'; end if;
      u.estado := campos->>'estado';
    end if;
    if campos ? 'correo' then
      cs := _correos(campos->>'correo');
      foreach c in array cs loop
        if c !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo no válido'; end if;
        d := _dueno_correo(c);
        if d is not null and d <> u.clave then raise exception 'el correo % ya es de otro usuario', c; end if;
      end loop;
      u.correo := array_to_string(cs, ', ');
      if array_length(cs, 1) > 0 then
        u.perfil_id := coalesce((select pf.id from perfiles pf where lower(pf.correo) = cs[1] limit 1), u.perfil_id);
      end if;
    end if;
  end if;
  update usuarios set servicio = u.servicio, inicio = u.inicio, objetivo = u.objetivo, notas = u.notas, sexo = u.sexo,
         nombre = u.nombre, estado = u.estado, correo = u.correo, perfil_id = u.perfil_id, actualizado_en = now()
   where clave = u.clave;
  if not u.fijo and u.perfil_id is not null then
    update perfiles set estado = u.estado::estado_perfil, servicio = u.servicio::servicio, nombre = u.nombre where id = u.perfil_id;
  end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_invita(p_nombre text, p_servicio text, p_dias integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare cod text := _cod_nuevo();
        s text := case when p_servicio in ('entreno', 'dieta', 'completo') then p_servicio else 'completo' end;
        cad timestamptz := now() + make_interval(days => least(60, greatest(1, coalesce(p_dias, 14))));
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'falta el nombre'; end if;
  insert into invitaciones (huella, nombre, servicio, caduca) values (_huella(cod), trim(p_nombre), s, cad);
  return jsonb_build_object('ok', true, 'codigo', cod, 'caduca', (extract(epoch from cad) * 1000)::bigint,
                            'nombre', trim(p_nombre), 'servicio', s);
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_invita_baja(p_h text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  delete from invitaciones where huella = p_h;
  if not found then raise exception 'invitación desconocida'; end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_invitaciones()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  return jsonb_build_object('lista', coalesce((select jsonb_agg(jsonb_build_object(
      'h', huella, 'nombre', nombre, 'servicio', servicio,
      'caduca', coalesce((extract(epoch from caduca) * 1000)::bigint, 0),
      'usada', coalesce((extract(epoch from usada) * 1000)::bigint, 0),
      'creada', (extract(epoch from creada) * 1000)::bigint, 'id', coalesce(clave, '')) order by creada desc)
    from invitaciones), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_modulos(p_clave text, p_modulos text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid uuid; m text[];
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  m := array(select distinct x from unnest(coalesce(p_modulos, '{}'::text[])) x order by 1);
  if not m <@ array['entreno_fuerza','entreno_hyrox','dieta','prep']::text[] then raise exception 'herramienta desconocida'; end if;
  select u.perfil_id into pid from usuarios u where u.clave = p_clave;
  if pid is null then raise exception 'no encuentro a esa persona'; end if;
  update perfiles set modulos = m where id = pid;
  update usuarios set prep = ('prep' = any(m)) where clave = p_clave;
  return jsonb_build_object('ok', true, 'modulos', to_jsonb(m));
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_modulos_lee()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  return coalesce((select jsonb_object_agg(u.clave, to_jsonb(coalesce(p.modulos, _modulos_def(p.servicio::text, coalesce(p.gestor,false)))))
    from usuarios u join perfiles p on p.id = u.perfil_id), '{}'::jsonb);
end $function$
;

CREATE OR REPLACE FUNCTION public.gestor_usuarios()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not es_gestor() then raise exception 'solo para el gestor'; end if;
  return jsonb_build_object('central', '', 'perfiles', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', u.clave, 'nombre', coalesce(nullif(u.nombre, ''), nullif(p.nombre, ''), u.clave), 'hoja', u.hoja,
      'fijo', u.fijo, 'gestor', coalesce(p.gestor, false),
      'correos', case when u.fijo then (case when coalesce(p.correo, '') <> '' then jsonb_build_array(lower(p.correo)) else '[]'::jsonb end)
                      else to_jsonb(_correos(u.correo)) end,
      'servicio', case when u.servicio in ('entreno', 'dieta', 'completo') then u.servicio else 'completo' end,
      'estado', case when u.fijo then 'activo' else coalesce(nullif(u.estado, ''), 'activo') end,
      'inicio', u.inicio, 'objetivo', u.objetivo, 'compartida', u.compartida, 'notas', u.notas,
      'sexo', case when lower(left(u.sexo, 1)) in ('h', 'm') then lower(left(u.sexo, 1)) else '' end
    ) order by u.orden, u.clave)
    from usuarios u left join perfiles p on p.id = u.perfil_id), '[]'::jsonb));
end $function$
;

CREATE OR REPLACE FUNCTION public.guarda_dia_dieta(perfil uuid, fecha date, tipo tipo_dia, notas text, filas jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare d uuid;
begin
  insert into dia_dieta (perfil_id, fecha, tipo_dia, notas)
  values (guarda_dia_dieta.perfil, guarda_dia_dieta.fecha, guarda_dia_dieta.tipo, guarda_dia_dieta.notas)
  on conflict (perfil_id, fecha) do update set tipo_dia = excluded.tipo_dia, notas = excluded.notas, actualizada_en = now()
  returning id into d;
  delete from consumo where dia_id = d;
  insert into consumo (dia_id, perfil_id, alimento_id, texto, cantidad, unidad, estado, extra, orden)
  select d, guarda_dia_dieta.perfil,
         nullif(f->>'alimento_id','')::uuid,
         left(coalesce(f->>'texto',''), 300),
         nullif(f->>'cantidad','')::numeric,
         coalesce(nullif(f->>'unidad',''), 'g'),
         coalesce(nullif(f->>'estado',''), 'hecho')::estado_consumo,
         coalesce((f->>'extra')::boolean, false),
         coalesce((f->>'orden')::int, 0)
  from jsonb_array_elements(coalesce(guarda_dia_dieta.filas, '[]'::jsonb)) f;
  return d;
end $function$
;

CREATE OR REPLACE FUNCTION public.guarda_dieta(perfil uuid, j jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; n_co int := 0; n_it int := 0;
        desde date := coalesce(nullif(j ->> 'desde', '')::date, current_date); futura boolean; ex jsonb;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = perfil) then raise exception 'ese perfil no existe'; end if;
  if desde < current_date then desde := current_date; end if;
  futura := desde > current_date;
  ex := case when jsonb_typeof(j -> 'extra') = 'object' then j -> 'extra'
             else (select extra from dietas where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and extra is not null
                   order by creada_en desc limit 1) end;
  if futura then
    update dietas set origen = 'anulada' where perfil_id = perfil and tipo = 'dieta' and origen = 'gestor' and not activa and vigente_desde > current_date;
  else
    update dietas set activa = false where perfil_id = perfil and activa;
  end if;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen, cambios, extra)
  values (perfil, desde, not futura, nullif(j ->> 'notas', ''), 'gestor', nullif(left(coalesce(j ->> 'cambios', ''), 2000), ''), ex) returning id into d_id;
  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora, obj_kcal, obj_prot, obj_hc, obj_grasa, obj_prot_r, obj_hc_r, obj_grasa_r, bloqueada)
    values (d_id, perfil, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''),
            (c ->> 'obj_kcal')::numeric, (c ->> 'obj_prot')::numeric, (c ->> 'obj_hc')::numeric, (c ->> 'obj_grasa')::numeric,
            (c ->> 'obj_prot_r')::numeric, (c ->> 'obj_hc_r')::numeric, (c ->> 'obj_grasa_r')::numeric,
            coalesce((c ->> 'bloqueada')::boolean, false))
    returning id into c_id;
    n_co := n_co + 1;
    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      insert into items (comida_id, perfil_id, alimento_id, cantidad, unidad, tipo_dia, grupo, orden)
      values (c_id, perfil, (it ->> 'alimento_id')::uuid, (it ->> 'cantidad')::numeric,
              coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia,
              coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0));
      n_it := n_it + 1;
    end loop;
  end loop;
  return jsonb_build_object('dieta', d_id, 'comidas', n_co, 'items', n_it, 'desde', desde, 'programada', futura);
end $function$
;

CREATE OR REPLACE FUNCTION public.guarda_plantilla(tipo_ text, nombre_ text, j jsonb, kcal jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d_id uuid; c jsonb; it jsonb; c_id uuid; yo uuid := mi_perfil(); n_it int := 0;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if tipo_ not in ('plantilla','comida') then raise exception 'tipo no válido'; end if;
  if coalesce(trim(nombre_),'') = '' then raise exception 'falta el nombre'; end if;
  insert into dietas (perfil_id, vigente_desde, activa, notas, origen, tipo, nombre, kcal_origen)
  values (yo, current_date, false, nullif(j ->> 'notas', ''), 'gestor', tipo_, trim(nombre_), kcal) returning id into d_id;
  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora, obj_prot, obj_hc, obj_grasa, obj_prot_r, obj_hc_r, obj_grasa_r, bloqueada)
    values (d_id, yo, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''),
            (c ->> 'obj_prot')::numeric, (c ->> 'obj_hc')::numeric, (c ->> 'obj_grasa')::numeric,
            (c ->> 'obj_prot_r')::numeric, (c ->> 'obj_hc_r')::numeric, (c ->> 'obj_grasa_r')::numeric,
            coalesce((c ->> 'bloqueada')::boolean, false))
    returning id into c_id;
    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      insert into items (comida_id, perfil_id, alimento_id, cantidad, unidad, tipo_dia, grupo, orden)
      values (c_id, yo, (it ->> 'alimento_id')::uuid, (it ->> 'cantidad')::numeric, coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia, coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0));
      n_it := n_it + 1;
    end loop;
  end loop;
  return jsonb_build_object('id', d_id, 'items', n_it);
end $function$
;

CREATE OR REPLACE FUNCTION public.guarda_rutina(p_rutina uuid, p_dias jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_perfil uuid; d jsonb; e jsonb; s jsonb; di int := 0; ei int; si int;
  v_dia uuid; v_ej uuid; v_modo text;
  dias_ok uuid[] := '{}'; ejs_ok uuid[] := '{}'; sps_ok uuid[] := '{}';
  n_ins int := 0; n_upd int := 0; n_del int := 0;
begin
  select perfil_id into v_perfil from rutinas where id = p_rutina;
  if v_perfil is null then raise exception 'rutina desconocida'; end if;
  if not (v_perfil = mi_perfil() or es_gestor()) then raise exception 'sin permiso'; end if;
  if jsonb_typeof(p_dias) <> 'array' or jsonb_array_length(p_dias) = 0 then raise exception 'la rutina necesita al menos un día'; end if;
  if exists (select 1 from rutinas where id = p_rutina and not es_plantilla) and not tiene_modulo(v_perfil, 'entreno') then
    raise exception 'esta persona no tiene el servicio de entreno';
  end if;
  for d in select * from jsonb_array_elements(p_dias) loop
    if d->>'id' is not null then dias_ok := dias_ok || (d->>'id')::uuid; end if;
    for e in select * from jsonb_array_elements(coalesce(d->'ejercicios','[]')) loop
      if e->>'id' is not null then ejs_ok := ejs_ok || (e->>'id')::uuid; end if;
      v_modo := coalesce(nullif(e->>'modo',''), 'fuerza');
      if v_modo not in ('fuerza','cardio','estacion') then raise exception 'tipo de ejercicio desconocido'; end if;
      if v_modo in ('cardio','estacion') and exists (select 1 from rutinas where id = p_rutina and not es_plantilla)
         and not tiene_modulo(v_perfil, 'entreno_hyrox') then
        raise exception 'carrera y estaciones solo para quien tiene Hyrox (%)', trim(e->>'nombre');
      end if;
      for s in select * from jsonb_array_elements(coalesce(e->'series','[]')) loop
        if s->>'id' is not null then sps_ok := sps_ok || (s->>'id')::uuid; end if;
      end loop;
    end loop;
  end loop;
  if exists (select 1 from dias x where x.rutina_id = p_rutina and not x.id = any(dias_ok)
             and exists (select 1 from sesiones z where z.dia_id = x.id)) then
    raise exception 'no se puede quitar un día que ya tiene entrenos apuntados';
  end if;
  if exists (select 1 from ejercicios x join dias y on y.id = x.dia_id where y.rutina_id = p_rutina and not x.id = any(ejs_ok)
             and exists (select 1 from series_prescritas p join series z on z.serie_prescrita_id = p.id where p.ejercicio_id = x.id)) then
    raise exception 'no se puede quitar un ejercicio que ya tiene series apuntadas';
  end if;
  if exists (select 1 from series_prescritas p join ejercicios x on x.id = p.ejercicio_id join dias y on y.id = x.dia_id
             where y.rutina_id = p_rutina and not p.id = any(sps_ok) and exists (select 1 from series z where z.serie_prescrita_id = p.id)) then
    raise exception 'no se puede quitar una serie que ya está apuntada';
  end if;
  with q as (delete from series_prescritas p using ejercicios x, dias y where x.id = p.ejercicio_id and y.id = x.dia_id and y.rutina_id = p_rutina and not p.id = any(sps_ok) returning 1) select n_del + count(*) into n_del from q;
  with q as (delete from ejercicios x using dias y where y.id = x.dia_id and y.rutina_id = p_rutina and not x.id = any(ejs_ok) returning 1) select n_del + count(*) into n_del from q;
  with q as (delete from dias x where x.rutina_id = p_rutina and not x.id = any(dias_ok) returning 1) select n_del + count(*) into n_del from q;
  update dias set orden = -1000 - orden where rutina_id = p_rutina;
  update ejercicios x set orden = -1000 - x.orden from dias y where y.id = x.dia_id and y.rutina_id = p_rutina;
  update series_prescritas p set orden = -1000 - p.orden from ejercicios x, dias y where x.id = p.ejercicio_id and y.id = x.dia_id and y.rutina_id = p_rutina;
  for d in select * from jsonb_array_elements(p_dias) loop
    di := di + 1;
    if d->>'id' is null then
      insert into dias(rutina_id, perfil_id, nombre, orden, es_descanso)
      values (p_rutina, v_perfil, coalesce(nullif(trim(d->>'nombre'),''),'DÍA '||di), di, coalesce((d->>'es_descanso')::boolean,false)) returning id into v_dia;
      n_ins := n_ins + 1;
    else
      v_dia := (d->>'id')::uuid;
      update dias set nombre = coalesce(nullif(trim(d->>'nombre'),''), nombre), orden = di,
        es_descanso = coalesce((d->>'es_descanso')::boolean, es_descanso)
      where id = v_dia and rutina_id = p_rutina;
      if not found then raise exception 'día ajeno a la rutina'; end if;
      n_upd := n_upd + 1;
    end if;
    ei := 0;
    for e in select * from jsonb_array_elements(coalesce(d->'ejercicios','[]')) loop
      ei := ei + 1;
      if coalesce(trim(e->>'nombre'),'') = '' then raise exception 'falta el nombre de un ejercicio'; end if;
      if e->>'id' is null then
        insert into ejercicios(dia_id, perfil_id, orden, bloque, nombre, config, aviso, enlace, modo)
        values (v_dia, v_perfil, ei, nullif(e->>'bloque',''), trim(e->>'nombre'), '', nullif(e->>'aviso',''), nullif(e->>'enlace',''),
                coalesce(nullif(e->>'modo',''), 'fuerza'))
        returning id into v_ej;
        n_ins := n_ins + 1;
      else
        v_ej := (e->>'id')::uuid;
        update ejercicios set dia_id = v_dia, orden = ei, bloque = nullif(e->>'bloque',''), nombre = trim(e->>'nombre'),
          aviso = nullif(e->>'aviso',''), enlace = coalesce(nullif(e->>'enlace',''), enlace),
          modo = case when e ? 'modo' then coalesce(nullif(e->>'modo',''), 'fuerza') else modo end
        where id = v_ej and dia_id in (select id from dias where rutina_id = p_rutina);
        if not found then raise exception 'ejercicio ajeno a la rutina'; end if;
        n_upd := n_upd + 1;
      end if;
      si := 0;
      for s in select * from jsonb_array_elements(coalesce(e->'series','[]')) loop
        si := si + 1;
        if s->>'id' is null then
          insert into series_prescritas(ejercicio_id, perfil_id, orden, reps, rir, descanso, notas, distancia, tiempo, pulso, esfuerzo, peso)
          values (v_ej, v_perfil, si, nullif(s->>'reps',''), nullif(s->>'rir',''), nullif(s->>'descanso','')::int, nullif(s->>'notas',''),
                  nullif(s->>'distancia','')::numeric, nullif(s->>'tiempo','')::numeric, nullif(s->>'pulso','')::int, nullif(s->>'esfuerzo','')::numeric, nullif(s->>'peso','')::numeric);
          n_ins := n_ins + 1;
        else
          update series_prescritas set ejercicio_id = v_ej, orden = si, reps = nullif(s->>'reps',''), rir = nullif(s->>'rir',''),
            descanso = nullif(s->>'descanso','')::int, notas = nullif(s->>'notas',''),
            distancia = case when s ? 'distancia' then nullif(s->>'distancia','')::numeric else distancia end,
            tiempo    = case when s ? 'tiempo'    then nullif(s->>'tiempo','')::numeric    else tiempo end,
            pulso     = case when s ? 'pulso'     then nullif(s->>'pulso','')::int         else pulso end,
            esfuerzo  = case when s ? 'esfuerzo'  then nullif(s->>'esfuerzo','')::numeric  else esfuerzo end,
            peso      = case when s ? 'peso'      then nullif(s->>'peso','')::numeric      else peso end
          where id = (s->>'id')::uuid and ejercicio_id in (select x.id from ejercicios x join dias y on y.id = x.dia_id where y.rutina_id = p_rutina);
          if not found then raise exception 'serie ajena a la rutina'; end if;
          n_upd := n_upd + 1;
        end if;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('ok', true, 'nuevos', n_ins, 'cambiados', n_upd, 'quitados', n_del);
end $function$
;

CREATE OR REPLACE FUNCTION public.importa_dieta(perfil uuid, j jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  d_id uuid; c jsonb; it jsonb; c_id uuid; a jsonb;
  n_al int := 0; n_co int := 0; n_it int := 0; sin_al int := 0; aid uuid;
begin
  if perfil is null then raise exception 'falta el perfil'; end if;
  if not exists (select 1 from perfiles where id = perfil) then
    raise exception 'ese perfil no existe';
  end if;

  for a in select * from jsonb_array_elements(coalesce(j -> 'alimentos', '[]'::jsonb)) loop
    insert into alimentos (perfil_id, nombre, marca, por, kcal, hc, prot, grasa, alias, fuente, confirmado)
    values (perfil, a ->> 'nombre', nullif(a ->> 'marca', ''), coalesce(nullif(a ->> 'por', ''), '100g'),
            (a ->> 'kcal')::numeric, (a ->> 'hc')::numeric, (a ->> 'prot')::numeric, (a ->> 'grasa')::numeric,
            case when a ? 'alias' then array(select jsonb_array_elements_text(a -> 'alias')) else null end,
            'hoja', true)
    on conflict (perfil_id, nombre) do update set
      marca = excluded.marca, por = excluded.por, kcal = excluded.kcal, hc = excluded.hc,
      prot = excluded.prot, grasa = excluded.grasa, alias = excluded.alias,
      fuente = 'hoja', confirmado = true;
    n_al := n_al + 1;
  end loop;

  update dietas set activa = false where perfil_id = perfil and activa;
  insert into dietas (perfil_id, vigente_desde, activa, notas)
  values (perfil, current_date, true, nullif(j ->> 'notas', ''))
  returning id into d_id;

  for c in select * from jsonb_array_elements(coalesce(j -> 'comidas', '[]'::jsonb)) loop
    insert into comidas (dieta_id, perfil_id, orden, nombre, hora)
    values (d_id, perfil, (c ->> 'orden')::int, c ->> 'nombre', nullif(c ->> 'hora', ''))
    returning id into c_id;
    n_co := n_co + 1;

    for it in select * from jsonb_array_elements(coalesce(c -> 'items', '[]'::jsonb)) loop
      aid := null;
      if nullif(it ->> 'alimento', '') is not null then
        select id into aid from alimentos
         where nombre = it ->> 'alimento' and (perfil_id = perfil or perfil_id is null)
         order by (perfil_id is null) limit 1;
        if aid is null then sin_al := sin_al + 1; end if;
      end if;
      insert into items (comida_id, perfil_id, alimento_id, texto, cantidad, unidad,
                         tipo_dia, grupo, orden, nota, etiqueta)
      values (c_id, perfil, aid, nullif(it ->> 'texto', ''),
              (it ->> 'cantidad')::numeric, coalesce(nullif(it ->> 'unidad', ''), 'g'),
              coalesce(nullif(it ->> 'tipo_dia', ''), 'ambos')::tipo_dia,
              coalesce((it ->> 'grupo')::int, 0), coalesce((it ->> 'orden')::int, 0),
              nullif(it ->> 'nota', ''), nullif(it ->> 'etiqueta', ''));
      n_it := n_it + 1;
    end loop;
  end loop;

  return jsonb_build_object('ok', true, 'dieta', d_id, 'alimentos', n_al,
                            'comidas', n_co, 'items', n_it, 'sin_alimento', sin_al);
end $function$
;

CREATE OR REPLACE FUNCTION public.importa_hoja(perfil uuid, j jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare P uuid := importa_hoja.perfil; rid uuid; did uuid; eid uuid; spid uuid; sid uuid;
        ant uuid; ant_hoja text; hoja_n text := nullif(j->>'hoja', ''); modo text := coalesce(j->>'modo', ''); archivada boolean := false;
        d jsonb; e jsonb; s jsonb; g jsonb; x jsonb; io int := 0; eo int; so int; num text;
        nom text; des date; nser int := 0; nses int := 0;
begin
  perform set_config('tracker.importando', 'si', true);
  if not exists (select 1 from perfiles where id = P) then raise exception 'perfil desconocido'; end if;
  select id, nombre, desde, hoja into ant, nom, des, ant_hoja from rutinas where perfil_id = P and activa;
  if ant is not null and modo <> 'editar'
     and (modo = 'nuevo' or (hoja_n is not null and ant_hoja is not null and hoja_n <> ant_hoja)) then
    update rutinas set activa = false where id = ant;
    archivada := true;
    nom := coalesce(nullif(j->>'r', ''), 'Mesociclo desde ' || to_char(current_date, 'DD/MM/YYYY'));
    des := coalesce((j->>'desde')::date, current_date);
  else
    nom := coalesce(nullif(j->>'r', ''), nom, 'Rutina');
    des := coalesce((j->>'desde')::date, des);
    delete from rutinas where perfil_id = P and activa;
  end if;
  insert into rutinas (perfil_id, nombre, activa, desde, leyenda, hoja)
  values (P, nom, true, des, case when jsonb_typeof(j->'ley') = 'array' then j->'ley' end, hoja_n)
  returning id into rid;
  for d in select * from jsonb_array_elements(j->'dias') loop
    io := io + 1;
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso)
    values (rid, P, d->>'n', io, coalesce((d->>'d')::int, 0) = 1) returning id into did;
    if coalesce((d->>'d')::int, 0) = 1 then continue; end if;
    create temp table if not exists _ses (ciclo int, id uuid) on commit drop; delete from _ses where true;
    for g in select * from jsonb_array_elements(coalesce(d->'ses', '[]')) loop
      insert into sesiones (perfil_id, dia_id, ciclo, fecha, etiqueta, cardio, gimnasio_id, gimnasio_libre)
      values (P, did, (g->>0)::int, (g->>1)::date, g->>3, nullif(g->>4, ''),
        coalesce((select id from gimnasios where perfil_id = P and lower(nombre) = lower(g->>2)),
                 case when g->>2 is null then (select id from gimnasios where perfil_id = P and habitual) end),
        case when g->>2 is not null and not exists (select 1 from gimnasios where perfil_id = P and lower(nombre) = lower(g->>2)) then g->>2 end)
      returning id into sid;
      insert into _ses values ((g->>0)::int, sid); nses := nses + 1;
    end loop;
    eo := 0;
    for e in select * from jsonb_array_elements(d->'ej') loop
      eo := eo + 1;
      insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, enlace)
      values (did, P, eo, e->>'b', e->>'a', e->>'n', e->>'c', e->>'l') returning id into eid;
      so := 0;
      for s in select * from jsonb_array_elements(e->'s') loop
        so := so + 1;
        insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, notas)
        values (eid, P, so, s->>0, s->>1, (s->>2)::int, s->>3) returning id into spid;
        for x in select * from jsonb_array_elements(s->4) loop
          num := replace(btrim(x->>1), ',', '.');
          insert into series (sesion_id, serie_prescrita_id, perfil_id, orden, peso, peso_texto, reps, rir, ajuste)
          values ((select id from _ses where ciclo = (x->>0)::int), spid, P, so,
            case when num ~ '^-?\d+(\.\d+)?$' then num::numeric end,
            case when num ~ '^-?\d+(\.\d+)?$' then null else nullif(x->>1, '') end,
            nullif(x->>2, ''), nullif(x->>3, ''), nullif(x->>4, ''));
          nser := nser + 1;
        end loop;
      end loop;
    end loop;
  end loop;
  return jsonb_build_object('dias', io, 'sesiones', nses, 'series', nser, 'archivada', archivada);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.limita(p_clave text, p_max integer, p_minutos integer DEFAULT 60)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v timestamptz := to_timestamp(floor(extract(epoch from now()) / (p_minutos * 60)) * (p_minutos * 60)); c int;
begin
  insert into limites (clave, ventana, n) values (left(p_clave, 200), v, 1)
  on conflict (clave, ventana) do update set n = limites.n + 1
  returning n into c;
  if c > p_max then raise exception 'demasiadas peticiones; prueba más tarde' using errcode = 'P0429'; end if;
  if random() < 0.02 then delete from limites where ventana < now() - interval '1 day'; end if;
end $function$
;

CREATE OR REPLACE FUNCTION public.limpia_registro()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  delete from public.registro where cuando < now() - interval '90 days';
  get diagnostics n = row_count;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.limpia_sesiones(p_dias integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
declare n int;
begin
  delete from auth.sessions where coalesce(refreshed_at, updated_at, created_at) < now() - make_interval(days => p_dias);
  get diagnostics n = row_count;
  if n > 0 then insert into registro (tabla, op, despues) values ('sesiones_auth', 'DELETE', jsonb_build_object('caducadas', n, 'dias', p_dias)); end if;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.maquina_pon(p_gimnasio text, p_nombre text, p_libras boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g text := lower(trim(coalesce(p_gimnasio, ''))); n text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
begin
  perform limita('maq:' || coalesce(mi_perfil()::text, auth.uid()::text, '?'), 30);
  if g = '' or n = '' or length(n) > 40 then raise exception 'máquina no válida'; end if;
  if not es_gestor() and not exists (select 1 from public.gimnasios x where x.perfil_id = mi_perfil() and lower(trim(x.nombre)) = g) then
    raise exception 'ese gimnasio no es tuyo';
  end if;
  insert into public.maquinas (gimnasio, nombre, libras, perfil_id) values (g, n, coalesce(p_libras, false), mi_perfil())
  on conflict (gimnasio, lower(nombre)) do update set libras = excluded.libras, actualizada_en = now();
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.maquinas_lee()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_object_agg(g, l), '{}'::jsonb) from (
    select m.gimnasio as g, jsonb_agg(jsonb_build_object('nombre', m.nombre, 'libras', m.libras) order by lower(m.nombre)) as l
    from public.maquinas m
    where m.gimnasio in (select lower(trim(x.nombre)) from public.gimnasios x where x.perfil_id = mi_perfil())
       or es_gestor()
    group by m.gimnasio) t;
$function$
;

CREATE OR REPLACE FUNCTION public.mi_pareja()
 RETURNS TABLE(id uuid, nombre text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p.id, p.nombre
    from parejas pa
    join perfiles p on p.id = case when pa.a = mi_perfil() then pa.b else pa.a end
   where pa.a = mi_perfil() or pa.b = mi_perfil();
$function$
;

CREATE OR REPLACE FUNCTION public.mi_perfil()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select id from perfiles where auth_id = auth.uid() and estado in ('activo','pausa');
$function$
;

CREATE OR REPLACE FUNCTION public.mi_perfil_alta()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select id from perfiles where auth_id = auth.uid() and estado in ('activo','pausa','alta');
$function$
;

CREATE OR REPLACE FUNCTION public.mis_perfiles(todos boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with yo as (
    select p.id, p.gestor from perfiles p where p.auth_id = auth.uid() limit 1
  ),
  ficha as (
    select u.clave, u.perfil_id, coalesce(nullif(p.nombre, ''), nullif(u.nombre, ''), u.clave) as nombre,
           case when u.servicio in ('entreno', 'dieta', 'completo') then u.servicio else 'completo' end as servicio,
           case when lower(left(coalesce(u.sexo, ''), 1)) in ('h', 'm') then lower(left(u.sexo, 1)) else '' end as sexo,
           coalesce(u.hoja, '') = '' as sin_hoja, u.prep, u.fijo, coalesce(u.estado, 'activo') as estado, u.orden
    from usuarios u left join perfiles p on p.id = u.perfil_id
  ),
  sale as (
    select f.*, jsonb_build_object('id', f.clave, 'name', f.nombre, 'servicio', f.servicio, 'sexo', f.sexo,
             'sinHoja', f.sin_hoja, 'prep', f.prep, 'pid', f.perfil_id, 'dias', '[]'::jsonb) as j
    from ficha f
  )
  select jsonb_build_object(
    'profiles', coalesce((select jsonb_agg(s.j order by s.orden nulls last) from sale s, yo
                 where s.perfil_id = yo.id
                   and (s.fijo or s.estado = 'activo' or (s.sin_hoja and s.estado = 'pausa'))), '[]'::jsonb),
    'gestor', coalesce((select gestor from yo), false),
    'sb', true,
    'base', true
  ) || case when todos and coalesce((select gestor from yo), false)
            then jsonb_build_object('todos', coalesce((select jsonb_agg(s.j order by s.orden nulls last) from sale s), '[]'::jsonb))
            else '{}'::jsonb end;
$function$
;

CREATE OR REPLACE FUNCTION public.periodo_sigue()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ult numeric(8,2);
begin
  if tg_op = 'INSERT' then
    insert into periodos (perfil_id, desde, servicio, estado)
    values (new.id, new.inicio, new.servicio, new.estado);
    return new;
  end if;
  -- Solo nos interesan los cambios de estado o de servicio.
  if new.estado is distinct from old.estado or new.servicio is distinct from old.servicio then
    -- La cuota acordada se arrastra al tramo nuevo: cambiar de estado no cambia
    -- lo que se cobra.
    select p.cuota into ult from periodos p
      where p.perfil_id = new.id order by p.desde desc limit 1;
    update periodos set hasta = current_date
      where perfil_id = new.id and hasta is null;
    -- Si el tramo que acabamos de cerrar empezaba hoy mismo, duraria cero dias:
    -- no es un tramo, es un cambio de opinion. Se borra.
    delete from periodos
      where perfil_id = new.id and hasta = desde and hasta = current_date;
    insert into periodos (perfil_id, desde, servicio, estado, cuota)
    values (new.id, current_date, new.servicio, new.estado, ult);
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.plantilla_rutina(p_rutina uuid, p_nombre text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid; v_perfil uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'la plantilla necesita un nombre'; end if;
  select perfil_id into v_perfil from rutinas where id = p_rutina;
  if v_perfil is null then raise exception 'esa rutina ya no esta'; end if;
  insert into rutinas (perfil_id, nombre, activa, es_plantilla, plantilla_nom, desde, notas, leyenda)
  select perfil_id, nombre, false, true, trim(p_nombre), current_date, notas, leyenda from rutinas where id = p_rutina
  returning id into v_id;
  with nd as (
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso)
    select v_id, v_perfil, d.nombre, d.orden, d.es_descanso from dias d where d.rutina_id = p_rutina
    returning id, orden),
  ne as (
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace, modo)
    select nd.id, v_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace, e.modo
      from ejercicios e join dias d on d.id = e.dia_id join nd on nd.orden = d.orden
     where d.rutina_id = p_rutina
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas, distancia, tiempo, pulso, esfuerzo, peso)
  select ne.id, v_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas, sp.distancia, sp.tiempo, sp.pulso, sp.esfuerzo, sp.peso
    from series_prescritas sp join ejercicios e on e.id = sp.ejercicio_id join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_rutina;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.prefs_pon(perfil uuid, cambios jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare P uuid := prefs_pon.perfil; actual jsonb; c jsonb; k text; t bigint; n int := 0;
begin
  if P is null or not (P = mi_perfil() or es_gestor()) then raise exception 'sin acceso a ese perfil'; end if;
  if jsonb_typeof(cambios) <> 'array' or jsonb_array_length(cambios) > 200 then raise exception 'cambios no válidos'; end if;
  select prefs into actual from perfiles where id = P for update;
  if actual is null then raise exception 'perfil desconocido'; end if;
  for c in select * from jsonb_array_elements(cambios) loop
    k := c->>'clave'; t := coalesce((c->>'t')::bigint, (extract(epoch from now()) * 1000)::bigint);
    if k is null or k !~ '^(gym|salto\|[^|]{1,60}\|[^|]{1,120})$' then continue; end if;
    if coalesce((actual->k->>'t')::bigint, 0) > t then continue; end if;
    actual := actual || jsonb_build_object(k, jsonb_build_object('v', left(coalesce(c->>'valor', ''), 60), 't', t));
    n := n + 1;
  end loop;
  update perfiles set prefs = actual where id = P;
  return jsonb_build_object('ok', true, 'n', n);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.reps_bloques(t text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case when t ~ '^\s*\d+(\s*\+\s*\d+)+\s*$'
              then (regexp_match(t, '^\s*(\d+)'))[1]::numeric
              else reps_num(t) end;
$function$
;

CREATE OR REPLACE FUNCTION public.reps_num(t text)
 RETURNS numeric
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare limpio text; a numeric; b numeric; total numeric;
begin
  if t is null then return null; end if;
  if dur_seg(t) is not null then return null; end if;
  limpio := regexp_replace(t, '\(.*?\)', '', 'g');
  if limpio ~* '^\s*\d+\s*x\s*\d+\s*$' then
    a := (regexp_match(limpio, '^\s*(\d+)'))[1]::numeric;
    b := (regexp_match(limpio, 'x\s*(\d+)\s*$', 'i'))[1]::numeric;
    return a * b;
  end if;
  select sum(replace(m[1], ',', '.')::numeric) into total
    from regexp_matches(limpio, '\d+(?:[.,]\d+)?', 'g') as m;
  return total;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.rescata_avisos()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'vault'
AS $function$
declare
  MARGEN constant int := 60;          -- segundos de cortesia para la cadena de saltos
  llave text;
  destino text;
  cuantos int;
begin
  select count(*) into cuantos
    from push_avisos
   where estado = 'pendiente'
     and enviar_en <= now() - make_interval(secs => MARGEN);

  if cuantos = 0 then
    return jsonb_build_object('rescatados', 0);
  end if;

  select decrypted_secret into llave
    from vault.decrypted_secrets where name = 'service_key';
  select decrypted_secret into destino
    from vault.decrypted_secrets where name = 'functions_url';

  if llave is null or destino is null then
    return jsonb_build_object('rescatados', 0, 'falta',
      'pon service_key y functions_url en el Vault');
  end if;

  perform net.http_post(
    url     := destino || '/push',
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || llave,
                 'apikey', llave),
    body    := jsonb_build_object('accion', 'rescata'),
    timeout_milliseconds := 20000
  );

  return jsonb_build_object('pendientes', cuantos, 'llamada', true);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.respaldo_para(correo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'respaldo', 'auth'
AS $function$
declare cuando timestamptz; out jsonb;
begin
  if not exists (select 1 from public.perfiles p join auth.users u on u.id = p.auth_id
                  where p.gestor and p.estado = 'activo' and lower(u.email) = lower(coalesce(respaldo_para.correo, ''))) then
    return null;
  end if;
  select max(c.creada_en) into cuando from respaldo.copias c;
  select jsonb_build_object('creada_en', cuando, 'tablas', coalesce(jsonb_object_agg(c.tabla, c.filas), '{}'::jsonb))
    into out from respaldo.copias c where c.creada_en = cuando;
  return out;
end $function$
;

CREATE OR REPLACE FUNCTION public.rir_num(t text)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case
    when t is null or btrim(t) = '' then null
    when upper(btrim(t)) in ('RP','RPP','DS','F','FALLO') then 0
    when btrim(replace(t, ',', '.')) ~ '^[0-9]+(\.[0-9]+)?$'
      then btrim(replace(t, ',', '.'))::numeric
    else null end;
$function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.rutina_borrador(p_perfil uuid, p_desde uuid DEFAULT NULL::uuid, p_nombre text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid;
begin
  if not es_gestor() then raise exception 'solo el gestor'; end if;
  if not exists (select 1 from perfiles where id = p_perfil) then raise exception 'ese perfil no existe'; end if;
  if not tiene_modulo(p_perfil, 'entreno') then raise exception 'esta persona no tiene el servicio de entreno'; end if;
  if p_desde is not null and not tiene_modulo(p_perfil, 'entreno_hyrox')
     and exists (select 1 from ejercicios e join dias d on d.id = e.dia_id where d.rutina_id = p_desde and e.modo in ('cardio','estacion')) then
    raise exception 'esa rutina lleva carrera o estaciones y esta persona no tiene Hyrox';
  end if;
  select id into v_id from rutinas where perfil_id = p_perfil and borrador and not es_plantilla order by creado_en desc limit 1;
  if v_id is not null then return v_id; end if;
  insert into rutinas (perfil_id, nombre, activa, es_plantilla, desde, borrador, leyenda)
  values (p_perfil, coalesce(nullif(trim(p_nombre), ''), (select nombre from rutinas where id = p_desde), 'Mesociclo nuevo'),
          false, false, null, true, (select leyenda from rutinas where id = p_desde))
  returning id into v_id;
  if p_desde is null then
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso) values (v_id, p_perfil, 'DÍA 1', 1, false);
    return v_id;
  end if;
  if not exists (select 1 from rutinas where id = p_desde) then raise exception 'esa rutina ya no esta'; end if;
  with nd as (
    insert into dias (rutina_id, perfil_id, nombre, orden, es_descanso)
    select v_id, p_perfil, d.nombre, d.orden, d.es_descanso from dias d where d.rutina_id = p_desde
    returning id, orden),
  ne as (
    insert into ejercicios (dia_id, perfil_id, orden, bloque, aviso, nombre, config, tecnica, notas, enlace, modo)
    select nd.id, p_perfil, e.orden, e.bloque, e.aviso, e.nombre, e.config, e.tecnica, e.notas, e.enlace, e.modo
      from ejercicios e join dias d on d.id = e.dia_id join nd on nd.orden = d.orden
     where d.rutina_id = p_desde
    returning id, dia_id, orden)
  insert into series_prescritas (ejercicio_id, perfil_id, orden, reps, rir, descanso, aproximacion, tecnica, notas, distancia, tiempo, pulso, esfuerzo, peso)
  select ne.id, p_perfil, sp.orden, sp.reps, sp.rir, sp.descanso, sp.aproximacion, sp.tecnica, sp.notas, sp.distancia, sp.tiempo, sp.pulso, sp.esfuerzo, sp.peso
    from series_prescritas sp join ejercicios e on e.id = sp.ejercicio_id join dias d on d.id = e.dia_id
    join nd on nd.orden = d.orden join ne on ne.dia_id = nd.id and ne.orden = e.orden
   where d.rutina_id = p_desde;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.serie_desde_hoja(perfil uuid, j jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare P uuid := serie_desde_hoja.perfil; did uuid; eid uuid; spid uuid; sid uuid; gid uuid; xid uuid;
        cic int := (j->>'ciclo')::int; v jsonb := j->'v'; num text; hay boolean;
begin
  select d.id into did from dias d join rutinas r on r.id = d.rutina_id and r.activa
   where r.perfil_id = P and lower(d.nombre) = lower(j->>'dia') limit 1;
  if did is null then raise exception 'no existe el día % en la base', j->>'dia'; end if;
  if cic is null then raise exception 'falta el microciclo'; end if;
  select id into sid from sesiones where dia_id = did and ciclo = cic;
  if sid is null then
    if coalesce((j->>'borrar')::boolean, false) then return jsonb_build_object('ok', true, 'nada', true); end if;
    gid := (select id from gimnasios where perfil_id = P and lower(nombre) = lower(nullif(j->>'gim', '')));
    insert into sesiones (perfil_id, dia_id, ciclo, fecha, etiqueta, cardio, gimnasio_id, gimnasio_libre)
    values (P, did, cic, nullif(j->>'fecha', '')::date, nullif(j->>'etiqueta', ''), nullif(j->>'cardio', ''),
            coalesce(gid, case when nullif(j->>'gim', '') is null then (select id from gimnasios where perfil_id = P and habitual limit 1) end),
            case when gid is null then nullif(j->>'gim', '') end)
    returning id into sid;
  else
    update sesiones set
      etiqueta = coalesce(nullif(j->>'etiqueta', ''), etiqueta),
      fecha    = coalesce(nullif(j->>'fecha', '')::date, fecha),
      cardio   = case when j ? 'cardio' then nullif(j->>'cardio', '') else cardio end
     where id = sid;
  end if;
  if nullif(j->>'ej', '') is null then return jsonb_build_object('ok', true, 'sesion', sid); end if;
  select id into eid from ejercicios where dia_id = did and lower(nombre) = lower(j->>'ej')
   order by orden offset greatest(coalesce((j->>'ej_n')::int, 1) - 1, 0) limit 1;
  select id into spid from series_prescritas where ejercicio_id = eid and orden = (j->>'serie')::int;
  if spid is null then raise exception 'no encuentro % serie % en la base', j->>'ej', j->>'serie'; end if;
  select id into xid from series where sesion_id = sid and serie_prescrita_id = spid;
  if coalesce((j->>'borrar')::boolean, false) then
    delete from series where id = xid;
    return jsonb_build_object('ok', true, 'borrada', xid is not null);
  end if;
  hay := exists (select 1 from jsonb_array_elements_text(coalesce(v, '[]')) t where btrim(t) <> '');
  if not hay then return jsonb_build_object('ok', true, 'nada', true); end if;
  num := replace(btrim(coalesce(v->>0, '')), ',', '.');
  if xid is null then
    insert into series (sesion_id, serie_prescrita_id, perfil_id, orden, peso, peso_texto, reps, rir, ajuste)
    values (sid, spid, P, (j->>'serie')::int,
            case when num ~ '^-?\d+(\.\d+)?$' then num::numeric end,
            case when num ~ '^-?\d+(\.\d+)?$' then null else nullif(v->>0, '') end,
            nullif(v->>1, ''), nullif(v->>2, ''), nullif(v->>3, ''))
    returning id into xid;
  else
    update series set
      peso       = case when num = '' then peso when num ~ '^-?\d+(\.\d+)?$' then num::numeric else null end,
      peso_texto = case when num = '' then peso_texto when num ~ '^-?\d+(\.\d+)?$' then null else v->>0 end,
      reps   = coalesce(nullif(v->>1, ''), reps),
      rir    = coalesce(nullif(v->>2, ''), rir),
      ajuste = coalesce(nullif(v->>3, ''), ajuste)
     where id = xid;
  end if;
  return jsonb_build_object('ok', true, 'serie', xid);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.solo_dados_de_alta()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', '') <> 'google' then
    raise exception 'solo se puede entrar con Google';
  end if;
  if not exists (select 1 from perfiles where lower(correo) = lower(new.email) and estado <> 'baja') then
    raise exception 'esta cuenta no está dada de alta';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.tiene_modulo(perfil uuid, m text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is not null and perfil is distinct from mi_perfil_alta() and not es_gestor() then false
    else coalesce((
      select case when p.modulos is null then true
                  when m = 'entreno' then p.modulos && array['entreno_fuerza','entreno_hyrox']::text[]
                  else m = any(p.modulos) end
      from perfiles p where p.id = perfil), true)
  end
$function$
;

CREATE OR REPLACE FUNCTION public.toca_actualizada()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin new.actualizada_en := now(); return new; end;
$function$
;

alter table public.ajustes enable row level security;

alter table public.alimentos enable row level security;

alter table public.biblioteca enable row level security;

alter table public.calculos enable row level security;

alter table public.cardio_dia enable row level security;

alter table public.checks enable row level security;

alter table public.comidas enable row level security;

alter table public.consentimientos enable row level security;

alter table public.consumo enable row level security;

alter table public.cuotas enable row level security;

alter table public.dia_dieta enable row level security;

alter table public.dias enable row level security;

alter table public.dieta_migracion enable row level security;

alter table public.dietas enable row level security;

alter table public.ejercicios enable row level security;

alter table public.enlace_alta enable row level security;

alter table public.equivalencias enable row level security;

alter table public.errores_app enable row level security;

alter table public.estado_sistema enable row level security;

alter table public.ficha enable row level security;

alter table public.frases enable row level security;

alter table public.gimnasios enable row level security;

alter table public.invitaciones enable row level security;

alter table public.items enable row level security;

alter table public.limites enable row level security;

alter table public.maquinas enable row level security;

alter table public.medidas enable row level security;

alter table public.objetivos enable row level security;

alter table public.parejas enable row level security;

alter table public.perfiles enable row level security;

alter table public.periodos enable row level security;

alter table public.planes enable row level security;

alter table public.plantillas_rutina enable row level security;

alter table public.push_avisos enable row level security;

alter table public.push_claves enable row level security;

alter table public.push_subs enable row level security;

alter table public.registro enable row level security;

alter table public.rutinas enable row level security;

alter table public.series enable row level security;

alter table public.series_prescritas enable row level security;

alter table public.sesiones enable row level security;

alter table public.suple_stock enable row level security;

alter table public.usuarios enable row level security;

create policy alimentos_alta on public.alimentos as PERMISSIVE for INSERT to authenticated with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy alimentos_cambia on public.alimentos as PERMISSIVE for UPDATE to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy alimentos_pareja on public.alimentos as PERMISSIVE for SELECT to public using (cocina_con(perfil_id));

create policy alimentos_quita on public.alimentos as PERMISSIVE for DELETE to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy alimentos_ver on public.alimentos as PERMISSIVE for SELECT to authenticated using (((perfil_id IS NULL) OR (perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy biblioteca_alta on public.biblioteca as PERMISSIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy biblioteca_cambia on public.biblioteca as PERMISSIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy biblioteca_quita on public.biblioteca as PERMISSIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy biblioteca_ver on public.biblioteca as PERMISSIVE for SELECT to authenticated using (true);

create policy calculos_gestor on public.calculos as PERMISSIVE for ALL to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy cardio_dia_mios on public.cardio_dia as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy cardio_dia_modulo_ins on public.cardio_dia as RESTRICTIVE for INSERT to authenticated with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'entreno'::text)));

create policy cardio_dia_modulo_upd on public.cardio_dia as RESTRICTIVE for UPDATE to authenticated using (true) with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'entreno'::text)));

create policy checks_alta on public.checks as PERMISSIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy checks_cambia on public.checks as PERMISSIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy checks_quita on public.checks as PERMISSIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy checks_ver on public.checks as PERMISSIVE for SELECT to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy comidas_mias on public.comidas as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy comidas_pareja on public.comidas as PERMISSIVE for SELECT to public using (cocina_con(perfil_id));

create policy comidas_pauta_del on public.comidas as RESTRICTIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy comidas_pauta_ins on public.comidas as RESTRICTIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy comidas_pauta_upd on public.comidas as RESTRICTIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy consentimientos_pon on public.consentimientos as PERMISSIVE for INSERT to authenticated with check ((perfil_id = ( SELECT mi_perfil() AS mi_perfil)));

create policy consentimientos_ver on public.consentimientos as PERMISSIVE for SELECT to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy consumo_mios on public.consumo as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy consumo_modulo_ins on public.consumo as RESTRICTIVE for INSERT to authenticated with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'dieta'::text)));

create policy consumo_modulo_upd on public.consumo as RESTRICTIVE for UPDATE to authenticated using (true) with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'dieta'::text)));

create policy cuotas_gestor on public.cuotas as PERMISSIVE for ALL to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy dia_dieta_mios on public.dia_dieta as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy dia_dieta_modulo_ins on public.dia_dieta as RESTRICTIVE for INSERT to authenticated with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'dieta'::text)));

create policy dia_dieta_modulo_upd on public.dia_dieta as RESTRICTIVE for UPDATE to authenticated using (true) with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'dieta'::text)));

create policy dia_dieta_pareja on public.dia_dieta as PERMISSIVE for SELECT to public using (cocina_con(perfil_id));

create policy dias_mias on public.dias as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy dias_pauta_del on public.dias as RESTRICTIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy dias_pauta_ins on public.dias as RESTRICTIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy dias_pauta_upd on public.dias as RESTRICTIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy dieta_migracion_gestor on public.dieta_migracion as PERMISSIVE for ALL to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy dietas_mias on public.dietas as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy dietas_pareja on public.dietas as PERMISSIVE for SELECT to public using (cocina_con(perfil_id));

create policy dietas_pauta_del on public.dietas as RESTRICTIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy dietas_pauta_ins on public.dietas as RESTRICTIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy dietas_pauta_upd on public.dietas as RESTRICTIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy ejercicios_mias on public.ejercicios as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy ejercicios_pauta_del on public.ejercicios as RESTRICTIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy ejercicios_pauta_ins on public.ejercicios as RESTRICTIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy ejercicios_pauta_upd on public.ejercicios as RESTRICTIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy equivalencias_gestor on public.equivalencias as PERMISSIVE for ALL to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy errores_borra on public.errores_app as PERMISSIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy errores_pon on public.errores_app as PERMISSIVE for INSERT to authenticated with check (((perfil_id IS NULL) OR (perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy errores_ver on public.errores_app as PERMISSIVE for SELECT to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy estado_ver on public.estado_sistema as PERMISSIVE for SELECT to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy ficha_mia on public.ficha as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil_alta() AS mi_perfil_alta)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil_alta() AS mi_perfil_alta)) OR ( SELECT es_gestor() AS es_gestor)));

create policy frases_gestor on public.frases as PERMISSIVE for ALL to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy gimnasios_mias on public.gimnasios as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy items_mias on public.items as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy items_pareja on public.items as PERMISSIVE for SELECT to public using (cocina_con(perfil_id));

create policy items_pauta_del on public.items as RESTRICTIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy items_pauta_ins on public.items as RESTRICTIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy items_pauta_upd on public.items as RESTRICTIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy maquinas_gestor on public.maquinas as PERMISSIVE for ALL to public using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy medidas_mias on public.medidas as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil_alta() AS mi_perfil_alta)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil_alta() AS mi_perfil_alta)) OR ( SELECT es_gestor() AS es_gestor)));

create policy objetivos_mios on public.objetivos as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy parejas_gestor on public.parejas as PERMISSIVE for ALL to public using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy parejas_mias on public.parejas as PERMISSIVE for SELECT to public using (((a = ( SELECT mi_perfil_alta() AS mi_perfil_alta)) OR (b = ( SELECT mi_perfil_alta() AS mi_perfil_alta))));

create policy perfiles_alta on public.perfiles as PERMISSIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy perfiles_cambia on public.perfiles as PERMISSIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy perfiles_quita on public.perfiles as PERMISSIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy perfiles_ver on public.perfiles as PERMISSIVE for SELECT to authenticated using (((auth_id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_gestor() AS es_gestor)));

create policy periodos_gestor on public.periodos as PERMISSIVE for ALL to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy planes_gestor_lee on public.planes as PERMISSIVE for SELECT to authenticated using (es_gestor());

create policy planes_gestor_pon on public.planes as PERMISSIVE for INSERT to authenticated with check (es_gestor());

create policy plantillas_rutina_gestor on public.plantillas_rutina as PERMISSIVE for ALL to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy push_avisos_mios on public.push_avisos as PERMISSIVE for SELECT to authenticated using ((perfil_id = ( SELECT mi_perfil() AS mi_perfil)));

create policy push_subs_mias on public.push_subs as PERMISSIVE for SELECT to authenticated using ((perfil_id = ( SELECT mi_perfil() AS mi_perfil)));

create policy registro_gestor on public.registro as PERMISSIVE for SELECT to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy rutinas_alta on public.rutinas as PERMISSIVE for INSERT to authenticated with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy rutinas_cambia on public.rutinas as PERMISSIVE for UPDATE to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy rutinas_pauta_del on public.rutinas as RESTRICTIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy rutinas_pauta_ins on public.rutinas as RESTRICTIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy rutinas_pauta_upd on public.rutinas as RESTRICTIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy rutinas_quita on public.rutinas as PERMISSIVE for DELETE to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy rutinas_ver on public.rutinas as PERMISSIVE for SELECT to authenticated using (((perfil_id IS NULL) OR (perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy series_prescritas_mias on public.series_prescritas as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy series_prescritas_pauta_del on public.series_prescritas as RESTRICTIVE for DELETE to authenticated using (( SELECT es_gestor() AS es_gestor));

create policy series_prescritas_pauta_ins on public.series_prescritas as RESTRICTIVE for INSERT to authenticated with check (( SELECT es_gestor() AS es_gestor));

create policy series_prescritas_pauta_upd on public.series_prescritas as RESTRICTIVE for UPDATE to authenticated using (( SELECT es_gestor() AS es_gestor)) with check (( SELECT es_gestor() AS es_gestor));

create policy series_mias on public.series as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy series_modulo_ins on public.series as RESTRICTIVE for INSERT to authenticated with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'entreno'::text)));

create policy series_modulo_upd on public.series as RESTRICTIVE for UPDATE to authenticated using (true) with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'entreno'::text)));

create policy sesiones_mias on public.sesiones as PERMISSIVE for ALL to authenticated using (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil() AS mi_perfil)) OR ( SELECT es_gestor() AS es_gestor)));

create policy sesiones_modulo_ins on public.sesiones as RESTRICTIVE for INSERT to authenticated with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'entreno'::text)));

create policy sesiones_modulo_upd on public.sesiones as RESTRICTIVE for UPDATE to authenticated using (true) with check ((( SELECT es_gestor() AS es_gestor) OR tiene_modulo(perfil_id, 'entreno'::text)));

create policy suple_stock_mio on public.suple_stock as PERMISSIVE for ALL to public using (((perfil_id = ( SELECT mi_perfil_alta() AS mi_perfil_alta)) OR ( SELECT es_gestor() AS es_gestor))) with check (((perfil_id = ( SELECT mi_perfil_alta() AS mi_perfil_alta)) OR ( SELECT es_gestor() AS es_gestor)));

create policy usuarios_gestor_lee on public.usuarios as PERMISSIVE for SELECT to authenticated using (es_gestor());

CREATE TRIGGER al_entrar_enlazar_perfil AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION enlazar_perfil();

CREATE TRIGGER antes_de_alta BEFORE INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION solo_dados_de_alta();

CREATE TRIGGER aviso_acceso_gestor AFTER INSERT ON auth.sessions FOR EACH ROW EXECUTE FUNCTION aviso_acceso_gestor();

CREATE TRIGGER cardio_dia_actualizada BEFORE UPDATE ON public.cardio_dia FOR EACH ROW EXECUTE FUNCTION toca_actualizada();

CREATE TRIGGER consumo_actualizada BEFORE UPDATE ON public.consumo FOR EACH ROW EXECUTE FUNCTION toca_actualizada();

CREATE TRIGGER dia_dieta_actualizada BEFORE UPDATE ON public.dia_dieta FOR EACH ROW EXECUTE FUNCTION toca_actualizada();

CREATE TRIGGER errores_tope BEFORE INSERT ON public.errores_app FOR EACH ROW EXECUTE FUNCTION errores_tope();

CREATE TRIGGER ficha_actualizada BEFORE UPDATE ON public.ficha FOR EACH ROW EXECUTE FUNCTION toca_actualizada();

CREATE TRIGGER medidas_actualizada BEFORE UPDATE ON public.medidas FOR EACH ROW EXECUTE FUNCTION toca_actualizada();

CREATE TRIGGER padre_comida_id BEFORE INSERT OR UPDATE OF comida_id, perfil_id ON public.items FOR EACH ROW EXECUTE FUNCTION comprueba_padre('comidas', 'comida_id');

CREATE TRIGGER padre_dia_id BEFORE INSERT OR UPDATE OF dia_id, perfil_id ON public.consumo FOR EACH ROW EXECUTE FUNCTION comprueba_padre('dia_dieta', 'dia_id');

CREATE TRIGGER padre_dia_id BEFORE INSERT OR UPDATE OF dia_id, perfil_id ON public.ejercicios FOR EACH ROW EXECUTE FUNCTION comprueba_padre('dias', 'dia_id');

CREATE TRIGGER padre_dia_id BEFORE INSERT OR UPDATE OF dia_id, perfil_id ON public.sesiones FOR EACH ROW EXECUTE FUNCTION comprueba_padre('dias', 'dia_id');

CREATE TRIGGER padre_dieta_id BEFORE INSERT OR UPDATE OF dieta_id, perfil_id ON public.comidas FOR EACH ROW EXECUTE FUNCTION comprueba_padre('dietas', 'dieta_id');

CREATE TRIGGER padre_ejercicio_id BEFORE INSERT OR UPDATE OF ejercicio_id, perfil_id ON public.series_prescritas FOR EACH ROW EXECUTE FUNCTION comprueba_padre('ejercicios', 'ejercicio_id');

CREATE TRIGGER padre_gimnasio_id BEFORE INSERT OR UPDATE OF gimnasio_id, perfil_id ON public.sesiones FOR EACH ROW EXECUTE FUNCTION comprueba_padre('gimnasios', 'gimnasio_id');

CREATE TRIGGER padre_rutina_id BEFORE INSERT OR UPDATE OF rutina_id, perfil_id ON public.dias FOR EACH ROW EXECUTE FUNCTION comprueba_padre('rutinas', 'rutina_id');

CREATE TRIGGER padre_serie_prescrita_id BEFORE INSERT OR UPDATE OF serie_prescrita_id, perfil_id ON public.series FOR EACH ROW EXECUTE FUNCTION comprueba_padre('series_prescritas', 'serie_prescrita_id');

CREATE TRIGGER padre_sesion_id BEFORE INSERT OR UPDATE OF sesion_id, perfil_id ON public.series FOR EACH ROW EXECUTE FUNCTION comprueba_padre('sesiones', 'sesion_id');

CREATE TRIGGER perfiles_modulos_al_crear BEFORE INSERT ON public.perfiles FOR EACH ROW EXECUTE FUNCTION _modulos_al_crear();

CREATE TRIGGER perfiles_periodo AFTER INSERT OR UPDATE ON public.perfiles FOR EACH ROW EXECUTE FUNCTION periodo_sigue();

CREATE TRIGGER registro_biblioteca AFTER INSERT OR DELETE OR UPDATE ON public.biblioteca FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_cardio_dia AFTER INSERT OR DELETE OR UPDATE ON public.cardio_dia FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_comidas AFTER INSERT OR DELETE OR UPDATE ON public.comidas FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_consumo AFTER INSERT OR DELETE OR UPDATE ON public.consumo FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_dia_dieta AFTER INSERT OR DELETE OR UPDATE ON public.dia_dieta FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_dias AFTER INSERT OR DELETE OR UPDATE ON public.dias FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_dietas AFTER INSERT OR DELETE OR UPDATE ON public.dietas FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_ejercicios AFTER INSERT OR DELETE OR UPDATE ON public.ejercicios FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_ficha AFTER INSERT OR DELETE OR UPDATE ON public.ficha FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_gimnasios AFTER INSERT OR DELETE OR UPDATE ON public.gimnasios FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_items AFTER INSERT OR DELETE OR UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_medidas AFTER INSERT OR DELETE OR UPDATE ON public.medidas FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_objetivos AFTER INSERT OR DELETE OR UPDATE ON public.objetivos FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_perfiles AFTER INSERT OR DELETE OR UPDATE ON public.perfiles FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_rutinas AFTER INSERT OR DELETE OR UPDATE ON public.rutinas FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_series AFTER INSERT OR DELETE OR UPDATE ON public.series FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_series_prescritas AFTER INSERT OR DELETE OR UPDATE ON public.series_prescritas FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER registro_sesiones AFTER INSERT OR DELETE OR UPDATE ON public.sesiones FOR EACH ROW EXECUTE FUNCTION anota_cambio();

CREATE TRIGGER series_actualizada BEFORE UPDATE ON public.series FOR EACH ROW EXECUTE FUNCTION toca_actualizada();

CREATE TRIGGER sesiones_actualizada BEFORE UPDATE ON public.sesiones FOR EACH ROW EXECUTE FUNCTION toca_actualizada();

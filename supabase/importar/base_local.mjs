// Base local que imita lo mínimo de Supabase: esquema auth, roles y auth.uid()
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'fs';
export const MIG='/home/claude/tracker/supabase/migrations';
export async function nueva(hasta){
  const db=new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text);
    create or replace function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  `);
  for(const f of readdirSync(MIG).filter(x=>/^\d+_.*\.sql$/.test(x)).sort()){
    if(hasta&&f>hasta) break;
    try{ await db.exec(readFileSync(MIG+'/'+f,'utf8').replace(/create extension if not exists pgcrypto;/g,'')); }catch(e){ throw new Error(f+': '+e.message); }
  }
  return db;
}
// Ejecuta como un usuario autenticado (RLS activa)
export async function como(db,uid,fn){
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${uid||''}',false);`);
  try{ return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`); }
}

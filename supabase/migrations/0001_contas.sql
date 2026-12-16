-- Etapa 1: contas online. Perfil de cada pessoa, os jogos e as conquistas que ela mostra.
-- RLS em tudo: cada um escreve só o que é seu; quem está logado lê os perfis.

create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 3 and 24 and nome ~ '^[A-Za-z0-9_.-]+$'),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  bio text check (bio is null or char_length(bio) <= 160),
  tema text check (tema is null or tema in ('padrao', 'ps5', 'xbox')),
  criado_em timestamptz not null default now(),
  visto_em timestamptz not null default now()
);
create unique index perfis_nome_unico on public.perfis (lower(nome));

create table public.jogos_perfil (
  perfil uuid not null references public.perfis (id) on delete cascade,
  jogo_id text not null check (char_length(jogo_id) <= 120),
  nome text not null check (char_length(nome) <= 120),
  minutos integer not null default 0 check (minutos >= 0),
  ultima_vez timestamptz,
  primary key (perfil, jogo_id)
);

create table public.conquistas_perfil (
  perfil uuid not null references public.perfis (id) on delete cascade,
  jogo_id text not null check (char_length(jogo_id) <= 120),
  conquista_id text not null check (char_length(conquista_id) <= 60),
  nome text not null check (char_length(nome) <= 120),
  pontos integer not null default 0 check (pontos between 0 and 1000),
  pct integer not null default 0 check (pct between 0 and 100),
  quando timestamptz,
  primary key (perfil, jogo_id, conquista_id)
);

alter table public.perfis enable row level security;
alter table public.jogos_perfil enable row level security;
alter table public.conquistas_perfil enable row level security;

create policy "perfis: quem está logado lê" on public.perfis for select to authenticated using (true);
create policy "perfis: cada um muda o seu" on public.perfis for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "jogos: quem está logado lê" on public.jogos_perfil for select to authenticated using (true);
create policy "jogos: cada um põe o seu" on public.jogos_perfil for insert to authenticated with check ((select auth.uid()) = perfil);
create policy "jogos: cada um muda o seu" on public.jogos_perfil for update to authenticated using ((select auth.uid()) = perfil) with check ((select auth.uid()) = perfil);
create policy "jogos: cada um tira o seu" on public.jogos_perfil for delete to authenticated using ((select auth.uid()) = perfil);

create policy "conquistas: quem está logado lê" on public.conquistas_perfil for select to authenticated using (true);
create policy "conquistas: cada um põe a sua" on public.conquistas_perfil for insert to authenticated with check ((select auth.uid()) = perfil);
create policy "conquistas: cada um muda a sua" on public.conquistas_perfil for update to authenticated using ((select auth.uid()) = perfil) with check ((select auth.uid()) = perfil);
create policy "conquistas: cada um tira a sua" on public.conquistas_perfil for delete to authenticated using ((select auth.uid()) = perfil);

-- O perfil nasce com a conta, com o nome escolhido no cadastro (ou um provisório).
create function public.nova_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  pedido text := coalesce(new.raw_user_meta_data ->> 'nome', '');
  livre text;
begin
  livre := case when pedido ~ '^[A-Za-z0-9_.-]{3,24}$'
    and not exists (select 1 from public.perfis where lower(nome) = lower(pedido))
    then pedido else 'jogador' || substr(replace(new.id::text, '-', ''), 1, 8) end;
  insert into public.perfis (id, nome) values (new.id, livre);
  return new;
end $$;
create trigger nova_conta after insert on auth.users for each row execute function public.nova_conta();
revoke all on function public.nova_conta() from public, anon, authenticated;

-- Apagar a conta (LGPD): a própria pessoa apaga tudo o que é dela.
-- A foto sai antes, pelo app (API do Storage); aqui saem a conta e, em cascata, perfil, jogos e conquistas.
create function public.apagar_minha_conta() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = (select auth.uid());
end $$;
revoke all on function public.apagar_minha_conta() from public, anon;
grant execute on function public.apagar_minha_conta() to authenticated;

-- Fotos de perfil: qualquer um vê; cada um mexe só na sua pasta (<id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']);

create policy "avatares: cada um põe na sua pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatares: cada um troca a sua" on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatares: cada um apaga a sua" on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);

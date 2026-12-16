-- Etapa 2: amigos. Pedidos de amizade, bloqueios, quem está online (e jogando o quê) e a privacidade do perfil.

-- Quem vê as horas e conquistas: todos que estão logados, ou só os amigos.
alter table public.perfis add column visibilidade text not null default 'todos' check (visibilidade in ('todos', 'amigos'));

-- Funções de apoio fora da API pública (o schema "privado" não é exposto pelo PostgREST).
create schema if not exists privado;
grant usage on schema privado to authenticated;

create table public.amizades (
  de uuid not null references public.perfis (id) on delete cascade,
  para uuid not null references public.perfis (id) on delete cascade,
  estado text not null default 'pedido' check (estado in ('pedido', 'aceito')),
  criado_em timestamptz not null default now(),
  aceito_em timestamptz,
  primary key (de, para),
  check (de <> para)
);
-- Um par só tem uma linha, venha o pedido de qualquer lado.
create unique index amizades_par on public.amizades (least(de, para), greatest(de, para));
create index amizades_para on public.amizades (para);

create table public.bloqueios (
  quem uuid not null references public.perfis (id) on delete cascade,
  bloqueado uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (quem, bloqueado),
  check (quem <> bloqueado)
);
create index bloqueios_bloqueado on public.bloqueios (bloqueado);

-- O "online": o QG avisa a cada minuto; quem não avisa há 3 minutos está fora.
create table public.presenca (
  perfil uuid primary key references public.perfis (id) on delete cascade,
  jogando text check (jogando is null or char_length(jogando) <= 120),
  visto_em timestamptz not null default now()
);

create function privado.sao_amigos(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.amizades where estado = 'aceito' and ((de = a and para = b) or (de = b and para = a)))
$$;
create function privado.bloqueado(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bloqueios where (quem = a and bloqueado = b) or (quem = b and bloqueado = a))
$$;
revoke all on function privado.sao_amigos(uuid, uuid), privado.bloqueado(uuid, uuid) from public, anon;
grant execute on function privado.sao_amigos(uuid, uuid), privado.bloqueado(uuid, uuid) to authenticated;

alter table public.amizades enable row level security;
alter table public.bloqueios enable row level security;
alter table public.presenca enable row level security;

-- Amizades: cada um vê as suas; pede só em seu nome; só quem recebeu aceita; qualquer lado desfaz.
create policy "amizades: as minhas" on public.amizades for select to authenticated
  using ((select auth.uid()) in (de, para));
create policy "amizades: pedir" on public.amizades for insert to authenticated
  with check (de = (select auth.uid()) and estado = 'pedido' and aceito_em is null and not privado.bloqueado(de, para));
create policy "amizades: aceitar" on public.amizades for update to authenticated
  using (para = (select auth.uid()) and estado = 'pedido')
  with check (para = (select auth.uid()) and estado = 'aceito');
create policy "amizades: desfazer" on public.amizades for delete to authenticated
  using ((select auth.uid()) in (de, para));
-- Ao aceitar, só o estado e a hora mudam (nunca quem pediu ou quem recebeu).
revoke update on public.amizades from authenticated;
grant update (estado, aceito_em) on public.amizades to authenticated;

-- Bloqueios: cada um vê e mexe nos seus. Bloquear desfaz a amizade e os pedidos.
create policy "bloqueios: os meus" on public.bloqueios for select to authenticated using (quem = (select auth.uid()));
create policy "bloqueios: bloquear" on public.bloqueios for insert to authenticated with check (quem = (select auth.uid()));
create policy "bloqueios: desbloquear" on public.bloqueios for delete to authenticated using (quem = (select auth.uid()));

create function privado.ao_bloquear() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.amizades where (de = new.quem and para = new.bloqueado) or (de = new.bloqueado and para = new.quem);
  return new;
end $$;
revoke all on function privado.ao_bloquear() from public, anon, authenticated;
create trigger ao_bloquear after insert on public.bloqueios for each row execute function privado.ao_bloquear();

-- Presença: cada um escreve a sua; só os amigos a veem.
create policy "presenca: eu e meus amigos" on public.presenca for select to authenticated
  using (perfil = (select auth.uid()) or privado.sao_amigos((select auth.uid()), perfil));
create policy "presenca: a minha" on public.presenca for insert to authenticated with check (perfil = (select auth.uid()));
create policy "presenca: atualizar a minha" on public.presenca for update to authenticated
  using (perfil = (select auth.uid())) with check (perfil = (select auth.uid()));

-- Perfis: quem bloqueou (ou foi bloqueado) some da busca e da vista.
drop policy "perfis: quem está logado lê" on public.perfis;
create policy "perfis: quem está logado lê" on public.perfis for select to authenticated
  using (id = (select auth.uid()) or not privado.bloqueado((select auth.uid()), id));

-- Horas e conquistas: o dono, os amigos, ou todos se o perfil for aberto (e nunca quem está bloqueado).
drop policy "jogos: quem está logado lê" on public.jogos_perfil;
create policy "jogos: quem pode ver" on public.jogos_perfil for select to authenticated
  using (perfil = (select auth.uid()) or (not privado.bloqueado((select auth.uid()), perfil) and (
    exists (select 1 from public.perfis p where p.id = perfil and p.visibilidade = 'todos') or privado.sao_amigos((select auth.uid()), perfil))));
drop policy "conquistas: quem está logado lê" on public.conquistas_perfil;
create policy "conquistas: quem pode ver" on public.conquistas_perfil for select to authenticated
  using (perfil = (select auth.uid()) or (not privado.bloqueado((select auth.uid()), perfil) and (
    exists (select 1 from public.perfis p where p.id = perfil and p.visibilidade = 'todos') or privado.sao_amigos((select auth.uid()), perfil))));

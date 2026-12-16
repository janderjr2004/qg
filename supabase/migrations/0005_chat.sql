-- Etapa 3: chat entre amigos, com prints e replays. Conversas de duas pessoas (só amigos).
-- Tempo real pelo Realtime do Supabase, que respeita o RLS de leitura.

create table public.mensagens (
  id bigint generated always as identity primary key,
  de uuid not null references public.perfis (id) on delete cascade,
  para uuid not null references public.perfis (id) on delete cascade,
  texto text check (texto is null or char_length(texto) between 1 and 2000),
  anexo text check (anexo is null or char_length(anexo) <= 300),
  tipo text not null default 'texto' check (tipo in ('texto', 'print', 'replay')),
  criada_em timestamptz not null default now(),
  lida_em timestamptz,
  check (de <> para),
  check (texto is not null or anexo is not null)
);
create index mensagens_par on public.mensagens (least(de, para), greatest(de, para), criada_em desc);
create index mensagens_para_nao_lidas on public.mensagens (para) where lida_em is null;
create index mensagens_de on public.mensagens (de, criada_em desc);

alter table public.mensagens enable row level security;

-- Cada um lê as conversas de que faz parte; manda só em seu nome e só para amigos; marca como lida só o que recebeu.
create policy "mensagens: as minhas" on public.mensagens for select to authenticated
  using ((select auth.uid()) in (de, para));
create policy "mensagens: mandar" on public.mensagens for insert to authenticated
  with check (de = (select auth.uid()) and lida_em is null and privado.sao_amigos(de, para));
create policy "mensagens: marcar lida" on public.mensagens for update to authenticated
  using (para = (select auth.uid())) with check (para = (select auth.uid()));
create policy "mensagens: apagar a minha" on public.mensagens for delete to authenticated
  using (de = (select auth.uid()));
revoke update on public.mensagens from authenticated;
grant update (lida_em) on public.mensagens to authenticated;

-- Limite: 30 mensagens por minuto por pessoa (protege contra robô e enxurrada).
create function privado.limite_mensagens() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.mensagens where de = new.de and criada_em > now() - interval '1 minute') >= 30 then
    raise exception 'limite_mensagens' using hint = 'Muitas mensagens em pouco tempo. Espere um pouco.';
  end if;
  return new;
end $$;
revoke all on function privado.limite_mensagens() from public, anon, authenticated;
create trigger limite_mensagens before insert on public.mensagens for each row execute function privado.limite_mensagens();

-- Tempo real: as mensagens novas chegam na hora (o Realtime só entrega o que o RLS deixa ler).
alter publication supabase_realtime add table public.mensagens;

-- Denúncias: qualquer um denuncia; ninguém lê pelo app (só o dono do projeto, no painel).
create table public.denuncias (
  id bigint generated always as identity primary key,
  quem uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  alvo uuid not null references public.perfis (id) on delete cascade,
  mensagem bigint references public.mensagens (id) on delete set null,
  motivo text not null check (char_length(motivo) between 1 and 500),
  criada_em timestamptz not null default now()
);
alter table public.denuncias enable row level security;
create policy "denuncias: denunciar" on public.denuncias for insert to authenticated with check (quem = (select auth.uid()));

-- Prints e replays: privados. Caminho <quem mandou>/<para quem>/<arquivo>; só os dois veem; só amigos mandam.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prints', 'prints', false, 52428800, array['image/png', 'image/jpeg', 'image/webp', 'video/mp4']);

create function privado.pode_mandar_arquivo(caminho text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (storage.foldername(caminho))[1] = (select auth.uid())::text
    and exists (select 1 from public.amizades a where a.estado = 'aceito'
      and ((a.de = (select auth.uid()) and a.para::text = (storage.foldername(caminho))[2])
        or (a.para = (select auth.uid()) and a.de::text = (storage.foldername(caminho))[2])))
$$;
revoke all on function privado.pode_mandar_arquivo(text) from public, anon;
grant execute on function privado.pode_mandar_arquivo(text) to authenticated;

create policy "prints: mandar para um amigo" on storage.objects for insert to authenticated
  with check (bucket_id = 'prints' and privado.pode_mandar_arquivo(name));
create policy "prints: os dois da conversa veem" on storage.objects for select to authenticated
  using (bucket_id = 'prints' and (select auth.uid())::text in ((storage.foldername(name))[1], (storage.foldername(name))[2]));
create policy "prints: quem mandou apaga" on storage.objects for delete to authenticated
  using (bucket_id = 'prints' and (storage.foldername(name))[1] = (select auth.uid())::text);

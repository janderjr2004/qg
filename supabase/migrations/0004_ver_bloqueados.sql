-- Quem bloqueou continua vendo o nome de quem bloqueou (para a lista de bloqueados e para desbloquear).
-- O bloqueado continua sem ver quem o bloqueou.
drop policy "perfis: quem está logado lê" on public.perfis;
create policy "perfis: quem está logado lê" on public.perfis for select to authenticated
  using (id = (select auth.uid())
    or not privado.bloqueado((select auth.uid()), id)
    or exists (select 1 from public.bloqueios b where b.quem = (select auth.uid()) and b.bloqueado = id));

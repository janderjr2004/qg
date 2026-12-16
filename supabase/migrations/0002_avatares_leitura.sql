-- Trocar a foto (upload com upsert) pede também leitura da própria pasta.
create policy "avatares: cada um vê a sua pasta" on storage.objects for select to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);

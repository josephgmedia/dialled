-- Each signed-in person owns exactly one library. No anonymous cloud access.
create table if not exists public.dialled_libraries (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.dialled_libraries enable row level security;
revoke all on public.dialled_libraries from anon;
grant select,insert,update,delete on public.dialled_libraries to authenticated;
create policy "Own library only" on public.dialled_libraries
  for all to authenticated using ((select auth.uid())=owner_id)
  with check ((select auth.uid())=owner_id);

create or replace function public.save_dialled_library(library_owner uuid, expected_revision bigint, library_data jsonb)
returns bigint language plpgsql security invoker set search_path=public as $$
declare result_revision bigint;
begin
  if auth.uid() is null or auth.uid() is distinct from library_owner then
    raise exception 'Account changed. Please sign in again.' using errcode='42501';
  end if;
  if jsonb_typeof(library_data->'coffees') is distinct from 'array'
    or jsonb_typeof(library_data->'bags') is distinct from 'array'
    or jsonb_typeof(library_data->'brews') is distinct from 'array'
    or octet_length(library_data::text)>8000000 then
    raise exception 'Invalid library' using errcode='22023';
  end if;
  if expected_revision=0 then
    insert into public.dialled_libraries(owner_id,data,revision)
    values(auth.uid(),library_data,1) on conflict(owner_id) do nothing
    returning revision into result_revision;
  else
    update public.dialled_libraries set data=library_data,
      revision=revision+1,updated_at=now()
    where owner_id=auth.uid() and revision=expected_revision
    returning revision into result_revision;
  end if;
  if result_revision is null then
    raise exception 'Library changed on another device' using errcode='40001';
  end if;
  return result_revision;
end; $$;
revoke all on function public.save_dialled_library(uuid,bigint,jsonb) from public,anon;
grant execute on function public.save_dialled_library(uuid,bigint,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('bag-photos','bag-photos',false,2097152,array['image/webp','image/png','image/jpeg'])
on conflict(id) do nothing;
create policy "Read own bag photos" on storage.objects for select to authenticated
  using(bucket_id='bag-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Upload own bag photos" on storage.objects for insert to authenticated
  with check(bucket_id='bag-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "Delete own bag photos" on storage.objects for delete to authenticated
  using(bucket_id='bag-photos' and (storage.foldername(name))[1]=(select auth.uid())::text);

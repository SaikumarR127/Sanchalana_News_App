-- KYC approval. Run in the SQL Editor after 0005 (safe to run again; don't run 0005 again after this).
--
-- A reader's KYC details now wait for an admin, who checks them and allows that reader to upload.
--   pending  → waiting for an admin (also everyone who filled in the form before this change)
--   approved → may send videos
--   rejected → may not; the app shows the form again so they can correct it

alter table public.viewer_kyc add column if not exists status text not null default 'pending'
  check (status in ('pending', 'approved', 'rejected'));

-- The Income Tax website needs the date of birth to check a PAN. Empty only for requests from before this change.
alter table public.viewer_kyc add column if not exists dob date;
grant insert (dob) on public.viewer_kyc to authenticated;
drop policy if exists "readers add their own kyc" on public.viewer_kyc;
create policy "readers add their own kyc" on public.viewer_kyc for insert to authenticated
  with check (user_id = (select auth.uid()) and dob between date '1900-01-01' and current_date
    and id_type = 'pan'); -- no new Aadhaar: from its last 4 digits an admin can't check anything

-- Readers see where their request stands. After a rejection they may remove it, to send corrected details.
drop policy if exists "readers clear their rejected kyc" on public.viewer_kyc;
create policy "readers clear their rejected kyc" on public.viewer_kyc for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'rejected');
grant select (status), delete on public.viewer_kyc to authenticated;

-- No upload until an admin has approved the reader.
create or replace function private.viewer_videos_need_kyc() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.viewer_kyc where user_id = new.user_id and status = 'approved') then
    raise exception 'viewer_video_kyc' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- For admins only: everyone who sent KYC details, waiting ones first. Includes the full PAN, which they have to check.
drop function if exists public.viewer_kyc_requests();
create function public.viewer_kyc_requests()
returns table (user_id uuid, email text, name text, phone text, dob date, id_type text, id_number text, status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select k.user_id, u.email::text, k.name, k.phone, k.dob, k.id_type, k.id_number, k.status, k.created_at
  from public.viewer_kyc k join auth.users u on u.id = k.user_id
  where (select private.is_admin())
  order by k.status = 'pending' desc, k.created_at desc
  limit 500
$$;

-- An admin allows a reader to upload, or not. The audit log gets no personal details: it outlives the account.
create or replace function public.review_viewer_kyc(p_user uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins verify KYC' using errcode = '42501'; end if;
  update public.viewer_kyc set status = case when p_approve then 'approved' else 'rejected' end where user_id = p_user;
  if not found then raise exception 'This request no longer exists'; end if;
  perform private.log_audit(case when p_approve then 'verified' else 'rejected' end, 'viewer KYC', p_user::text);
end $$;

revoke all on function public.viewer_kyc_requests(), public.review_viewer_kyc(uuid, boolean) from public, anon;
grant execute on function public.viewer_kyc_requests(), public.review_viewer_kyc(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

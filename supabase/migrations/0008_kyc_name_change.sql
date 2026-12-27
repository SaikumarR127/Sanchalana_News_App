-- Readers can correct their name until an admin verifies them. Run in the SQL Editor after 0007
-- (safe to run again; don't run 0006 again after this).

drop policy if exists "readers change their name while waiting" on public.viewer_kyc;
create policy "readers change their name while waiting" on public.viewer_kyc for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'pending');
grant select (name), update (name) on public.viewer_kyc to authenticated;

-- An admin approves the name and PAN they checked, not ones the reader changed after the admin's page loaded.
-- shortcut: without p_name and p_id_number it approves unchecked, for dashboards opened before this change; make them required later
drop function if exists public.review_viewer_kyc(uuid, boolean);
create or replace function public.review_viewer_kyc(p_user uuid, p_approve boolean, p_name text default null, p_id_number text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins verify KYC' using errcode = '42501'; end if;
  update public.viewer_kyc set status = case when p_approve then 'approved' else 'rejected' end
  where user_id = p_user
    and (not p_approve or (name = coalesce(p_name, name) and id_number = coalesce(p_id_number, id_number)));
  if not found then raise exception 'This request was changed or removed. Check the new details first'; end if;
  perform private.log_audit(case when p_approve then 'verified' else 'rejected' end, 'viewer KYC', p_user::text);
end $$;
revoke all on function public.review_viewer_kyc(uuid, boolean, text, text) from public, anon;
grant execute on function public.review_viewer_kyc(uuid, boolean, text, text) to authenticated;

notify pgrst, 'reload schema';

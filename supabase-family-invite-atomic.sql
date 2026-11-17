-- Aplicar após supabase-family.sql e supabase-monetizacao.sql, antes do deploy.
begin;
create or replace function public.bivvo_accept_family_invite(p_user uuid,p_code text,p_name text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_inv public.family_invites%rowtype;
  v_family public.families%rowtype;
begin
  if p_user is null then raise exception 'Usuário inválido'; end if;
  select * into v_inv from public.family_invites
    where code=p_code and accepted_at is null and expires_at>now() for update;
  if not found then raise exception 'Convite inválido ou expirado'; end if;
  select * into v_family from public.families where id=v_inv.family_id for update;
  if not found or v_family.name like 'Casal · %' then
    raise exception 'Este convite não é de família';
  end if;
  if not exists(select 1 from public.entitlements where user_id=v_family.owner_id
    and plan='family' and starts_at<=now() and expires_at>now()) then
    raise exception 'Plano pago inativo';
  end if;
  if exists(select 1 from public.family_members where user_id=p_user) then
    raise exception 'Você já participa de um espaço';
  end if;
  if (select count(*) from public.family_members where family_id=v_family.id)>=4 then
    raise exception 'Este espaço já tem quatro pessoas';
  end if;
  insert into public.family_members(family_id,user_id,role,display_name)
    values(v_family.id,p_user,case when v_inv.role='editor' then 'editor' else 'viewer' end,left(p_name,50));
  update public.family_invites set accepted_at=now(),accepted_by=p_user where id=v_inv.id;
end $$;
revoke all on function public.bivvo_accept_family_invite(uuid,text,text) from public,anon,authenticated;
grant execute on function public.bivvo_accept_family_invite(uuid,text,text) to service_role;
commit;

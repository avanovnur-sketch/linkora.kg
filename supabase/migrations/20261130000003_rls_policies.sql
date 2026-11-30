-- =============================================================================
-- ЭТАП 1. Row Level Security
--
-- Принцип: прямой доступ к таблицам профиля есть ТОЛЬКО у владельца
-- (и у администратора на чтение). Чужие профили читаются исключительно
-- через RPC get_public_profile(), которая сама проверяет видимость профиля
-- и каждого раздела. Поэтому приватные поля физически не уходят клиенту.
-- =============================================================================

alter table public.profiles            enable row level security;
alter table public.user_roles          enable row level security;
alter table public.developer_profiles  enable row level security;
alter table public.company_profiles    enable row level security;
alter table public.skills              enable row level security;
alter table public.developer_skills    enable row level security;
alter table public.education           enable row level security;
alter table public.work_experience     enable row level security;
alter table public.portfolio_projects  enable row level security;
alter table public.certificates        enable row level security;
alter table public.achievements        enable row level security;
alter table public.social_accounts     enable row level security;
alter table public.profile_visibility  enable row level security;
alter table public.user_preferences    enable row level security;

-- ---------------------------------------------------------------------------
-- profiles: создаётся триггером, удаляется каскадно вместе с auth.users
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- user_roles: только чтение своих ролей. Запись — только администратор
-- (через SQL / будущую админ-панель) и RPC choose_account_type.
-- ---------------------------------------------------------------------------
drop policy if exists user_roles_select_own on public.user_roles;
create policy user_roles_select_own on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists user_roles_admin_write on public.user_roles;
create policy user_roles_admin_write on public.user_roles
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- developer_profiles / company_profiles: строка создаётся в choose_account_type
-- ---------------------------------------------------------------------------
drop policy if exists developer_profiles_select_own on public.developer_profiles;
create policy developer_profiles_select_own on public.developer_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists developer_profiles_update_own on public.developer_profiles;
create policy developer_profiles_update_own on public.developer_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists company_profiles_select_own on public.company_profiles;
create policy company_profiles_select_own on public.company_profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists company_profiles_update_own on public.company_profiles;
create policy company_profiles_update_own on public.company_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- skills: справочник читают все; новые навыки — только через RPC
-- ---------------------------------------------------------------------------
drop policy if exists skills_select_all on public.skills;
create policy skills_select_all on public.skills
  for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Дочерние таблицы разработчика: полный CRUD только владельцу,
-- и только если тип аккаунта — developer.
-- ---------------------------------------------------------------------------
create or replace function public.is_developer(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id and p.account_type = 'developer'
  );
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'developer_skills','education','work_experience','portfolio_projects','certificates','achievements'
  ] loop
    execute format('drop policy if exists %1$s_select_own on public.%1$I', t);
    execute format(
      'create policy %1$s_select_own on public.%1$I for select to authenticated
         using (user_id = (select auth.uid()) or (select public.is_admin()))', t);

    execute format('drop policy if exists %1$s_insert_own on public.%1$I', t);
    execute format(
      'create policy %1$s_insert_own on public.%1$I for insert to authenticated
         with check (user_id = (select auth.uid()) and (select public.is_developer(auth.uid())))', t);

    execute format('drop policy if exists %1$s_update_own on public.%1$I', t);
    execute format(
      'create policy %1$s_update_own on public.%1$I for update to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);

    execute format('drop policy if exists %1$s_delete_own on public.%1$I', t);
    execute format(
      'create policy %1$s_delete_own on public.%1$I for delete to authenticated
         using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- social_accounts: владелец управляет своими подключениями
-- ---------------------------------------------------------------------------
drop policy if exists social_accounts_select_own on public.social_accounts;
create policy social_accounts_select_own on public.social_accounts
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists social_accounts_insert_own on public.social_accounts;
create policy social_accounts_insert_own on public.social_accounts
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists social_accounts_update_own on public.social_accounts;
create policy social_accounts_update_own on public.social_accounts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists social_accounts_delete_own on public.social_accounts;
create policy social_accounts_delete_own on public.social_accounts
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- profile_visibility / user_preferences: создаются триггером
-- ---------------------------------------------------------------------------
drop policy if exists profile_visibility_select_own on public.profile_visibility;
create policy profile_visibility_select_own on public.profile_visibility
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists profile_visibility_update_own on public.profile_visibility;
create policy profile_visibility_update_own on public.profile_visibility
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists user_preferences_select_own on public.user_preferences;
create policy user_preferences_select_own on public.user_preferences
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists user_preferences_update_own on public.user_preferences;
create policy user_preferences_update_own on public.user_preferences
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Анонимам — никаких прав на запись. Явно отзываем лишнее.
-- ---------------------------------------------------------------------------
revoke insert, update, delete on all tables in schema public from anon;
revoke insert, update, delete on public.skills from authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke insert, update, delete, truncate on public.user_roles from anon;
revoke truncate on all tables in schema public from anon, authenticated;

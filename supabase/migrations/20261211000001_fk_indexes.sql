-- Индексы для внешних ключей без покрытия (советник Supabase: unindexed_foreign_keys).
-- Только добавление индексов: данные и права не меняются.
-- Нужны, чтобы удаление профиля (on delete) не сканировало эти таблицы целиком.

create index if not exists chats_created_by_idx on public.chats (created_by);
create index if not exists content_reports_resolved_by_idx on public.content_reports (resolved_by);
create index if not exists user_roles_granted_by_idx on public.user_roles (granted_by);

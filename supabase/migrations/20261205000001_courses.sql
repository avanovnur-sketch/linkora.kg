-- =============================================================================
-- ЭТАП 9. Курсы: каталог, программа (модули и уроки), запись, прохождение,
-- тесты, домашние задания с проверкой, прогресс и сертификаты.
--
-- Принципы:
--  * Создавать курсы могут пользователи с завершённой анкетой.
--  * Черновик видит только автор. Опубликованный курс видят все, но содержимое
--    уроков открыто только автору, записанным студентам и в уроках «превью».
--  * Онлайн-оплаты нет. Бесплатный курс открывается сразу; на платный студент
--    подаёт заявку, а преподаватель подтверждает её после того, как стороны
--    договорились об оплате. Имитации оплаты нет.
--  * Правильные ответы тестов не уходят в браузер студента — проверка на сервере.
--  * Прогресс, заявки и сдачи заданий меняются только через RPC.
--  * Сертификат выдаётся автоматически, когда пройдены все уроки курса,
--    и его можно проверить по номеру по публичной ссылке.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- courses — курсы
-- ---------------------------------------------------------------------------
create table if not exists public.courses (
  id              uuid primary key default gen_random_uuid(),
  author_id       uuid not null references auth.users (id) on delete cascade,
  title           text not null check (char_length(title) between 3 and 120),
  summary         text not null check (char_length(summary) between 10 and 300),
  description     text not null check (char_length(description) between 30 and 20000),
  direction       text not null check (direction in (
    'frontend','backend','fullstack','mobile','uiux','qa','devops','data','gamedev','security','other'
  )),
  level           text not null default 'beginner' check (level in ('beginner','intermediate','advanced')),
  format          text not null default 'online' check (format in ('online','offline','hybrid')),
  city            text check (char_length(city) <= 80),
  schedule        text check (char_length(schedule) <= 500),
  language        text not null default 'ru' check (language in ('ru','ky','en','kk','uz')),
  cover_url       text check (char_length(cover_url) <= 1000),
  what_you_learn  text[] not null default '{}' check (cardinality(what_you_learn) <= 12),
  requirements    text check (char_length(requirements) <= 2000),
  duration_hours  integer check (duration_hours between 0 and 2000),
  price           integer not null default 0 check (price between 0 and 100000000),
  currency        text not null default 'KGS' check (currency in ('USD','EUR','KGS','KZT','RUB','UZS')),
  status          public.listing_status not null default 'draft' check (status <> 'sold'),
  published_at    timestamptz,
  search          tsvector,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists courses_author_idx on public.courses (author_id, updated_at desc);
create index if not exists courses_published_idx on public.courses (published_at desc) where status = 'published';
create index if not exists courses_search_idx on public.courses using gin (search);

-- ---------------------------------------------------------------------------
-- course_modules и course_lessons — программа курса
-- ---------------------------------------------------------------------------
create table if not exists public.course_modules (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,
  position    integer not null default 0 check (position between 0 and 10000),
  title       text not null check (char_length(title) between 1 and 120),
  created_at  timestamptz not null default now()
);
create index if not exists course_modules_course_idx on public.course_modules (course_id, position);

create table if not exists public.course_lessons (
  id                uuid primary key default gen_random_uuid(),
  course_id         uuid not null references public.courses (id) on delete cascade,
  module_id         uuid not null references public.course_modules (id) on delete cascade,
  position          integer not null default 0 check (position between 0 and 10000),
  title             text not null check (char_length(title) between 1 and 150),
  kind              text not null default 'text' check (kind in ('text','video','quiz','assignment')),
  content           text check (char_length(content) <= 50000),
  video_url         text check (char_length(video_url) <= 1000),
  duration_minutes  integer check (duration_minutes between 0 and 600),
  is_preview        boolean not null default false,
  quiz              jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists course_lessons_module_idx on public.course_lessons (module_id, position);
create index if not exists course_lessons_course_idx on public.course_lessons (course_id);

-- ---------------------------------------------------------------------------
-- course_enrollments — запись студентов (и сертификат по итогам)
-- ---------------------------------------------------------------------------
create table if not exists public.course_enrollments (
  id                  uuid primary key default gen_random_uuid(),
  course_id           uuid not null references public.courses (id) on delete cascade,
  student_id          uuid not null references auth.users (id) on delete cascade,
  status              text not null default 'pending' check (status in ('pending','active','rejected')),
  message             text check (char_length(message) <= 1000),
  teacher_note        text check (char_length(teacher_note) <= 1000),
  created_at          timestamptz not null default now(),
  decided_at          timestamptz,
  completed_at        timestamptz,
  certificate_number  text unique,
  last_lesson_id      uuid references public.course_lessons (id) on delete set null,
  unique (course_id, student_id)
);
create index if not exists course_enrollments_student_idx on public.course_enrollments (student_id, created_at desc);
create index if not exists course_enrollments_course_idx on public.course_enrollments (course_id, status);
create index if not exists course_enrollments_last_lesson_idx on public.course_enrollments (last_lesson_id);

-- ---------------------------------------------------------------------------
-- lesson_progress — пройденные уроки и результаты тестов
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_progress (
  student_id    uuid not null references auth.users (id) on delete cascade,
  lesson_id     uuid not null references public.course_lessons (id) on delete cascade,
  course_id     uuid not null references public.courses (id) on delete cascade,
  completed_at  timestamptz,
  quiz_score    integer check (quiz_score between 0 and 100),
  attempts      integer not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (student_id, lesson_id)
);
create index if not exists lesson_progress_course_idx on public.lesson_progress (course_id, student_id);
create index if not exists lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

-- ---------------------------------------------------------------------------
-- assignment_submissions — домашние задания на проверку
-- ---------------------------------------------------------------------------
create table if not exists public.assignment_submissions (
  id           uuid primary key default gen_random_uuid(),
  lesson_id    uuid not null references public.course_lessons (id) on delete cascade,
  course_id    uuid not null references public.courses (id) on delete cascade,
  student_id   uuid not null references auth.users (id) on delete cascade,
  body         text check (char_length(body) <= 5000),
  link         text check (char_length(link) <= 1000),
  status       text not null default 'submitted' check (status in ('submitted','accepted','needs_work')),
  feedback     text check (char_length(feedback) <= 3000),
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (lesson_id, student_id)
);
create index if not exists assignment_submissions_course_idx on public.assignment_submissions (course_id, status, updated_at);
create index if not exists assignment_submissions_student_idx on public.assignment_submissions (student_id);

drop trigger if exists trg_courses_updated_at on public.courses;
create trigger trg_courses_updated_at before update on public.courses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_course_lessons_updated_at on public.course_lessons;
create trigger trg_course_lessons_updated_at before update on public.course_lessons
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Вспомогательные проверки (используются в политиках RLS)
-- ---------------------------------------------------------------------------
create or replace function public.owns_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c where c.id = p_course_id and c.author_id = (select auth.uid())
  );
$$;

create or replace function public.course_has_students(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.course_enrollments e
    where e.course_id = p_course_id and (e.status = 'active' or e.completed_at is not null)
  );
$$;

-- ---------------------------------------------------------------------------
-- Триггер курсов: служебные поля, проверки, поисковый индекс
-- ---------------------------------------------------------------------------
create or replace function public.courses_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_item  text;
  v_list  text[] := '{}';
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.courses c
         where c.author_id = new.author_id and c.created_at > now() - interval '1 day') >= 10 then
      raise exception 'Слишком много курсов за сутки. Попробуйте завтра.' using errcode = 'P0001';
    end if;
  else
    if new.author_id is distinct from old.author_id then
      raise exception 'Нельзя передать курс другому автору' using errcode = '42501';
    end if;
    if old.status <> 'draft' and new.status = 'draft' then
      raise exception 'Опубликованный курс нельзя вернуть в черновики — его можно снять с публикации' using errcode = '22023';
    end if;
  end if;

  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    if tg_op = 'INSERT' or not exists (select 1 from public.course_lessons l where l.course_id = new.id) then
      raise exception 'Добавьте в программу хотя бы один урок, чтобы опубликовать курс' using errcode = '22023';
    end if;
  end if;

  -- Обложка — только загруженная через платформу в папку автора
  new.cover_url := nullif(btrim(new.cover_url), '');
  if new.cover_url is not null
     and new.cover_url !~ ('/storage/v1/object/public/portfolio/' || new.author_id::text || '/') then
    raise exception 'Обложка должна быть загружена через платформу' using errcode = '22023';
  end if;

  -- «Чему научитесь»: без пустых пунктов и повторов, до 200 символов
  foreach v_item in array coalesce(new.what_you_learn, '{}') loop
    v_item := btrim(regexp_replace(v_item, '\s+', ' ', 'g'));
    continue when v_item = '';
    if char_length(v_item) > 200 then
      raise exception 'Пункт «Чему научитесь» — не длиннее 200 символов' using errcode = '22023';
    end if;
    if not exists (select 1 from unnest(v_list) s where lower(s) = lower(v_item)) then
      v_list := v_list || v_item;
    end if;
  end loop;
  new.what_you_learn := v_list;

  new.title := btrim(new.title);
  new.summary := btrim(new.summary);
  new.city := nullif(btrim(new.city), '');
  new.schedule := nullif(btrim(new.schedule), '');
  new.requirements := nullif(btrim(new.requirements), '');

  if new.format in ('offline', 'hybrid') and new.city is null then
    raise exception 'Укажите город для очного курса' using errcode = '22023';
  end if;

  new.published_at := case when tg_op = 'INSERT' then null else old.published_at end;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := coalesce(new.published_at, now());
  end if;

  new.search :=
    setweight(to_tsvector('russian', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('russian', coalesce(new.summary, '') || ' ' || coalesce(array_to_string(new.what_you_learn, ' '), '')), 'B') ||
    setweight(to_tsvector('russian', coalesce(new.description, '')), 'C');

  return new;
end;
$$;

drop trigger if exists trg_courses_before_write on public.courses;
create trigger trg_courses_before_write
  before insert or update on public.courses
  for each row execute function public.courses_before_write();

-- Модули: не более 50 на курс, курс менять нельзя
create or replace function public.course_modules_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.course_modules m where m.course_id = new.course_id) >= 50 then
      raise exception 'В курсе не может быть больше 50 модулей' using errcode = 'P0001';
    end if;
  elsif new.course_id is distinct from old.course_id then
    raise exception 'Модуль нельзя перенести в другой курс' using errcode = '22023';
  end if;
  new.title := btrim(new.title);
  return new;
end;
$$;

drop trigger if exists trg_course_modules_before_write on public.course_modules;
create trigger trg_course_modules_before_write
  before insert or update on public.course_modules
  for each row execute function public.course_modules_before_write();

-- Уроки: модуль того же курса, проверка содержимого по типу урока,
-- проверка и нормализация теста
create or replace function public.course_lessons_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_q        jsonb;
  v_opt      jsonb;
  v_text     text;
  v_opts     jsonb;
  v_correct  integer[];
  v_quiz     jsonb := '[]'::jsonb;
  v_n        integer;
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.course_lessons l where l.course_id = new.course_id) >= 300 then
      raise exception 'В курсе не может быть больше 300 уроков' using errcode = 'P0001';
    end if;
  elsif new.course_id is distinct from old.course_id then
    raise exception 'Урок нельзя перенести в другой курс' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.course_modules m where m.id = new.module_id and m.course_id = new.course_id
  ) then
    raise exception 'Модуль не относится к этому курсу' using errcode = '22023';
  end if;

  new.title := btrim(new.title);
  new.content := nullif(btrim(new.content), '');
  new.video_url := nullif(btrim(new.video_url), '');

  if new.kind = 'text' and new.content is null then
    raise exception 'Добавьте текст урока' using errcode = '22023';
  end if;
  if new.kind = 'assignment' and new.content is null then
    raise exception 'Опишите задание' using errcode = '22023';
  end if;
  if new.kind = 'video' then
    if new.video_url is null or not public.is_valid_url(new.video_url) then
      raise exception 'Укажите корректную ссылку на видео' using errcode = '22023';
    end if;
  else
    new.video_url := null;
  end if;

  if new.kind <> 'quiz' then
    new.quiz := null;
    return new;
  end if;

  -- Тест: 1–30 вопросов, у каждого 2–8 вариантов и хотя бы один верный
  if new.quiz is null or jsonb_typeof(new.quiz) <> 'array'
     or jsonb_array_length(new.quiz) not between 1 and 30 then
    raise exception 'В тесте должно быть от 1 до 30 вопросов' using errcode = '22023';
  end if;

  for v_q in select value from jsonb_array_elements(new.quiz) loop
    if jsonb_typeof(v_q) <> 'object' then
      raise exception 'Неверный формат вопроса' using errcode = '22023';
    end if;
    v_text := btrim(coalesce(v_q ->> 'q', ''));
    if char_length(v_text) not between 1 and 500 then
      raise exception 'Текст вопроса — от 1 до 500 символов' using errcode = '22023';
    end if;

    if jsonb_typeof(v_q -> 'options') is distinct from 'array'
       or jsonb_array_length(v_q -> 'options') not between 2 and 8 then
      raise exception 'У вопроса «%» должно быть от 2 до 8 вариантов ответа', left(v_text, 60) using errcode = '22023';
    end if;
    v_opts := '[]'::jsonb;
    for v_opt in select value from jsonb_array_elements(v_q -> 'options') loop
      if jsonb_typeof(v_opt) <> 'string' or char_length(btrim(v_opt #>> '{}')) not between 1 and 300 then
        raise exception 'Вариант ответа — от 1 до 300 символов' using errcode = '22023';
      end if;
      v_opts := v_opts || to_jsonb(btrim(v_opt #>> '{}'));
    end loop;
    v_n := jsonb_array_length(v_opts);

    if jsonb_typeof(v_q -> 'correct') is distinct from 'array' then
      raise exception 'Отметьте верный ответ в вопросе «%»', left(v_text, 60) using errcode = '22023';
    end if;
    begin
      select coalesce(array_agg(distinct x.v::integer order by x.v::integer), '{}')
        into v_correct
      from jsonb_array_elements_text(v_q -> 'correct') as x(v);
    exception when others then
      raise exception 'Неверный формат правильных ответов' using errcode = '22023';
    end;
    if cardinality(v_correct) = 0 then
      raise exception 'Отметьте верный ответ в вопросе «%»', left(v_text, 60) using errcode = '22023';
    end if;
    if v_correct[1] < 0 or v_correct[cardinality(v_correct)] >= v_n then
      raise exception 'Верный ответ указывает на несуществующий вариант' using errcode = '22023';
    end if;

    v_quiz := v_quiz || jsonb_build_object('q', v_text, 'options', v_opts, 'correct', to_jsonb(v_correct));
  end loop;
  new.quiz := v_quiz;
  new.content := left(new.content, 50000);
  return new;
end;
$$;

drop trigger if exists trg_course_lessons_before_write on public.course_lessons;
create trigger trg_course_lessons_before_write
  before insert or update on public.course_lessons
  for each row execute function public.course_lessons_before_write();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.courses                 enable row level security;
alter table public.course_modules          enable row level security;
alter table public.course_lessons          enable row level security;
alter table public.course_enrollments      enable row level security;
alter table public.lesson_progress         enable row level security;
alter table public.assignment_submissions  enable row level security;

drop policy if exists courses_select on public.courses;
create policy courses_select on public.courses
  for select to anon, authenticated
  using (status = 'published' or author_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists courses_insert_own on public.courses;
create policy courses_insert_own on public.courses
  for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_onboarded(auth.uid())));

drop policy if exists courses_update_own on public.courses;
create policy courses_update_own on public.courses
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));

drop policy if exists courses_delete_own on public.courses;
create policy courses_delete_own on public.courses
  for delete to authenticated
  using (author_id = (select auth.uid()) and not public.course_has_students(id));

-- Программу напрямую читает и меняет только автор. Студенты и гости
-- получают её через RPC (без правильных ответов тестов).
drop policy if exists course_modules_owner on public.course_modules;
create policy course_modules_owner on public.course_modules
  for all to authenticated
  using (public.owns_course(course_id))
  with check (public.owns_course(course_id));

drop policy if exists course_lessons_owner on public.course_lessons;
create policy course_lessons_owner on public.course_lessons
  for all to authenticated
  using (public.owns_course(course_id))
  with check (public.owns_course(course_id));

drop policy if exists course_enrollments_select on public.course_enrollments;
create policy course_enrollments_select on public.course_enrollments
  for select to authenticated
  using (student_id = (select auth.uid()) or public.owns_course(course_id));

drop policy if exists lesson_progress_select_own on public.lesson_progress;
create policy lesson_progress_select_own on public.lesson_progress
  for select to authenticated
  using (student_id = (select auth.uid()));

drop policy if exists assignment_submissions_select on public.assignment_submissions;
create policy assignment_submissions_select on public.assignment_submissions
  for select to authenticated
  using (student_id = (select auth.uid()) or public.owns_course(course_id));

revoke insert, update, delete, truncate on
  public.courses, public.course_modules, public.course_lessons,
  public.course_enrollments, public.lesson_progress, public.assignment_submissions
  from anon;
revoke select on public.course_modules, public.course_lessons, public.course_enrollments,
  public.lesson_progress, public.assignment_submissions from anon;
revoke insert, update, delete, truncate on
  public.course_enrollments, public.lesson_progress, public.assignment_submissions
  from authenticated;
revoke truncate on public.courses, public.course_modules, public.course_lessons from authenticated;

-- ---------------------------------------------------------------------------
-- JSON-представления (внутренние)
-- ---------------------------------------------------------------------------
create or replace function public.course_progress(p_course_id uuid, p_student uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'done', d.done,
    'total', t.total,
    'percent', case when t.total = 0 then 0 else floor(100.0 * d.done / t.total)::integer end
  )
  from (select count(*) as total from public.course_lessons l where l.course_id = p_course_id) t,
       (select count(*) as done
          from public.lesson_progress p
          join public.course_lessons l on l.id = p.lesson_id
         where p.course_id = p_course_id and p.student_id = p_student and p.completed_at is not null) d;
$$;

create or replace function public.course_card(p_c public.courses, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_c.id,
    'title', p_c.title,
    'summary', p_c.summary,
    'direction', p_c.direction,
    'level', p_c.level,
    'format', p_c.format,
    'city', p_c.city,
    'language', p_c.language,
    'cover', p_c.cover_url,
    'price', p_c.price,
    'currency', p_c.currency,
    'duration_hours', p_c.duration_hours,
    'status', p_c.status,
    'published_at', p_c.published_at,
    'lessons_count', (select count(*) from public.course_lessons l where l.course_id = p_c.id),
    'students_count', (
      select count(*) from public.course_enrollments e where e.course_id = p_c.id and e.status = 'active'
    ),
    'author', public.user_card(p_c.author_id),
    'my_status', case when p_viewer is null then null else (
      select case when e.completed_at is not null then 'completed' else e.status end
      from public.course_enrollments e where e.course_id = p_c.id and e.student_id = p_viewer
    ) end
  );
$$;

-- Программа курса: модули → уроки (без содержимого), с отметками о прохождении
create or replace function public.course_outline(p_course_id uuid, p_student uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'title', m.title,
    'position', m.position,
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'title', l.title,
        'kind', l.kind,
        'is_preview', l.is_preview,
        'duration_minutes', l.duration_minutes,
        'completed', p_student is not null and exists (
          select 1 from public.lesson_progress p
          where p.lesson_id = l.id and p.student_id = p_student and p.completed_at is not null
        )
      ) order by l.position, l.created_at)
      from public.course_lessons l where l.module_id = m.id
    ), '[]'::jsonb)
  ) order by m.position, m.created_at), '[]'::jsonb)
  from public.course_modules m
  where m.course_id = p_course_id;
$$;

-- Выдаёт сертификат, когда студент прошёл все уроки курса
create or replace function public.check_course_completion(p_course_id uuid, p_student uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  e        public.course_enrollments%rowtype;
  v_total  integer;
  v_done   integer;
begin
  select * into e from public.course_enrollments
  where course_id = p_course_id and student_id = p_student
  for update;
  if not found then
    return null;
  end if;

  select count(*) into v_total from public.course_lessons l where l.course_id = p_course_id;
  select count(*) into v_done
  from public.lesson_progress p
  join public.course_lessons l on l.id = p.lesson_id
  where p.course_id = p_course_id and p.student_id = p_student and p.completed_at is not null;

  if e.status = 'active' and e.completed_at is null and v_total > 0 and v_done >= v_total then
    update public.course_enrollments
       set completed_at = now(),
           certificate_number = 'LK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
     where id = e.id
    returning * into e;
  end if;

  return jsonb_build_object(
    'course_completed', e.completed_at is not null,
    'certificate_number', e.certificate_number,
    'progress', public.course_progress(p_course_id, p_student)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: каталог курсов
-- ---------------------------------------------------------------------------
create or replace function public.search_courses(
  p_query            text default null,
  p_directions       text[] default null,
  p_levels           text[] default null,
  p_formats          text[] default null,
  p_free_only        boolean default false,
  p_author_username  text default null,
  p_sort             text default 'new',
  p_limit            integer default 24,
  p_offset           integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_q       text := nullif(btrim(left(coalesce(p_query, ''), 100)), '');
  v_like    text;
  v_tsq     tsquery;
  v_author  uuid;
  v_limit   integer := least(greatest(coalesce(p_limit, 24), 1), 50);
  v_offset  integer := greatest(coalesce(p_offset, 0), 0);
  v_items   jsonb;
  v_total   bigint;
begin
  if p_author_username is not null then
    select p.id into v_author from public.profiles p where p.username = lower(p_author_username);
    if v_author is null then
      return jsonb_build_object('total', 0, 'items', '[]'::jsonb);
    end if;
  end if;

  if v_q is not null then
    v_like := '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    v_tsq := websearch_to_tsquery('russian', v_q);
  end if;

  select coalesce(jsonb_agg(public.course_card(t.c, v_uid) order by t.rn), '[]'::jsonb), coalesce(max(t.total), 0)
    into v_items, v_total
  from (
    select
      c,
      row_number() over (
        order by
          case when p_sort = 'price_asc' then c.price end asc nulls last,
          case when p_sort = 'popular' then st.students end desc nulls last,
          c.published_at desc nulls last,
          c.created_at desc
      ) as rn,
      count(*) over () as total
    from public.courses c
    cross join lateral (
      select count(*) as students from public.course_enrollments e where e.course_id = c.id and e.status = 'active'
    ) st
    where c.status = 'published'
      and (v_author is null or c.author_id = v_author)
      and (v_q is null or c.search @@ v_tsq or c.title ilike v_like)
      and (coalesce(cardinality(p_directions), 0) = 0 or c.direction = any (p_directions))
      and (coalesce(cardinality(p_levels), 0) = 0 or c.level = any (p_levels))
      and (coalesce(cardinality(p_formats), 0) = 0 or c.format = any (p_formats))
      and (not coalesce(p_free_only, false) or c.price = 0)
    order by
      case when p_sort = 'price_asc' then c.price end asc nulls last,
      case when p_sort = 'popular' then st.students end desc nulls last,
      c.published_at desc nulls last,
      c.created_at desc
    limit v_limit offset v_offset
  ) t;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: страница курса
-- ---------------------------------------------------------------------------
create or replace function public.get_course(p_course_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  c          public.courses%rowtype;
  e          public.course_enrollments%rowtype;
  v_owner    boolean;
  v_student  boolean;
begin
  select * into c from public.courses where id = p_course_id;
  if not found then
    return null;
  end if;

  v_owner := v_uid is not null and v_uid = c.author_id;
  if v_uid is not null then
    select * into e from public.course_enrollments en where en.course_id = c.id and en.student_id = v_uid;
  end if;
  v_student := coalesce(e.status = 'active', false);

  if c.status <> 'published' and not v_owner and not public.is_admin() then
    -- снятый с публикации курс остаётся доступен уже записанным студентам
    if c.status = 'draft' or not v_student then
      return null;
    end if;
  end if;

  return public.course_card(c, v_uid) || jsonb_build_object(
    'description', c.description,
    'what_you_learn', to_jsonb(c.what_you_learn),
    'requirements', c.requirements,
    'schedule', c.schedule,
    'is_owner', v_owner,
    'enrollment', case when e.id is null then null else jsonb_build_object(
      'id', e.id,
      'status', e.status,
      'message', e.message,
      'teacher_note', e.teacher_note,
      'created_at', e.created_at,
      'completed_at', e.completed_at,
      'certificate_number', e.certificate_number,
      'last_lesson_id', e.last_lesson_id,
      'progress', public.course_progress(c.id, v_uid)
    ) end,
    'can_enroll', v_uid is not null and not v_owner and c.status = 'published'
      and public.is_onboarded(v_uid) and (e.id is null or e.status = 'rejected'),
    'pending_count', case when v_owner then (
      select count(*) from public.course_enrollments en where en.course_id = c.id and en.status = 'pending'
    ) end,
    'modules', public.course_outline(c.id, case when v_student then v_uid end)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: запись на курс
-- ---------------------------------------------------------------------------
create or replace function public.enroll_course(p_course_id uuid, p_message text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  c         public.courses%rowtype;
  e         public.course_enrollments%rowtype;
  v_msg     text := nullif(btrim(coalesce(p_message, '')), '');
  v_status  text;
begin
  if v_uid is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  if not public.is_onboarded(v_uid) then
    raise exception 'Сначала заполните анкету профиля' using errcode = '42501';
  end if;

  select * into c from public.courses where id = p_course_id;
  if not found or c.status <> 'published' then
    raise exception 'Курс недоступен для записи' using errcode = 'P0002';
  end if;
  if c.author_id = v_uid then
    raise exception 'Нельзя записаться на свой курс' using errcode = '22023';
  end if;
  if char_length(v_msg) > 1000 then
    raise exception 'Сообщение — не длиннее 1000 символов' using errcode = '22023';
  end if;

  select * into e from public.course_enrollments en
  where en.course_id = c.id and en.student_id = v_uid
  for update;
  if e.id is not null and e.status <> 'rejected' then
    raise exception 'Вы уже записаны на этот курс' using errcode = '23505';
  end if;

  if (select count(*) from public.course_enrollments en
       where en.student_id = v_uid and en.created_at > now() - interval '1 day') >= 30 then
    raise exception 'Слишком много заявок за сутки. Попробуйте завтра.' using errcode = 'P0001';
  end if;

  v_status := case when c.price = 0 then 'active' else 'pending' end;

  if e.id is null then
    insert into public.course_enrollments (course_id, student_id, status, message, decided_at)
    values (c.id, v_uid, v_status, v_msg, case when v_status = 'active' then now() end);
  else
    update public.course_enrollments
       set status = v_status,
           message = v_msg,
           teacher_note = null,
           created_at = now(),
           decided_at = case when v_status = 'active' then now() end
     where id = e.id;
  end if;

  return v_status;
end;
$$;

create or replace function public.cancel_enrollment(p_course_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.course_enrollments
  where course_id = p_course_id and student_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'Заявку уже рассмотрели или её нет' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.decide_enrollment(p_enrollment_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e       public.course_enrollments%rowtype;
  v_note  text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into e from public.course_enrollments where id = p_enrollment_id for update;
  if not found or not public.owns_course(e.course_id) then
    raise exception 'Заявка не найдена' using errcode = 'P0002';
  end if;
  if e.status <> 'pending' then
    raise exception 'Заявка уже рассмотрена' using errcode = '22023';
  end if;
  if char_length(v_note) > 1000 then
    raise exception 'Комментарий — не длиннее 1000 символов' using errcode = '22023';
  end if;

  update public.course_enrollments
     set status = case when coalesce(p_approve, false) then 'active' else 'rejected' end,
         teacher_note = v_note,
         decided_at = now()
   where id = e.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: урок (для автора, записанного студента или урока-превью)
-- ---------------------------------------------------------------------------
create or replace function public.get_lesson(p_lesson_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  l          public.course_lessons%rowtype;
  c          public.courses%rowtype;
  e          public.course_enrollments%rowtype;
  v_owner    boolean;
  v_student  boolean;
  v_access   boolean;
  v_prev     uuid;
  v_next     uuid;
  v_base     jsonb;
  v_quiz     jsonb;
begin
  select * into l from public.course_lessons where id = p_lesson_id;
  if not found then
    return null;
  end if;
  select * into c from public.courses where id = l.course_id;

  v_owner := v_uid is not null and v_uid = c.author_id;
  if v_uid is not null then
    select * into e from public.course_enrollments en where en.course_id = c.id and en.student_id = v_uid;
  end if;
  v_student := coalesce(e.status = 'active', false);

  if not (v_owner or v_student or c.status = 'published') then
    return null;
  end if;
  v_access := v_owner or v_student or (l.is_preview and c.status = 'published');

  with ord as (
    select ll.id, row_number() over (order by m.position, m.created_at, ll.position, ll.created_at) as rn
    from public.course_lessons ll
    join public.course_modules m on m.id = ll.module_id
    where ll.course_id = c.id
  ), cur as (
    select o.rn from ord o where o.id = l.id
  )
  select (select o.id from ord o, cur where o.rn = cur.rn - 1),
         (select o.id from ord o, cur where o.rn = cur.rn + 1)
    into v_prev, v_next;

  v_base := jsonb_build_object(
    'id', l.id,
    'title', l.title,
    'kind', l.kind,
    'module_id', l.module_id,
    'is_preview', l.is_preview,
    'duration_minutes', l.duration_minutes,
    'prev_id', v_prev,
    'next_id', v_next,
    'locked', not v_access,
    'course', jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'status', c.status,
      'price', c.price,
      'currency', c.currency,
      'is_owner', v_owner
    ),
    'enrollment', case when e.id is null then null else jsonb_build_object(
      'status', e.status,
      'completed_at', e.completed_at,
      'certificate_number', e.certificate_number
    ) end,
    'progress', case when v_student then public.course_progress(c.id, v_uid) end,
    'outline', public.course_outline(c.id, case when v_student then v_uid end)
  );

  if not v_access then
    return v_base;
  end if;

  if v_student and e.last_lesson_id is distinct from l.id then
    update public.course_enrollments set last_lesson_id = l.id where id = e.id;
  end if;

  if l.kind = 'quiz' then
    select jsonb_agg(jsonb_build_object(
      'q', q.value ->> 'q',
      'options', q.value -> 'options',
      'multiple', jsonb_array_length(q.value -> 'correct') > 1
    ) order by q.ord)
    into v_quiz
    from jsonb_array_elements(l.quiz) with ordinality as q(value, ord);
  end if;

  return v_base || jsonb_build_object(
    'content', l.content,
    'video_url', l.video_url,
    'quiz', v_quiz,
    'my_progress', case when v_student then (
      select jsonb_build_object('completed_at', p.completed_at, 'quiz_score', p.quiz_score, 'attempts', p.attempts)
      from public.lesson_progress p where p.student_id = v_uid and p.lesson_id = l.id
    ) end,
    'submission', case when v_student then (
      select jsonb_build_object(
        'id', s.id, 'status', s.status, 'body', s.body, 'link', s.link,
        'feedback', s.feedback, 'reviewed_at', s.reviewed_at, 'updated_at', s.updated_at
      )
      from public.assignment_submissions s where s.student_id = v_uid and s.lesson_id = l.id
    ) end
  );
end;
$$;

-- Проверка: урок существует и пользователь — активный студент курса
create or replace function public.active_lesson_for_student(p_lesson_id uuid)
returns public.course_lessons
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  l  public.course_lessons%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Войдите в аккаунт' using errcode = '42501';
  end if;
  select * into l from public.course_lessons where id = p_lesson_id;
  if not found then
    raise exception 'Урок не найден' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.course_enrollments e
    where e.course_id = l.course_id and e.student_id = auth.uid() and e.status = 'active'
  ) then
    raise exception 'Запишитесь на курс, чтобы проходить уроки' using errcode = '42501';
  end if;
  return l;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: прохождение уроков
-- ---------------------------------------------------------------------------
create or replace function public.complete_lesson(p_lesson_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  l      public.course_lessons%rowtype;
begin
  l := public.active_lesson_for_student(p_lesson_id);
  if l.kind not in ('text', 'video') then
    raise exception 'Этот урок засчитывается после теста или проверки задания' using errcode = '22023';
  end if;

  insert into public.lesson_progress (student_id, lesson_id, course_id, completed_at)
  values (v_uid, l.id, l.course_id, now())
  on conflict (student_id, lesson_id) do update
    set completed_at = coalesce(public.lesson_progress.completed_at, now()),
        updated_at = now();

  return public.check_course_completion(l.course_id, v_uid);
end;
$$;

-- answers: массив ответов по порядку вопросов, каждый — массив индексов вариантов
create or replace function public.submit_quiz(p_lesson_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  l           public.course_lessons%rowtype;
  v_attempts  integer;
  v_total     integer;
  v_right     integer := 0;
  v_results   jsonb := '[]'::jsonb;
  v_ans       jsonb;
  v_given     integer[];
  v_correct   integer[];
  v_score     integer;
  v_passed    boolean;
  i           integer;
begin
  l := public.active_lesson_for_student(p_lesson_id);
  if l.kind <> 'quiz' or l.quiz is null then
    raise exception 'В этом уроке нет теста' using errcode = '22023';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'array' then
    raise exception 'Неверный формат ответов' using errcode = '22023';
  end if;

  select p.attempts into v_attempts from public.lesson_progress p
  where p.student_id = v_uid and p.lesson_id = l.id;
  if coalesce(v_attempts, 0) >= 100 then
    raise exception 'Исчерпано число попыток для этого теста' using errcode = 'P0001';
  end if;

  v_total := jsonb_array_length(l.quiz);
  for i in 0 .. v_total - 1 loop
    v_ans := p_answers -> i;
    if jsonb_typeof(v_ans) is distinct from 'array' then
      v_ans := '[]'::jsonb;
    end if;
    select coalesce(array_agg(distinct x.v::integer order by x.v::integer), '{}')
      into v_given
    from jsonb_array_elements_text(v_ans) as x(v)
    where x.v ~ '^\d{1,2}$';

    select coalesce(array_agg(x.v::integer order by x.v::integer), '{}')
      into v_correct
    from jsonb_array_elements_text(l.quiz -> i -> 'correct') as x(v);

    if v_given = v_correct then
      v_right := v_right + 1;
      v_results := v_results || 'true'::jsonb;
    else
      v_results := v_results || 'false'::jsonb;
    end if;
  end loop;

  v_score := floor(100.0 * v_right / v_total)::integer;
  v_passed := v_score >= 70;

  insert into public.lesson_progress (student_id, lesson_id, course_id, completed_at, quiz_score, attempts)
  values (v_uid, l.id, l.course_id, case when v_passed then now() end, v_score, 1)
  on conflict (student_id, lesson_id) do update
    set attempts = public.lesson_progress.attempts + 1,
        quiz_score = greatest(public.lesson_progress.quiz_score, excluded.quiz_score),
        completed_at = coalesce(public.lesson_progress.completed_at, excluded.completed_at),
        updated_at = now();

  return jsonb_build_object(
    'score', v_score,
    'passed', v_passed,
    'correct', v_right,
    'total', v_total,
    'results', v_results
  ) || coalesce(public.check_course_completion(l.course_id, v_uid), '{}'::jsonb);
end;
$$;

create or replace function public.submit_assignment(p_lesson_id uuid, p_body text default null, p_link text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  l         public.course_lessons%rowtype;
  v_body    text := nullif(btrim(coalesce(p_body, '')), '');
  v_link    text := nullif(btrim(coalesce(p_link, '')), '');
  v_status  text;
begin
  l := public.active_lesson_for_student(p_lesson_id);
  if l.kind <> 'assignment' then
    raise exception 'В этом уроке нет задания' using errcode = '22023';
  end if;
  if v_body is null and v_link is null then
    raise exception 'Добавьте ответ или ссылку на работу' using errcode = '22023';
  end if;
  if char_length(v_body) > 5000 then
    raise exception 'Ответ — не длиннее 5000 символов' using errcode = '22023';
  end if;
  if v_link is not null and (char_length(v_link) > 1000 or not public.is_valid_url(v_link)) then
    raise exception 'Укажите корректную ссылку (https://…)' using errcode = '22023';
  end if;

  select s.status into v_status from public.assignment_submissions s
  where s.lesson_id = l.id and s.student_id = v_uid
  for update;
  if v_status = 'accepted' then
    raise exception 'Задание уже принято преподавателем' using errcode = '22023';
  end if;

  insert into public.assignment_submissions (lesson_id, course_id, student_id, body, link)
  values (l.id, l.course_id, v_uid, v_body, v_link)
  on conflict (lesson_id, student_id) do update
    set body = excluded.body,
        link = excluded.link,
        status = 'submitted',
        reviewed_at = null,
        updated_at = now();
end;
$$;

create or replace function public.review_submission(p_submission_id uuid, p_accept boolean, p_feedback text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s     public.assignment_submissions%rowtype;
  v_fb  text := nullif(btrim(coalesce(p_feedback, '')), '');
begin
  select * into s from public.assignment_submissions where id = p_submission_id for update;
  if not found or not public.owns_course(s.course_id) then
    raise exception 'Работа не найдена' using errcode = 'P0002';
  end if;
  if s.status <> 'submitted' then
    raise exception 'Эта работа уже проверена' using errcode = '22023';
  end if;
  if not coalesce(p_accept, false) and v_fb is null then
    raise exception 'Напишите, что нужно доработать' using errcode = '22023';
  end if;
  if char_length(v_fb) > 3000 then
    raise exception 'Комментарий — не длиннее 3000 символов' using errcode = '22023';
  end if;

  update public.assignment_submissions
     set status = case when p_accept then 'accepted' else 'needs_work' end,
         feedback = v_fb,
         reviewed_at = now(),
         updated_at = now()
   where id = s.id;

  if p_accept then
    insert into public.lesson_progress (student_id, lesson_id, course_id, completed_at)
    values (s.student_id, s.lesson_id, s.course_id, now())
    on conflict (student_id, lesson_id) do update
      set completed_at = coalesce(public.lesson_progress.completed_at, now()),
          updated_at = now();
    perform public.check_course_completion(s.course_id, s.student_id);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: кабинет студента
-- ---------------------------------------------------------------------------
create or replace function public.get_my_learning()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.j order by x.ord desc), '[]'::jsonb)
  from (
    select
      jsonb_build_object(
        'enrollment_id', e.id,
        'status', e.status,
        'teacher_note', e.teacher_note,
        'created_at', e.created_at,
        'decided_at', e.decided_at,
        'completed_at', e.completed_at,
        'certificate_number', e.certificate_number,
        'last_lesson_id', e.last_lesson_id,
        'next_lesson_id', (
          select ll.id
          from public.course_lessons ll
          join public.course_modules m on m.id = ll.module_id
          where ll.course_id = c.id
            and not exists (
              select 1 from public.lesson_progress p
              where p.lesson_id = ll.id and p.student_id = e.student_id and p.completed_at is not null
            )
          order by m.position, m.created_at, ll.position, ll.created_at
          limit 1
        ),
        'progress', public.course_progress(c.id, e.student_id),
        'course', public.course_card(c, e.student_id)
      ) as j,
      coalesce(e.completed_at, e.decided_at, e.created_at) as ord
    from public.course_enrollments e
    join public.courses c on c.id = e.course_id
    where e.student_id = (select auth.uid())
      and c.status <> 'draft'
  ) x;
$$;

-- ---------------------------------------------------------------------------
-- RPC: кабинет преподавателя
-- ---------------------------------------------------------------------------
create or replace function public.get_teaching_courses()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    public.course_card(c, null) || jsonb_build_object(
      'updated_at', c.updated_at,
      'modules_count', (select count(*) from public.course_modules m where m.course_id = c.id),
      'pending_count', (
        select count(*) from public.course_enrollments e where e.course_id = c.id and e.status = 'pending'
      ),
      'completed_count', (
        select count(*) from public.course_enrollments e where e.course_id = c.id and e.completed_at is not null
      ),
      'submissions_count', (
        select count(*) from public.assignment_submissions s where s.course_id = c.id and s.status = 'submitted'
      )
    ) order by c.updated_at desc
  ), '[]'::jsonb)
  from public.courses c
  where c.author_id = (select auth.uid());
$$;

create or replace function public.get_course_students(p_course_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c  public.courses%rowtype;
begin
  select * into c from public.courses where id = p_course_id;
  if not found or c.author_id is distinct from auth.uid() then
    return null;
  end if;

  return jsonb_build_object(
    'course', jsonb_build_object('id', c.id, 'title', c.title, 'status', c.status, 'price', c.price, 'currency', c.currency),
    'enrollments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id,
        'status', e.status,
        'message', e.message,
        'teacher_note', e.teacher_note,
        'created_at', e.created_at,
        'decided_at', e.decided_at,
        'completed_at', e.completed_at,
        'certificate_number', e.certificate_number,
        'progress', public.course_progress(c.id, e.student_id),
        'student', public.user_card(e.student_id)
      ) order by (e.status = 'pending') desc, e.created_at desc)
      from public.course_enrollments e where e.course_id = c.id
    ), '[]'::jsonb),
    'submissions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'status', s.status,
        'body', s.body,
        'link', s.link,
        'feedback', s.feedback,
        'created_at', s.created_at,
        'updated_at', s.updated_at,
        'reviewed_at', s.reviewed_at,
        'lesson', jsonb_build_object('id', l.id, 'title', l.title),
        'student', public.user_card(s.student_id)
      ) order by (s.status = 'submitted') desc, s.updated_at desc)
      from public.assignment_submissions s
      join public.course_lessons l on l.id = s.lesson_id
      where s.course_id = c.id
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: проверка сертификата по номеру (публично)
-- ---------------------------------------------------------------------------
create or replace function public.get_certificate(p_number text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'number', e.certificate_number,
    'issued_at', e.completed_at,
    'student', public.user_card(e.student_id) - 'headline',
    'course', jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'direction', c.direction,
      'level', c.level,
      'duration_hours', c.duration_hours,
      'lessons_count', (select count(*) from public.course_lessons l where l.course_id = c.id)
    ),
    'author', public.user_card(c.author_id)
  )
  from public.course_enrollments e
  join public.courses c on c.id = e.course_id
  where e.certificate_number = upper(btrim(left(coalesce(p_number, ''), 40)))
    and e.completed_at is not null;
$$;

-- ---------------------------------------------------------------------------
-- Права на выполнение функций
-- ---------------------------------------------------------------------------
revoke execute on function public.owns_course(uuid) from public, anon, authenticated;
revoke execute on function public.course_has_students(uuid) from public, anon, authenticated;
revoke execute on function public.courses_before_write() from public, anon, authenticated;
revoke execute on function public.course_modules_before_write() from public, anon, authenticated;
revoke execute on function public.course_lessons_before_write() from public, anon, authenticated;
revoke execute on function public.course_progress(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.course_card(public.courses, uuid) from public, anon, authenticated;
revoke execute on function public.course_outline(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.check_course_completion(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.active_lesson_for_student(uuid) from public, anon, authenticated;
revoke execute on function public.search_courses(text, text[], text[], text[], boolean, text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.get_course(uuid) from public, anon, authenticated;
revoke execute on function public.enroll_course(uuid, text) from public, anon, authenticated;
revoke execute on function public.cancel_enrollment(uuid) from public, anon, authenticated;
revoke execute on function public.decide_enrollment(uuid, boolean, text) from public, anon, authenticated;
revoke execute on function public.get_lesson(uuid) from public, anon, authenticated;
revoke execute on function public.complete_lesson(uuid) from public, anon, authenticated;
revoke execute on function public.submit_quiz(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.submit_assignment(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.review_submission(uuid, boolean, text) from public, anon, authenticated;
revoke execute on function public.get_my_learning() from public, anon, authenticated;
revoke execute on function public.get_teaching_courses() from public, anon, authenticated;
revoke execute on function public.get_course_students(uuid) from public, anon, authenticated;
revoke execute on function public.get_certificate(text) from public, anon, authenticated;

-- Используются в политиках RLS
grant execute on function public.owns_course(uuid) to authenticated;
grant execute on function public.course_has_students(uuid) to authenticated;

grant execute on function public.search_courses(text, text[], text[], text[], boolean, text, text, integer, integer) to anon, authenticated;
grant execute on function public.get_course(uuid) to anon, authenticated;
grant execute on function public.get_lesson(uuid) to anon, authenticated;
grant execute on function public.get_certificate(text) to anon, authenticated;
grant execute on function public.enroll_course(uuid, text) to authenticated;
grant execute on function public.cancel_enrollment(uuid) to authenticated;
grant execute on function public.decide_enrollment(uuid, boolean, text) to authenticated;
grant execute on function public.complete_lesson(uuid) to authenticated;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;
grant execute on function public.submit_assignment(uuid, text, text) to authenticated;
grant execute on function public.review_submission(uuid, boolean, text) to authenticated;
grant execute on function public.get_my_learning() to authenticated;
grant execute on function public.get_teaching_courses() to authenticated;
grant execute on function public.get_course_students(uuid) to authenticated;

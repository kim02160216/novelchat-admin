-- =====================================================
-- 노벨챗 관리 페이지 Supabase 스키마
-- =====================================================

-- 확장 활성화
create extension if not exists "uuid-ossp";

-- =====================================================
-- 1. 팀 테이블
-- =====================================================
create table if not exists teams (
  id smallint primary key,
  name text not null,
  gender_target text not null check (gender_target in ('male', 'female'))
);

insert into teams (id, name, gender_target) values
  (1, '1팀', 'male'),
  (2, '2팀', 'male'),
  (3, '3팀', 'male'),
  (4, '4팀', 'female')
on conflict (id) do nothing;

-- =====================================================
-- 2. PD(담당자) 테이블
-- =====================================================
create table if not exists pds (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  team_id smallint not null references teams(id),
  is_lead boolean default false,
  auth_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  unique(name, team_id)
);

-- 초기 PD 데이터
insert into pds (name, team_id, is_lead) values
  ('성현승', 1, true), ('서보성', 1, false), ('서현아', 1, false), ('이형원', 1, false),
  ('민경범', 2, true), ('임설', 2, false), ('전현태', 2, false), ('손현민', 2, false),
  ('강은결', 3, true), ('이재용', 3, false), ('김수연', 3, false), ('최현주', 3, false),
  ('박준범', 4, false), ('최현재', 4, false), ('문제웅', 4, false), ('전재훈', 4, false)
on conflict (name, team_id) do nothing;

-- =====================================================
-- 3. IP 프로젝트 테이블
-- =====================================================
create table if not exists projects (
  id uuid primary key default uuid_generate_v4(),
  ip_name text not null,
  original_author text not null,
  pd_id uuid not null references pds(id),
  team_id smallint not null references teams(id),
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_projects_pd on projects(pd_id);
create index if not exists idx_projects_team on projects(team_id);
create index if not exists idx_projects_created on projects(created_at desc);

-- =====================================================
-- 4. 진행 단계 정의 (마스터)
-- =====================================================
create table if not exists step_definitions (
  key text primary key,
  name text not null,
  display_order smallint not null,
  allow_upload boolean default false
);

insert into step_definitions (key, name, display_order, allow_upload) values
  ('author_consent', '원작자 동의', 1, false),
  ('char_sheet', '캐릭터 시트 제작', 2, true),
  ('mkt_feedback_1', '마케팅 1차 피드백', 3, false),
  ('asset_creation', '에셋 제작', 4, true),
  ('mkt_feedback_2', '마케팅 2차 피드백', 5, false),
  ('intro_creation', '인트로 제작', 6, true),
  ('mkt_feedback_3', '마케팅 3차 피드백', 7, false),
  ('final_done', '최종 완료', 8, false)
on conflict (key) do nothing;

-- =====================================================
-- 5. 프로젝트별 단계 진행 상태
-- =====================================================
create table if not exists project_steps (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  step_key text not null references step_definitions(key),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  updated_by uuid references pds(id),
  updated_at timestamptz default now(),
  unique(project_id, step_key)
);

create index if not exists idx_steps_project on project_steps(project_id);

-- 프로젝트 생성 시 단계 자동 생성 트리거
create or replace function init_project_steps()
returns trigger as $$
begin
  insert into project_steps (project_id, step_key, status)
  select new.id, key, 'todo' from step_definitions;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_init_steps on projects;
create trigger trg_init_steps
  after insert on projects
  for each row execute function init_project_steps();

-- updated_at 자동 갱신
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_projects_updated on projects;
create trigger trg_projects_updated
  before update on projects
  for each row execute function update_updated_at();

drop trigger if exists trg_steps_updated on project_steps;
create trigger trg_steps_updated
  before update on project_steps
  for each row execute function update_updated_at();

-- =====================================================
-- 6. 파일 업로드 메타데이터
-- =====================================================
create table if not exists step_uploads (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  step_key text not null references step_definitions(key),
  file_name text not null,
  storage_path text not null,
  file_size bigint,
  mime_type text,
  uploaded_by uuid references pds(id),
  uploaded_at timestamptz default now()
);

create index if not exists idx_uploads_project_step on step_uploads(project_id, step_key);

-- =====================================================
-- 7. 진행률 뷰
-- =====================================================
create or replace view project_progress as
select
  p.id as project_id,
  p.ip_name,
  p.original_author,
  p.team_id,
  p.pd_id,
  pd.name as pd_name,
  t.name as team_name,
  t.gender_target,
  count(ps.id) as total_steps,
  count(ps.id) filter (where ps.status = 'done') as done_steps,
  count(ps.id) filter (where ps.status = 'in_progress') as in_progress_steps,
  round((count(ps.id) filter (where ps.status = 'done')::numeric / nullif(count(ps.id), 0)) * 100) as progress_pct,
  p.created_at,
  p.updated_at
from projects p
left join project_steps ps on ps.project_id = p.id
left join pds pd on pd.id = p.pd_id
left join teams t on t.id = p.team_id
group by p.id, pd.name, t.name, t.gender_target;

-- =====================================================
-- 8. Row Level Security (RLS)
-- =====================================================
alter table teams enable row level security;
alter table pds enable row level security;
alter table projects enable row level security;
alter table project_steps enable row level security;
alter table step_uploads enable row level security;
alter table step_definitions enable row level security;

-- 모든 인증 사용자는 조회 가능
create policy "authenticated read teams" on teams for select to authenticated using (true);
create policy "authenticated read pds" on pds for select to authenticated using (true);
create policy "authenticated read step_defs" on step_definitions for select to authenticated using (true);
create policy "authenticated read projects" on projects for select to authenticated using (true);
create policy "authenticated read steps" on project_steps for select to authenticated using (true);
create policy "authenticated read uploads" on step_uploads for select to authenticated using (true);

-- PD는 자신의 프로젝트만 생성/수정 가능 (담당 PD 본인 또는 같은 팀 팀장)
create policy "pd insert own project" on projects for insert to authenticated
  with check (
    exists (select 1 from pds where id = pd_id and auth_user_id = auth.uid())
  );

create policy "pd update own project" on projects for update to authenticated
  using (
    exists (
      select 1 from pds
      where auth_user_id = auth.uid()
        and (id = projects.pd_id or (is_lead = true and team_id = projects.team_id))
    )
  );

create policy "pd delete own project" on projects for delete to authenticated
  using (
    exists (
      select 1 from pds
      where auth_user_id = auth.uid()
        and (id = projects.pd_id or (is_lead = true and team_id = projects.team_id))
    )
  );

-- 단계 상태 변경 권한
create policy "pd update steps" on project_steps for update to authenticated
  using (
    exists (
      select 1 from projects p
      join pds pd on pd.auth_user_id = auth.uid()
      where p.id = project_steps.project_id
        and (pd.id = p.pd_id or (pd.is_lead = true and pd.team_id = p.team_id))
    )
  );

-- 업로드 권한
create policy "pd insert uploads" on step_uploads for insert to authenticated
  with check (
    exists (
      select 1 from projects p
      join pds pd on pd.auth_user_id = auth.uid()
      where p.id = step_uploads.project_id
        and (pd.id = p.pd_id or (pd.is_lead = true and pd.team_id = p.team_id))
    )
  );

create policy "pd delete uploads" on step_uploads for delete to authenticated
  using (
    exists (
      select 1 from projects p
      join pds pd on pd.auth_user_id = auth.uid()
      where p.id = step_uploads.project_id
        and (pd.id = p.pd_id or (pd.is_lead = true and pd.team_id = p.team_id))
    )
  );

-- =====================================================
-- 9. Storage 버킷 (Supabase Dashboard에서도 생성 가능)
-- =====================================================
-- Storage > Create bucket > name: project-files, public: false
-- 아래 정책은 Dashboard > Storage > Policies 에서 적용

-- insert into storage.buckets (id, name, public) values ('project-files', 'project-files', false)
--   on conflict (id) do nothing;

-- Storage RLS 정책 예시:
-- create policy "auth read files" on storage.objects for select to authenticated
--   using (bucket_id = 'project-files');
-- create policy "auth upload files" on storage.objects for insert to authenticated
--   with check (bucket_id = 'project-files');
-- create policy "auth delete own files" on storage.objects for delete to authenticated
--   using (bucket_id = 'project-files' and owner = auth.uid());

# 노벨챗 관리 페이지 v2

Supabase + Next.js 14 (App Router) 기반의 IP 프로젝트 진행 관리 시스템.

## v2 신규 기능
- **팀 & PD 관리**: 팀 추가/삭제/이름 변경, 남성향·여성향 토글, 팀 색상 선택, PD 추가/삭제, 팀장 지정
- **마감일(deadline) 등록**: 새 IP 등록 시 또는 카드의 📅 버튼으로 언제든 수정 가능
- **D-N일 표시**: 카드 우측 상단에 D-day 배지가 색상으로 표시
  - 🟢 D-15+ (안전)
  - 🟡 D-7 ~ D-14 (주의)
  - 🔴 D-Day ~ D-6 (임박)
  - ⚫ D+N (지연 - 진한 빨강)
  - ⚪ 완료 (회색 취소선)
- **지연 강조**: 지연 카드는 좌측 빨간 강조선 + 빨간 진행률 바
- **마감일 정렬/필터**: "마감 임박", "지연" 필터 + 마감일 빠른 순/진행률/등록일 정렬
- **지연 통계 카드**: 상단 통계에 지연 IP 개수 표시

## 빠른 시작

### 1. Supabase 세팅
**최초 설치 시:**
1. https://supabase.com 에서 새 프로젝트 생성
2. SQL Editor에서 `supabase/schema.sql` 실행 (기본 스키마)
3. 이어서 `supabase/migration_v2.sql` 실행 (v2 신규 기능)

**이미 v1을 설치한 경우:**
- `supabase/migration_v2.sql`만 실행하면 됩니다 (기존 데이터 보존)

**Storage 버킷:**
1. Storage > Create bucket > `project-files`, Public **OFF**
2. Storage > Policies에 README 하단 SQL 3개 추가

### 2. 로컬 실행
```bash
cp .env.local.example .env.local   # Supabase URL/anon key 입력
npm install
npm run dev
```

## 폴더 구조
```
.
├── supabase/
│   ├── schema.sql              # 기본 스키마
│   └── migration_v2.sql        # 마감일/팀 관리 마이그레이션
├── app/
│   ├── components/
│   │   ├── Dashboard.tsx       # 대시보드 (탭/필터/정렬/통계)
│   │   ├── ProjectCard.tsx     # IP 카드 + D-day 배지
│   │   ├── DDayBadge.tsx       # D-N 표시 컴포넌트
│   │   ├── UploadPanel.tsx     # 파일 업로드/다운로드
│   │   ├── NewProjectModal.tsx # 새 IP 등록 (마감일 포함)
│   │   └── TeamManageModal.tsx # 팀 & PD 관리 모달
│   ├── lib/
│   │   ├── supabase-client.ts
│   │   ├── supabase-server.ts
│   │   ├── queries.ts
│   │   └── types.ts            # calcDDay 함수 포함
│   ├── page.tsx
│   ├── layout.tsx
│   └── globals.css
```

## 권한 정책 (RLS)
- **조회**: 모든 인증 사용자
- **프로젝트 생성/수정**: 담당 PD 본인 또는 같은 팀의 팀장(`is_lead = true`)
- **팀/PD 관리**: 관리자(`is_admin = true`)만 가능
- 최초에는 `pds.is_admin = true`를 한 명에게 부여 후, 그 사람이 추가 관리자 지정

## DB 스키마 요약 (v2 추가)
| 컬럼 | 테이블 | 설명 |
|---|---|---|
| `display_order` | teams | 탭 표시 순서 |
| `color_key` | teams | 배지 색상 (purple/teal/blue/pink/amber/coral/gray) |
| `is_active` | teams | 비활성 팀 숨김 |
| `is_admin` | pds | 팀 관리 권한 |
| `deadline` | projects | 마감일 (date) |
| `priority` | projects | low/normal/high |
| `days_remaining` | project_progress (view) | D-day 계산값 |

## Storage 정책 SQL
```sql
create policy "auth read files" on storage.objects for select to authenticated
  using (bucket_id = 'project-files');
create policy "auth upload files" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-files');
create policy "auth delete files" on storage.objects for delete to authenticated
  using (bucket_id = 'project-files');
```

## D-day 색상 규칙 (types.ts의 calcDDay)
```ts
progress === 100 → 'done'    (회색 + 취소선)
deadline === null → 'none'   (마감 미정)
diff < 0          → 'overdue' (진한 빨강 - 지연)
diff <= 6         → 'danger'  (빨강 - 임박)
diff <= 14        → 'warn'    (노랑 - 주의)
diff > 14         → 'safe'    (초록 - 여유)
```

## 다음 단계 제안
- [ ] 실시간 알림 (Supabase Realtime + 마감 임박 자동 슬랙 푸시)
- [ ] PD 로그인 화면 (Supabase Auth UI)
- [ ] 활동 로그 (누가/언제 상태 바꿨는지)
- [ ] 캘린더 뷰 (월별 마감일 한눈에)
- [ ] 통계 대시보드 (팀별 진행률, 평균 지연일수)

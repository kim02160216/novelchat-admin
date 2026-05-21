export type StepStatus = 'todo' | 'in_progress' | 'done';
export type Priority = 'low' | 'normal' | 'high';
export type GenderTarget = 'male' | 'female';

export interface Team {
  id: number;
  name: string;
  gender_target: GenderTarget;
  display_order: number;
  color_key: string;
  is_active: boolean;
}

export interface PD {
  id: string;
  name: string;
  team_id: number;
  is_lead: boolean;
  is_admin: boolean;
  auth_user_id: string | null;
}

export interface StepDefinition {
  key: string;
  name: string;
  display_order: number;
  allow_upload: boolean;
}

export interface Project {
  id: string;
  ip_name: string;
  original_author: string;
  pd_id: string;
  team_id: number;
  notes: string | null;
  deadline: string | null;
  priority: Priority;
  created_at: string;
  updated_at: string;
}

export interface ProjectStep {
  id: string;
  project_id: string;
  step_key: string;
  status: StepStatus;
  updated_by: string | null;
  updated_at: string;
}

export interface StepUpload {
  id: string;
  project_id: string;
  step_key: string;
  file_name: string;
  storage_path: string;
  file_size: number | null;
  mime_type: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
}

export interface ProjectWithDetails extends Project {
  pd: PD;
  team: Team;
  steps: ProjectStep[];
  uploads: StepUpload[];
  progress_pct: number;
  days_remaining: number | null;
}

// D-day 계산 결과
export interface DDayInfo {
  label: string;
  days: number | null;
  level: 'safe' | 'warn' | 'danger' | 'overdue' | 'done' | 'none';
  date: string | null;
}

export function calcDDay(deadline: string | null, progress: number): DDayInfo {
  if (progress >= 100) {
    return { label: '✓ 완료', days: null, level: 'done', date: deadline };
  }
  if (!deadline) {
    return { label: '마감 미정', days: null, level: 'none', date: null };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(deadline);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diff < 0) {
    return { label: `D+${Math.abs(diff)} 지연`, days: diff, level: 'overdue', date: deadline };
  }
  if (diff === 0) {
    return { label: 'D-Day', days: 0, level: 'danger', date: deadline };
  }
  if (diff <= 6) {
    return { label: `D-${diff}`, days: diff, level: 'danger', date: deadline };
  }
  if (diff <= 14) {
    return { label: `D-${diff}`, days: diff, level: 'warn', date: deadline };
  }
  return { label: `D-${diff}`, days: diff, level: 'safe', date: deadline };
}

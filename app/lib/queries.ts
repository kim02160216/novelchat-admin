import { createClient } from './supabase-server';
import type { Team, PD, StepDefinition, ProjectWithDetails } from './types';

export async function getTeams(): Promise<Team[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from('teams')
    .select('*')
    .eq('is_active', true)
    .order('display_order');
  return data ?? [];
}

export async function getPDs(): Promise<PD[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from('pds')
    .select('*')
    .order('team_id')
    .order('is_lead', { ascending: false });
  return data ?? [];
}

export async function getStepDefinitions(): Promise<StepDefinition[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from('step_definitions')
    .select('*')
    .order('display_order');
  return data ?? [];
}

export async function getProjects(filters?: {
  team_id?: number;
  pd_id?: string;
}): Promise<ProjectWithDetails[]> {
  const supabase = createClient();
  let query = supabase
    .from('projects')
    .select(`
      *,
      pd:pds(*),
      team:teams(*),
      steps:project_steps(*),
      uploads:step_uploads(*)
    `)
    .order('created_at', { ascending: false });

  if (filters?.team_id) query = query.eq('team_id', filters.team_id);
  if (filters?.pd_id) query = query.eq('pd_id', filters.pd_id);

  const { data } = await query;
  if (!data) return [];

  return data.map((p: any) => {
    const total = p.steps?.length ?? 0;
    const done = p.steps?.filter((s: any) => s.status === 'done').length ?? 0;
    const days_remaining = p.deadline
      ? Math.round((new Date(p.deadline).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000)
      : null;
    return {
      ...p,
      progress_pct: total ? Math.round((done / total) * 100) : 0,
      days_remaining,
    };
  });
}

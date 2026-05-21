'use client';

import { useState } from 'react';
import type { ProjectWithDetails, StepDefinition, StepStatus, Team } from '../lib/types';
import { calcDDay } from '../lib/types';
import { createClient } from '../lib/supabase-client';
import UploadPanel from './UploadPanel';
import DDayBadge from './DDayBadge';

interface Props {
  project: ProjectWithDetails;
  stepDefs: StepDefinition[];
  teams: Team[];
  onUpdate: (p: ProjectWithDetails) => void;
  onDelete?: (id: string) => void;
}

const STATUS_LABELS: Record<StepStatus, string> = {
  todo: '대기',
  in_progress: '진행중',
  done: '완료',
};

const STATUS_STYLES: Record<StepStatus, string> = {
  todo: 'bg-stone-50 text-stone-400',
  in_progress: 'bg-amber-50 text-amber-800',
  done: 'bg-emerald-50 text-emerald-800',
};

const TEAM_COLOR_MAP: Record<string, string> = {
  purple: 'bg-violet-100 text-violet-800',
  teal: 'bg-emerald-100 text-emerald-800',
  blue: 'bg-sky-100 text-sky-800',
  pink: 'bg-pink-100 text-pink-800',
  amber: 'bg-amber-100 text-amber-800',
  coral: 'bg-orange-100 text-orange-800',
  gray: 'bg-stone-100 text-stone-800',
};

export default function ProjectCard({ project, stepDefs, onUpdate }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const supabase = createClient();

  const dday = calcDDay(project.deadline, project.progress_pct);
  const teamColor = TEAM_COLOR_MAP[project.team?.color_key ?? 'gray'] ?? TEAM_COLOR_MAP.gray;

  const cycleStatus = (current: StepStatus): StepStatus =>
    current === 'todo' ? 'in_progress' : current === 'in_progress' ? 'done' : 'todo';

  const updateStepStatus = async (stepKey: string, newStatus: StepStatus) => {
    setSaving(stepKey);
    const { error } = await supabase
      .from('project_steps')
      .update({ status: newStatus })
      .eq('project_id', project.id)
      .eq('step_key', stepKey);

    if (!error) {
      const updatedSteps = project.steps.map(s =>
        s.step_key === stepKey ? { ...s, status: newStatus } : s
      );
      const done = updatedSteps.filter(s => s.status === 'done').length;
      onUpdate({
        ...project,
        steps: updatedSteps,
        progress_pct: Math.round((done / updatedSteps.length) * 100),
      });
    } else {
      alert('업데이트 실패: ' + error.message);
    }
    setSaving(null);
  };

  const updateDeadline = async (newDate: string | null) => {
    const { error } = await supabase
      .from('projects')
      .update({ deadline: newDate })
      .eq('id', project.id);
    if (error) return alert('마감일 변경 실패: ' + error.message);
    onUpdate({ ...project, deadline: newDate });
    setEditingDeadline(false);
  };

  // 카드 좌측 강조선 (지연/임박)
  const accentBorder = dday.level === 'overdue' ? 'border-l-4 border-l-red-700'
    : dday.level === 'danger' ? 'border-l-4 border-l-red-400'
    : dday.level === 'warn' ? 'border-l-4 border-l-amber-300'
    : '';

  return (
    <div className={`bg-white border border-stone-200 rounded-lg p-4 ${accentBorder}`}>
      <div className="flex justify-between items-start gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-medium text-stone-900 mb-1">{project.ip_name}</h3>
          <div className="flex flex-wrap gap-2 items-center text-xs text-stone-500">
            <span className={`px-2 py-0.5 rounded-full font-medium ${teamColor}`}>
              {project.team?.name ?? '미배정'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
              {project.team?.gender_target === 'male' ? '남성향' : '여성향'}
            </span>
            <span>원작자: {project.original_author}</span>
            <span>PD: {project.pd?.name}{project.pd?.is_lead && ' (PD)'}</span>
          </div>
        </div>
        <div className="text-right flex-shrink-0 flex flex-col items-end gap-1.5">
          <div className="text-lg font-medium text-stone-900">{project.progress_pct}%</div>
          <DDayBadge info={dday} />
          <div className="flex gap-1">
            <button
              onClick={() => setEditingDeadline(!editingDeadline)}
              className="text-[10px] text-stone-500 hover:text-stone-900 px-2 py-0.5 border border-stone-200 rounded"
            >
              📅
            </button>
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-[10px] text-stone-500 hover:text-stone-900 px-2 py-0.5 border border-stone-200 rounded"
            >
              {expanded ? '접기' : '상세'}
            </button>
          </div>
        </div>
      </div>

      {/* 마감일 편집 인풋 */}
      {editingDeadline && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-stone-50 rounded">
          <label className="text-xs text-stone-600">마감일</label>
          <input
            type="date"
            defaultValue={project.deadline ?? ''}
            onBlur={e => updateDeadline(e.target.value || null)}
            className="px-2 py-1 text-xs border border-stone-200 rounded"
          />
          {project.deadline && (
            <button
              onClick={() => updateDeadline(null)}
              className="text-xs text-red-500 hover:text-red-700"
            >
              마감일 제거
            </button>
          )}
        </div>
      )}

      {/* 진행률 바 */}
      <div className="h-1 bg-stone-100 rounded-full overflow-hidden mb-3">
        <div
          className={`h-full transition-all ${dday.level === 'overdue' ? 'bg-red-500' : 'bg-emerald-500'}`}
          style={{ width: `${project.progress_pct}%` }}
        />
      </div>

      {/* 단계 그리드 */}
      <div className="grid grid-cols-4 md:grid-cols-8 gap-1.5">
        {stepDefs.map(def => {
          const step = project.steps.find(s => s.step_key === def.key);
          const status = step?.status ?? 'todo';
          const hasUpload = project.uploads.some(u => u.step_key === def.key);
          return (
            <button
              key={def.key}
              onClick={() => updateStepStatus(def.key, cycleStatus(status))}
              disabled={saving === def.key}
              className={`rounded-md p-2 text-center transition-colors hover:ring-2 hover:ring-stone-300 ${STATUS_STYLES[status]} ${saving === def.key ? 'opacity-50' : ''}`}
            >
              <div className="text-[10px] leading-tight mb-1 h-7 flex items-center justify-center text-stone-600">
                {def.name}
                {hasUpload && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-sky-500 inline-block" />}
              </div>
              <div className="text-[11px] font-medium">{STATUS_LABELS[status]}</div>
            </button>
          );
        })}
      </div>

      {/* 상세 패널 */}
      {expanded && (
        <div className="mt-3 pt-3 border-t border-stone-100 space-y-2">
          {stepDefs.map(def => {
            const step = project.steps.find(s => s.step_key === def.key);
            const status = step?.status ?? 'todo';
            const uploads = project.uploads.filter(u => u.step_key === def.key);
            return (
              <div key={def.key} className="flex items-center gap-3 py-2 border-b border-stone-50 last:border-0 flex-wrap">
                <span className="flex-1 min-w-32 text-sm text-stone-700">{def.name}</span>
                <select
                  value={status}
                  onChange={e => updateStepStatus(def.key, e.target.value as StepStatus)}
                  className="px-2 py-1 text-xs border border-stone-200 rounded bg-white"
                >
                  <option value="todo">대기</option>
                  <option value="in_progress">진행중</option>
                  <option value="done">완료</option>
                </select>
                {def.allow_upload ? (
                  <UploadPanel
                    projectId={project.id}
                    stepKey={def.key}
                    uploads={uploads}
                    onChange={(newUploads) => {
                      const otherUploads = project.uploads.filter(u => u.step_key !== def.key);
                      onUpdate({ ...project, uploads: [...otherUploads, ...newUploads] });
                    }}
                  />
                ) : (
                  <span className="text-xs text-stone-300">—</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

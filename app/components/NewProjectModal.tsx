'use client';

import { useState } from 'react';
import { createClient } from '../lib/supabase-client';
import type { Team, PD, ProjectWithDetails } from '../lib/types';

interface Props {
  teams: Team[];
  pds: PD[];
  onClose: () => void;
  onCreate: (p: ProjectWithDetails) => void;
}

export default function NewProjectModal({ teams, pds, onClose, onCreate }: Props) {
  const [ipName, setIpName] = useState('');
  const [author, setAuthor] = useState('');
  const [pdId, setPdId] = useState(pds[0]?.id ?? '');
  const [deadline, setDeadline] = useState('');
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  const handleSubmit = async () => {
    if (!ipName.trim() || !author.trim() || !pdId) {
      alert('IP명, 원작자, 담당 PD는 필수입니다');
      return;
    }

    setSaving(true);
    const pd = pds.find(p => p.id === pdId);
    if (!pd) {
      setSaving(false);
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .insert({
        ip_name: ipName.trim(),
        original_author: author.trim(),
        pd_id: pdId,
        team_id: pd.team_id,
        deadline: deadline || null,
      })
      .select(`
        *,
        pd:pds(*),
        team:teams(*),
        steps:project_steps(*),
        uploads:step_uploads(*)
      `)
      .single();

    if (error) {
      alert('등록 실패: ' + error.message);
      setSaving(false);
      return;
    }

    if (data) {
      onCreate({ ...(data as any), progress_pct: 0, days_remaining: null });
      onClose();
    }
    setSaving(false);
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg p-6 w-full max-w-md"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-base font-medium mb-4">새 IP 등록</h3>

        <div className="space-y-3">
          <div>
            <label className="block text-xs text-stone-500 mb-1">담당 PD <span className="text-red-500">*</span></label>
            <select
              value={pdId}
              onChange={e => setPdId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md bg-white"
            >
              {teams.sort((a, b) => a.display_order - b.display_order).map(t => (
                <optgroup key={t.id} label={`${t.name} (${t.gender_target === 'male' ? '남성향' : '여성향'})`}>
                  {pds.filter(p => p.team_id === t.id).map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}{p.is_lead && ' (PD)'}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-stone-500 mb-1">IP명 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={ipName}
              onChange={e => setIpName(e.target.value)}
              placeholder="예: 던전 속 마왕성 점거"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs text-stone-500 mb-1">원작자 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={author}
              onChange={e => setAuthor(e.target.value)}
              placeholder="원작자명"
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs text-stone-500 mb-1">마감일 (선택)</label>
            <input
              type="date"
              value={deadline}
              onChange={e => setDeadline(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-stone-200 rounded-md"
            />
            <p className="text-[10px] text-stone-400 mt-1">나중에 카드의 📅 버튼으로도 수정 가능합니다</p>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-sm text-stone-600 hover:text-stone-900"
          >
            취소
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="px-4 py-1.5 text-sm bg-stone-900 text-white rounded-md hover:bg-stone-700 font-medium disabled:opacity-50"
          >
            {saving ? '등록중...' : '등록'}
          </button>
        </div>
      </div>
    </div>
  );
}

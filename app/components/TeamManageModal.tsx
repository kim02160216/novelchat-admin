'use client';

import { useState } from 'react';
import { createClient } from '../lib/supabase-client';
import type { Team, PD, GenderTarget } from '../lib/types';

interface Props {
  teams: Team[];
  pds: PD[];
  onClose: () => void;
  onRefresh: () => void;
}

const COLOR_OPTIONS = [
  { key: 'purple', label: '보라', cls: 'bg-violet-100 text-violet-800' },
  { key: 'teal', label: '청록', cls: 'bg-emerald-100 text-emerald-800' },
  { key: 'blue', label: '파랑', cls: 'bg-sky-100 text-sky-800' },
  { key: 'pink', label: '분홍', cls: 'bg-pink-100 text-pink-800' },
  { key: 'amber', label: '주황', cls: 'bg-amber-100 text-amber-800' },
  { key: 'coral', label: '코랄', cls: 'bg-orange-100 text-orange-800' },
];

export default function TeamManageModal({ teams, pds, onClose, onRefresh }: Props) {
  const supabase = createClient();
  const [newTeamName, setNewTeamName] = useState('');
  const [newPDInputs, setNewPDInputs] = useState<Record<number, string>>({});

  const addTeam = async () => {
    if (!newTeamName.trim()) return;
    const maxOrder = Math.max(0, ...teams.map(t => t.display_order));
    const { error } = await supabase.from('teams').insert({
      name: newTeamName.trim(),
      gender_target: 'male',
      display_order: maxOrder + 1,
      color_key: 'gray',
    });
    if (error) return alert('팀 추가 실패: ' + error.message);
    setNewTeamName('');
    onRefresh();
  };

  const updateTeam = async (id: number, patch: Partial<Team>) => {
    const { error } = await supabase.from('teams').update(patch).eq('id', id);
    if (error) return alert('팀 수정 실패: ' + error.message);
    onRefresh();
  };

  const deleteTeam = async (id: number) => {
    const teamPDs = pds.filter(p => p.team_id === id);
    if (teamPDs.length > 0) {
      return alert(`소속 PD ${teamPDs.length}명이 있어 삭제할 수 없습니다. 먼저 PD를 다른 팀으로 옮기거나 삭제하세요.`);
    }
    if (!confirm('정말 이 팀을 삭제하시겠습니까?')) return;
    const { error } = await supabase.from('teams').delete().eq('id', id);
    if (error) return alert('팀 삭제 실패: ' + error.message);
    onRefresh();
  };

  const addPD = async (teamId: number) => {
    const name = newPDInputs[teamId]?.trim();
    if (!name) return;
    const { error } = await supabase.from('pds').insert({
      name, team_id: teamId, is_lead: false,
    });
    if (error) return alert('PD 추가 실패: ' + error.message);
    setNewPDInputs(prev => ({ ...prev, [teamId]: '' }));
    onRefresh();
  };

  const toggleLead = async (pd: PD) => {
    // 같은 팀의 기존 팀장 해제
    if (!pd.is_lead) {
      await supabase.from('pds').update({ is_lead: false }).eq('team_id', pd.team_id);
    }
    const { error } = await supabase.from('pds').update({ is_lead: !pd.is_lead }).eq('id', pd.id);
    if (error) return alert('팀장 변경 실패: ' + error.message);
    onRefresh();
  };

  const deletePD = async (pd: PD) => {
    if (!confirm(`"${pd.name}" PD를 삭제하시겠습니까? (담당 프로젝트가 있으면 삭제할 수 없습니다)`)) return;
    const { error } = await supabase.from('pds').delete().eq('id', pd.id);
    if (error) return alert('PD 삭제 실패: ' + error.message);
    onRefresh();
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-base font-medium">팀 & PD 관리</h3>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-900 text-lg">×</button>
        </div>

        {/* 새 팀 추가 */}
        <div className="flex gap-2 mb-5 pb-4 border-b border-stone-100">
          <input
            type="text"
            value={newTeamName}
            onChange={e => setNewTeamName(e.target.value)}
            placeholder="새 팀 이름 (예: 5팀)"
            className="flex-1 px-3 py-2 text-sm border border-stone-200 rounded-md"
          />
          <button
            onClick={addTeam}
            className="px-4 py-2 text-sm bg-stone-900 text-white rounded-md hover:bg-stone-700 font-medium"
          >
            + 팀 추가
          </button>
        </div>

        {/* 팀 목록 */}
        <div className="space-y-4">
          {teams.sort((a, b) => a.display_order - b.display_order).map(team => {
            const teamPDs = pds.filter(p => p.team_id === team.id);
            const colorCls = COLOR_OPTIONS.find(c => c.key === team.color_key)?.cls ?? 'bg-stone-100 text-stone-800';
            return (
              <div key={team.id} className="border border-stone-200 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <input
                    type="text"
                    defaultValue={team.name}
                    onBlur={e => e.target.value !== team.name && updateTeam(team.id, { name: e.target.value })}
                    className={`px-2 py-0.5 rounded text-xs font-medium ${colorCls} border-0 w-20`}
                  />
                  <select
                    value={team.gender_target}
                    onChange={e => updateTeam(team.id, { gender_target: e.target.value as GenderTarget })}
                    className="text-xs px-2 py-1 border border-stone-200 rounded bg-white"
                  >
                    <option value="male">남성향</option>
                    <option value="female">여성향</option>
                  </select>
                  <select
                    value={team.color_key}
                    onChange={e => updateTeam(team.id, { color_key: e.target.value })}
                    className="text-xs px-2 py-1 border border-stone-200 rounded bg-white"
                  >
                    {COLOR_OPTIONS.map(c => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                  <span className="text-xs text-stone-400 ml-auto">{teamPDs.length}명</span>
                  <button
                    onClick={() => deleteTeam(team.id)}
                    className="text-xs text-red-500 hover:text-red-700"
                  >
                    팀 삭제
                  </button>
                </div>

                {/* PD 목록 */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {teamPDs.map(pd => (
                    <span
                      key={pd.id}
                      className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${
                        pd.is_lead ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      <button
                        onClick={() => toggleLead(pd)}
                        title={pd.is_lead ? '팀장 해제' : '팀장 지정'}
                        className="hover:scale-125 transition-transform"
                      >
                        {pd.is_lead ? '★' : '☆'}
                      </button>
                      {pd.name}
                      <button
                        onClick={() => deletePD(pd)}
                        className="ml-1 text-stone-400 hover:text-red-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>

                {/* PD 추가 */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPDInputs[team.id] ?? ''}
                    onChange={e => setNewPDInputs(prev => ({ ...prev, [team.id]: e.target.value }))}
                    placeholder="새 PD 이름"
                    className="flex-1 px-2 py-1 text-xs border border-stone-200 rounded"
                    onKeyDown={e => e.key === 'Enter' && addPD(team.id)}
                  />
                  <button
                    onClick={() => addPD(team.id)}
                    className="px-3 py-1 text-xs border border-stone-200 rounded hover:bg-stone-50"
                  >
                    + PD
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 text-xs text-stone-400 leading-relaxed">
          ★ 별 클릭 → 팀장 지정 (팀당 1명) · ★는 RLS에서 팀 내 모든 프로젝트 수정 가능
        </div>
      </div>
    </div>
  );
}

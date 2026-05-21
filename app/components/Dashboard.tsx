'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { Team, PD, StepDefinition, ProjectWithDetails } from '../lib/types';
import { calcDDay } from '../lib/types';
import ProjectCard from './ProjectCard';
import NewProjectModal from './NewProjectModal';
import TeamManageModal from './TeamManageModal';

interface Props {
  initialTeams: Team[];
  initialPDs: PD[];
  initialStepDefs: StepDefinition[];
  initialProjects: ProjectWithDetails[];
}

type SortKey = 'deadline' | 'progress' | 'created';

export default function Dashboard({ initialTeams, initialPDs, initialStepDefs, initialProjects }: Props) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [activeTeam, setActiveTeam] = useState<number | 'all'>('all');
  const [filterPD, setFilterPD] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'done' | 'urgent' | 'overdue'>('all');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('deadline');
  const [modalOpen, setModalOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);

  const teams = initialTeams.sort((a, b) => a.display_order - b.display_order);

  const filtered = useMemo(() => {
    let list = projects.filter(p => {
      if (activeTeam !== 'all' && p.team_id !== activeTeam) return false;
      if (filterPD !== 'all' && p.pd_id !== filterPD) return false;
      const dday = calcDDay(p.deadline, p.progress_pct);
      if (filterStatus === 'done' && p.progress_pct < 100) return false;
      if (filterStatus === 'active' && p.progress_pct === 100) return false;
      if (filterStatus === 'urgent' && !(dday.level === 'danger' || dday.level === 'warn')) return false;
      if (filterStatus === 'overdue' && dday.level !== 'overdue') return false;
      if (search) {
        const q = search.toLowerCase();
        if (!p.ip_name.toLowerCase().includes(q) && !p.original_author.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    // 정렬
    list.sort((a, b) => {
      if (sortKey === 'deadline') {
        const aD = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const bD = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        // 완료된건 뒤로
        if (a.progress_pct === 100 && b.progress_pct < 100) return 1;
        if (b.progress_pct === 100 && a.progress_pct < 100) return -1;
        return aD - bD;
      }
      if (sortKey === 'progress') return b.progress_pct - a.progress_pct;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return list;
  }, [projects, activeTeam, filterPD, filterStatus, search, sortKey]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const done = filtered.filter(p => p.progress_pct === 100).length;
    const inProg = filtered.filter(p => p.progress_pct > 0 && p.progress_pct < 100).length;
    const overdue = filtered.filter(p => {
      const d = calcDDay(p.deadline, p.progress_pct);
      return d.level === 'overdue';
    }).length;
    return { total, done, inProg, overdue };
  }, [filtered]);

  const handleProjectUpdate = (updated: ProjectWithDetails) => {
    setProjects(prev => prev.map(p => (p.id === updated.id ? updated : p)));
  };

  const handleProjectCreate = (newProject: ProjectWithDetails) => {
    setProjects(prev => [newProject, ...prev]);
  };

  return (
    <>
      {/* 팀 탭 + 팀 관리 버튼 */}
      <div className="flex items-center border-b border-stone-200 mb-6 overflow-x-auto">
        <div className="flex gap-1 flex-1">
          {[{ id: 'all' as const, name: '전체', gender_target: '' }, ...teams].map((tab: any) => {
            const sub = tab.gender_target === 'male' ? '남성향' : tab.gender_target === 'female' ? '여성향' : '';
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTeam(tab.id)}
                className={`px-4 py-2 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors ${
                  activeTeam === tab.id
                    ? 'border-stone-900 text-stone-900 font-medium'
                    : 'border-transparent text-stone-500 hover:text-stone-900'
                }`}
              >
                {tab.name} {sub && <span className="text-xs text-stone-400">({sub})</span>}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => setTeamModalOpen(true)}
          className="ml-2 px-3 py-1.5 text-xs border border-stone-200 rounded-md text-stone-600 hover:bg-stone-50 flex items-center gap-1"
        >
          ⚙ 팀 관리
        </button>
      </div>

      {/* 통계 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard label="전체 IP" value={stats.total} />
        <StatCard label="진행중" value={stats.inProg} />
        <StatCard label="완료" value={stats.done} />
        <StatCard label="지연" value={stats.overdue} danger={stats.overdue > 0} />
      </div>

      {/* 툴바 */}
      <div className="flex flex-wrap gap-2 mb-4">
        <select
          value={filterPD}
          onChange={e => setFilterPD(e.target.value)}
          className="px-3 py-1.5 text-sm border border-stone-200 rounded-md bg-white"
        >
          <option value="all">전체 PD</option>
          {teams.map(t => (
            <optgroup key={t.id} label={`${t.name} (${t.gender_target === 'male' ? '남성향' : '여성향'})`}>
              {initialPDs.filter(p => p.team_id === t.id).map(p => (
                <option key={p.id} value={p.id}>{p.name}{p.is_lead && ' (PD)'}</option>
              ))}
            </optgroup>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value as any)}
          className="px-3 py-1.5 text-sm border border-stone-200 rounded-md bg-white"
        >
          <option value="all">전체 상태</option>
          <option value="active">진행중</option>
          <option value="urgent">마감 임박</option>
          <option value="overdue">지연</option>
          <option value="done">완료</option>
        </select>

        <select
          value={sortKey}
          onChange={e => setSortKey(e.target.value as SortKey)}
          className="px-3 py-1.5 text-sm border border-stone-200 rounded-md bg-white"
        >
          <option value="deadline">마감일 빠른 순</option>
          <option value="progress">진행률 높은 순</option>
          <option value="created">최근 등록 순</option>
        </select>

        <input
          type="text"
          placeholder="IP명/원작자 검색"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-40 px-3 py-1.5 text-sm border border-stone-200 rounded-md bg-white"
        />

        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-1.5 text-sm bg-stone-900 text-white rounded-md hover:bg-stone-700 font-medium"
        >
          + 새 IP 등록
        </button>
      </div>

      {/* 프로젝트 리스트 */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-stone-400 text-sm">조건에 맞는 IP가 없습니다</div>
        ) : (
          filtered.map(p => (
            <ProjectCard
              key={p.id}
              project={p}
              stepDefs={initialStepDefs}
              teams={teams}
              onUpdate={handleProjectUpdate}
            />
          ))
        )}
      </div>

      {modalOpen && (
        <NewProjectModal
          teams={teams}
          pds={initialPDs}
          onClose={() => setModalOpen(false)}
          onCreate={handleProjectCreate}
        />
      )}

      {teamModalOpen && (
        <TeamManageModal
          teams={teams}
          pds={initialPDs}
          onClose={() => setTeamModalOpen(false)}
          onRefresh={() => {
            setTeamModalOpen(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function StatCard({ label, value, danger }: { label: string; value: string | number; danger?: boolean }) {
  return (
    <div className={`bg-white border rounded-lg p-3 ${danger ? 'border-red-200' : 'border-stone-200'}`}>
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`text-xl font-medium mt-1 ${danger ? 'text-red-700' : 'text-stone-900'}`}>{value}</div>
    </div>
  );
}

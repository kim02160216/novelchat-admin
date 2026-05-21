import { getTeams, getPDs, getStepDefinitions, getProjects } from './lib/queries';
import Dashboard from './components/Dashboard';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [teams, pds, stepDefs, projects] = await Promise.all([
    getTeams(),
    getPDs(),
    getStepDefinitions(),
    getProjects(),
  ]);

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <header className="mb-8">
          <h1 className="text-2xl font-medium text-stone-900">노벨챗 관리</h1>
          <p className="text-sm text-stone-500 mt-1">IP 진행 상태 및 에셋 관리</p>
        </header>

        <Dashboard
          initialTeams={teams}
          initialPDs={pds}
          initialStepDefs={stepDefs}
          initialProjects={projects}
        />
      </div>
    </main>
  );
}

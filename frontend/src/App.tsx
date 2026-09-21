import React, { useEffect, useState } from 'react';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { TeamsPage } from './pages/TeamsPage';
import { TeamEvaluationPage } from './pages/TeamEvaluationPage';
import { EvaluationsListPage } from './pages/EvaluationsListPage';
import { CreateEvaluationModal } from './components/evaluation/CreateEvaluationModal';
import { Evaluation, Team } from './types';
import { evaluationService } from './api/evaluationService';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('teams');
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [isCreateEvalOpen, setIsCreateEvalOpen] = useState(false);

  const fetchEvaluations = async () => {
    try {
      const data = await evaluationService.getEvaluations();
      setEvaluations(data);
    } catch (err) {
      console.error('Failed to fetch evaluations:', err);
    }
  };

  useEffect(() => {
    fetchEvaluations();
  }, []);

  const handleSelectTeam = (team: Team) => {
    setSelectedTeam(team);
  };

  const handleBackToTeams = () => {
    setSelectedTeam(null);
  };

  const handleEvaluationCreated = (newEval: Evaluation) => {
    setEvaluations((prev) => [newEval, ...prev]);
  };

  const renderContent = () => {
    if (selectedTeam) {
      return (
        <TeamEvaluationPage
          team={selectedTeam}
          onBack={handleBackToTeams}
          onOpenCreateEval={() => setIsCreateEvalOpen(true)}
          availableEvaluations={evaluations}
          onRefreshEvaluations={fetchEvaluations}
        />
      );
    }

    switch (activeTab) {
      case 'teams':
        return (
          <TeamsPage
            onSelectTeam={handleSelectTeam}
            onOpenCreateEval={() => setIsCreateEvalOpen(true)}
          />
        );
      case 'evaluations':
        return (
          <EvaluationsListPage
            evaluations={evaluations}
            onOpenCreateEval={() => setIsCreateEvalOpen(true)}
          />
        );
      default:
        return (
          <TeamsPage
            onSelectTeam={handleSelectTeam}
            onOpenCreateEval={() => setIsCreateEvalOpen(true)}
          />
        );
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setSelectedTeam(null);
        }}
        onOpenCreateEval={() => setIsCreateEvalOpen(true)}
      />

      <main className="app-main">
        <Navbar />
        {renderContent()}
      </main>

      <CreateEvaluationModal
        isOpen={isCreateEvalOpen}
        onClose={() => setIsCreateEvalOpen(false)}
        onEvaluationCreated={handleEvaluationCreated}
      />
    </div>
  );
};

export default App;

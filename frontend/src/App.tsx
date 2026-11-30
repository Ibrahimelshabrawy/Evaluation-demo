import React, { useEffect, useState } from 'react';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { OverviewPage } from './pages/OverviewPage';
import { EvaluationsListPage } from './pages/EvaluationsListPage';
import { CommitteesPage } from './pages/CommitteesPage';
import { CommitteeAssignmentsPage } from './pages/CommitteeAssignmentsPage';
import { ResultsMonitoringPage } from './pages/ResultsMonitoringPage';
import { ExternalPortalPage } from './pages/ExternalPortalPage';
import { StudentWorkspacePage } from './pages/StudentWorkspacePage';
import { DemoMailboxPage } from './pages/DemoMailboxPage';
import { CreateEvaluationModal } from './components/evaluation/CreateEvaluationModal';
import { EvaluationProvider, useEvaluationStore } from './context/EvaluationContext';
import { DemoUser, Evaluation } from './types';

function readPortalTokenFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('portal');
}

function updateUrlPortalToken(token: string | null) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (token) {
    url.searchParams.set('portal', token);
  } else {
    url.searchParams.delete('portal');
  }
  window.history.replaceState({}, '', url.toString());
}

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Overview',
  evaluations: 'Evaluations',
  committees: 'Committees',
  assignments: 'Committee Assignments',
  results: 'Results',
};

const AppShell: React.FC = () => {
  const { state, activeUser, allDemoUsers, setActiveUser } = useEvaluationStore();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    state.teams[0]?.id || '',
  );
  const [assignPrefillEvalId, setAssignPrefillEvalId] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [isCreateEvalOpen, setIsCreateEvalOpen] = useState(false);
  const [editingEvaluation, setEditingEvaluation] = useState<Evaluation | null>(null);

  const [portalToken, setPortalToken] = useState<string | null>(() =>
    readPortalTokenFromUrl(),
  );

  // Dedicated Demo Mailbox state
  const [isMailboxOpen, setIsMailboxOpen] = useState(false);
  const [mailboxRecipient, setMailboxRecipient] = useState<string | undefined>(undefined);
  const [mailboxFolder, setMailboxFolder] = useState<'inbox' | 'sent'>('inbox');
  const [mailboxEmailId, setMailboxEmailId] = useState<string | undefined>(undefined);

  useEffect(() => {
    const onPopState = () => {
      setPortalToken(readPortalTokenFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!portalToken) return;
    const link = state.accessLinks.find((l) => l.token === portalToken);
    if (!link) return;
    const matchingUser = allDemoUsers.find(
      (u) =>
        u.role === 'committee_member' &&
        u.email.toLowerCase() === link.memberEmail.toLowerCase(),
    );
    if (matchingUser && activeUser.id !== matchingUser.id) {
      setActiveUser(matchingUser);
    }
  }, [portalToken, state.accessLinks, allDemoUsers, activeUser.id, setActiveUser]);

  const openMailbox = (
    recipientEmail?: string,
    folder: 'inbox' | 'sent' = 'inbox',
    emailId?: string,
  ) => {
    setMailboxRecipient(recipientEmail);
    setMailboxFolder(folder);
    setMailboxEmailId(emailId);
    setIsMailboxOpen(true);
  };

  const openPortalWithToken = (token: string) => {
    setIsMailboxOpen(false);
    updateUrlPortalToken(token);
    setPortalToken(token);
    const link = state.accessLinks.find((l) => l.token === token);
    if (link) {
      const memberUser = allDemoUsers.find(
        (u) =>
          u.role === 'committee_member' &&
          u.email.toLowerCase() === link.memberEmail.toLowerCase(),
      );
      if (memberUser) setActiveUser(memberUser);
    }
  };

  const handleSelectDemoUser = (user: DemoUser) => {
    setIsMailboxOpen(false);
    setActiveUser(user);
    if (user.role === 'committee_member') {
      const activeLink = state.accessLinks.find(
        (l) =>
          l.memberEmail.toLowerCase() === user.email.toLowerCase() &&
          l.status === 'active',
      );
      if (activeLink) {
        updateUrlPortalToken(activeLink.token);
        setPortalToken(activeLink.token);
      } else {
        updateUrlPortalToken(null);
        setPortalToken(null);
      }
    } else {
      updateUrlPortalToken(null);
      setPortalToken(null);
    }
  };

  const handleOpenPortalFromEmail = (memberEmail: string, token: string) => {
    setIsMailboxOpen(false);
    const memberUser = allDemoUsers.find(
      (u) =>
        u.role === 'committee_member' &&
        u.email.toLowerCase() === memberEmail.toLowerCase(),
    );
    if (memberUser) {
      setActiveUser(memberUser);
    }
    updateUrlPortalToken(token);
    setPortalToken(token);
  };

  // Dedicated Demo Mailbox View (under consistent global toolbar)
  if (isMailboxOpen) {
    return (
      <div className="portal-shell">
        <Navbar
          pageTitle="Demo Mailbox"
          onSelectDemoUser={handleSelectDemoUser}
          isMailboxOpen={true}
          onToggleMailbox={() => setIsMailboxOpen(false)}
        />
        <DemoMailboxPage
          initialRecipientEmail={mailboxRecipient}
          initialFolder={mailboxFolder}
          initialEmailId={mailboxEmailId}
          onCloseMailbox={() => setIsMailboxOpen(false)}
          onOpenPortalFromEmail={handleOpenPortalFromEmail}
        />
      </div>
    );
  }

  // External Committee Member Portal View
  if (portalToken !== null || activeUser.role === 'committee_member') {
    return (
      <div className="portal-shell">
        <Navbar
          pageTitle="External Committee Portal"
          onSelectDemoUser={handleSelectDemoUser}
          isMailboxOpen={false}
          onToggleMailbox={() =>
            openMailbox(
              activeUser.role === 'committee_member' ? activeUser.email : undefined,
              'inbox',
            )
          }
        />
        <ExternalPortalPage
          token={portalToken}
          memberEmailOverride={
            activeUser.role === 'committee_member' ? activeUser.email : undefined
          }
          onChangeToken={openPortalWithToken}
          onOpenMailbox={(email) => openMailbox(email, 'inbox')}
        />
      </div>
    );
  }

  // Student Workspace View
  if (activeUser.role === 'student') {
    return (
      <div className="portal-shell">
        <Navbar
          pageTitle="Student Results"
          onSelectDemoUser={handleSelectDemoUser}
          isMailboxOpen={false}
          onToggleMailbox={() => openMailbox(undefined, 'inbox')}
        />
        <StudentWorkspacePage studentId={activeUser.id} />
      </div>
    );
  }

  // Doctor / TA Workspace
  const handleOpenCreateModal = () => {
    setEditingEvaluation(null);
    setIsCreateEvalOpen(true);
  };

  const handleOpenEditModal = (evaluation: Evaluation) => {
    setEditingEvaluation(evaluation);
    setIsCreateEvalOpen(true);
  };

  const renderDoctorContent = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewPage onNavigateTab={(tab) => setActiveTab(tab)} />;
      case 'evaluations':
        return (
          <EvaluationsListPage
            evaluations={state.evaluations}
            selectedEvaluationId={selectedEvaluationId}
            onSelectEvaluationId={setSelectedEvaluationId}
            selectedTeamId={selectedTeamId}
            onSelectTeamId={setSelectedTeamId}
            onOpenCreateEval={handleOpenCreateModal}
            onEditEvaluation={handleOpenEditModal}
            onGoToAssignments={(evalId) => {
              setAssignPrefillEvalId(evalId);
              setActiveTab('assignments');
            }}
          />
        );
      case 'committees':
        return <CommitteesPage />;
      case 'assignments':
        return (
          <CommitteeAssignmentsPage
            initialEvaluationId={assignPrefillEvalId}
            onGoToEvaluations={() => {
              setSelectedEvaluationId(null);
              setActiveTab('evaluations');
            }}
            onGoToCommittees={() => setActiveTab('committees')}
            onOpenEmailInMailbox={(email, folder, emailId) =>
              openMailbox(email, folder, emailId)
            }
          />
        );
      case 'results':
        return <ResultsMonitoringPage />;
      default:
        return <OverviewPage onNavigateTab={(tab) => setActiveTab(tab)} />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'evaluations') setSelectedEvaluationId(null);
        }}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      <main className="app-main">
        <Navbar
          pageTitle={TAB_TITLES[activeTab]}
          showMenuButton={true}
          onToggleMobileMenu={() => setIsMobileMenuOpen((v) => !v)}
          onSelectDemoUser={handleSelectDemoUser}
          isMailboxOpen={false}
          onToggleMailbox={() => openMailbox(undefined, 'inbox')}
        />
        {renderDoctorContent()}
      </main>

      <CreateEvaluationModal
        isOpen={isCreateEvalOpen}
        onClose={() => {
          setIsCreateEvalOpen(false);
          setEditingEvaluation(null);
        }}
        editingEvaluation={editingEvaluation}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <EvaluationProvider>
      <AppShell />
    </EvaluationProvider>
  );
};

export default App;

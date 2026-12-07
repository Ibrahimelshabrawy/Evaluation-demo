import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Sidebar, getWorkspaceSections, type SectionId } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { EvaluationsListPage } from './pages/EvaluationsListPage';
import { CommitteesPage } from './pages/CommitteesPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { CommitteeApprovalsPage } from './pages/CommitteeApprovalsPage';
import { ResultsMonitoringPage } from './pages/ResultsMonitoringPage';
import { TeamGradesPage } from './pages/TeamGradesPage';
import { ExternalPortalPage } from './pages/ExternalPortalPage';
import { StudentWorkspacePage } from './pages/StudentWorkspacePage';
import { DemoMailboxPage } from './pages/DemoMailboxPage';
import { EvaluationProvider, useEvaluationStore } from './context/EvaluationContext';
import type { DemoUser } from './types';

type Mailbox = { recipient?: string; emailId?: string };

function readPortalToken() {
  return new URLSearchParams(window.location.search).get('portal');
}

function readSection() {
  const [section, detail = ''] = window.location.hash.slice(1).split('/');
  try {
    return { section, detail: decodeURIComponent(detail) };
  } catch {
    return { section, detail: '' };
  }
}

function Workspace({ onSelectDemoUser, onOpenMailbox, onCloseMailbox, mailboxPage }: {
  onSelectDemoUser: (user: DemoUser) => void;
  onOpenMailbox: (recipient?: string, emailId?: string) => void;
  onCloseMailbox: () => void;
  mailboxPage: ReactNode;
}) {
  const { state, activeUser, getMaterialSubmission } = useEvaluationStore();
  const [route, setRoute] = useState(readSection);
  const [resultId, setResultId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const content = useRef<HTMLElement>(null);
  const isStudent = activeUser.role === 'student';
  const sections = getWorkspaceSections(activeUser.role);
  const section = sections.find(({ id }) => id === route.section);
  const sectionId = section?.id ?? (isStudent ? 'results' : 'evaluations');
  const sectionLabel = section?.label ?? (isStudent ? 'Results' : 'Evaluations');
  const detail = section ? route.detail : '';
  const enteringGrades = !isStudent && sectionId === 'results' && detail === 'grades';
  const counts: Partial<Record<SectionId, number>> = {};
  if (isStudent) {
    const team = state.teams.find(({ students }) => students.some(({ id }) => id === activeUser.id));
    const openRequests = team ? state.materialRequests.filter((request) => {
      if (!request.teamIds.includes(team.id)) return false;
      const status = getMaterialSubmission(team.id, request.id)?.status ?? 'not_submitted';
      return status === 'not_submitted' || status === 'changes_requested';
    }).length : 0;
    if (openRequests) counts.materials = openRequests;
  } else {
    counts['committee-approvals'] = state.assignments.filter(({ status }) => status === 'ready_for_approval').length;
    if (activeUser.role === 'doctor') {
      counts.materials = state.materials.filter(({ status }) => status === 'pending_approval').length;
    }
  }

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readSection());
      setMobileOpen(false);
      requestAnimationFrame(() => {
        if (!content.current?.getClientRects().length) return;
        content.current.focus({ preventScroll: true });
        window.scrollTo({ top: 0 });
      });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const renderSection = () => {
    if (activeUser.role === 'student') {
      return <StudentWorkspacePage studentId={activeUser.id} view={sectionId === 'materials' ? 'materials' : 'results'} />;
    }
    switch (sectionId) {
      case 'evaluations':
        return <EvaluationsListPage key={detail} evaluationId={detail} />;
      case 'committees':
        return <CommitteesPage key={detail} committeeId={detail} onOpenInvitationEmail={onOpenMailbox} />;
      case 'materials':
        return <MaterialsPage requestId={detail} />;
      case 'committee-approvals':
        return <CommitteeApprovalsPage />;
      case 'results':
        return enteringGrades ? (
          <TeamGradesPage evaluationId={resultId} teamId={teamId}
            onSelectEvaluation={setResultId} onSelectTeam={setTeamId} />
        ) : (
          <ResultsMonitoringPage resultId={resultId} onSelectResult={setResultId}
            teamId={teamId} onSelectTeam={setTeamId} />
        );
    }
  };

  return (
    <div className="app-container">
      <Sidebar sections={sections} activeSection={mailboxPage ? undefined : sectionId} counts={counts}
        isMobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} onNavigate={onCloseMailbox}
        showReset={!isStudent} />
      <div className="app-main">
        <Navbar pageTitle={mailboxPage ? 'Demo Mailbox' : enteringGrades ? 'Enter Team Grades' : sectionLabel} showMenuButton
          isMobileMenuOpen={mobileOpen} onToggleMobileMenu={() => setMobileOpen((open) => !open)}
          onSelectDemoUser={onSelectDemoUser} isMailboxOpen={Boolean(mailboxPage)}
          onToggleMailbox={mailboxPage ? onCloseMailbox : () => onOpenMailbox()} />
        <main className="workspace-content" ref={content} tabIndex={-1}>
          <div hidden={Boolean(mailboxPage)}>{renderSection()}</div>
          {mailboxPage}
        </main>
      </div>
    </div>
  );
}

function AppShell() {
  const { state, activeUser, allDemoUsers, setActiveUser } = useEvaluationStore();
  const [portalToken, setPortalToken] = useState(readPortalToken);
  const [mailbox, setMailbox] = useState<Mailbox | null>(null);

  useEffect(() => {
    const onPopState = () => setPortalToken(readPortalToken());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!portalToken) return;
    const link = state.accessLinks.find(({ token }) => token === portalToken);
    if (!link) return;
    const matchingUser = allDemoUsers.find((user) =>
      user.role === 'committee_member' && user.email.toLowerCase() === link.memberEmail.toLowerCase(),
    );
    if (matchingUser && matchingUser.id !== activeUser.id) setActiveUser(matchingUser);
  }, [portalToken, state.accessLinks, allDemoUsers, activeUser.id, setActiveUser]);

  const changePortalToken = (token: string | null) => {
    const url = new URL(window.location.href);
    if (token) url.searchParams.set('portal', token);
    else url.searchParams.delete('portal');
    window.history.replaceState({}, '', url);
    setPortalToken(token);
  };

  const openMailbox = (recipient?: string, emailId?: string) => setMailbox({ recipient, emailId });
  const closeMailbox = () => setMailbox(null);

  const selectDemoUser = (user: DemoUser) => {
    closeMailbox();
    setActiveUser(user);
    const activeLink = user.role === 'committee_member' && state.accessLinks.find((link) =>
      link.memberEmail.toLowerCase() === user.email.toLowerCase() && link.status === 'active',
    );
    changePortalToken(activeLink ? activeLink.token : null);
  };

  const openPortal = (token: string) => {
    closeMailbox();
    changePortalToken(token);
  };

  const openPortalFromEmail = (memberEmail: string, token: string) => {
    const member = allDemoUsers.find((user) =>
      user.role === 'committee_member' && user.email.toLowerCase() === memberEmail.toLowerCase(),
    );
    if (member) setActiveUser(member);
    openPortal(token);
  };

  const mailboxPage = mailbox && (
    <DemoMailboxPage initialRecipientEmail={mailbox.recipient} initialEmailId={mailbox.emailId}
      onCloseMailbox={closeMailbox} onOpenPortalFromEmail={openPortalFromEmail} />
  );

  if (portalToken !== null || activeUser.role === 'committee_member') {
    return (
      <div className="portal-shell">
        <Navbar pageTitle={mailbox ? 'Demo Mailbox' : 'Committee Portal'} onSelectDemoUser={selectDemoUser}
          isMailboxOpen={Boolean(mailbox)}
          onToggleMailbox={mailbox ? closeMailbox : () => openMailbox(activeUser.role === 'committee_member' ? activeUser.email : undefined)} />
        <div hidden={Boolean(mailbox)}>
          <ExternalPortalPage token={portalToken}
            memberEmailOverride={activeUser.role === 'committee_member' ? activeUser.email : undefined}
            onChangeToken={openPortal} onOpenMailbox={openMailbox} />
        </div>
        {mailboxPage && <main>{mailboxPage}</main>}
      </div>
    );
  }

  return (
    <Workspace key={activeUser.id} onSelectDemoUser={selectDemoUser}
      onOpenMailbox={openMailbox} onCloseMailbox={closeMailbox} mailboxPage={mailboxPage} />
  );
}

export function App() {
  return <EvaluationProvider><AppShell /></EvaluationProvider>;
}

export default App;

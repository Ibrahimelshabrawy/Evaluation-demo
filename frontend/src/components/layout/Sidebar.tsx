import { useEffect, useRef, useState } from 'react';
import {
  BarChart3, ClipboardList, FileText, RotateCcw, UserCheck, Users, X,
} from 'lucide-react';
import { useEvaluationStore } from '../../context/EvaluationContext';
import type { DemoUserRole } from '../../types';
import { Modal } from '../common/Modal';

const sections = [
  { id: 'evaluations', label: 'Evaluations', icon: ClipboardList },
  { id: 'committees', label: 'Committees', icon: Users },
  { id: 'materials', label: 'Materials', icon: FileText },
  { id: 'committee-approvals', label: 'Committee Approvals', icon: UserCheck },
  { id: 'results', label: 'Results', icon: BarChart3 },
] as const;

type Section = typeof sections[number];
export type SectionId = Section['id'];

export function getWorkspaceSections(role: DemoUserRole) {
  return sections.filter(({ id }) => {
    if (role === 'student') return id === 'materials' || id === 'results';
    if (role === 'committee_member') return false;
    if (id === 'materials') return role === 'doctor';
    return true;
  });
}

export function Sidebar({ sections, activeSection, counts, isMobileOpen, onCloseMobile, onNavigate, showReset }: {
  sections: Section[];
  activeSection?: SectionId;
  counts: Partial<Record<SectionId, number>>;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: () => void;
  showReset: boolean;
}) {
  const { activeUser, resetDemoData } = useEvaluationStore();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const close = closeButton.current;
    if (!isMobileOpen || !close?.getClientRects().length) return;
    const previousFocus = document.activeElement;
    close.focus();
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isMobileOpen]);

  return (
    <>
      {isMobileOpen && (
        <div className="sidebar-mobile-backdrop" aria-hidden="true" onClick={onCloseMobile} />
      )}
      <aside id="workspace-navigation" className={'app-sidebar' + (isMobileOpen ? ' mobile-open' : '')}
        onKeyDown={(event) => { if (event.key === 'Escape') onCloseMobile(); }}>
        <div className="sidebar-header">
          <div className="sidebar-logo-icon" aria-hidden="true">G</div>
          <div className="sidebar-brand-text">
            <span className="sidebar-title">Grouve</span>
            <span className="sidebar-subtitle">Academic Evaluations</span>
          </div>
          <button type="button" className="sidebar-mobile-close" ref={closeButton}
            onClick={onCloseMobile} aria-label="Close navigation menu">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {sections.map(({ id, label, icon: Icon }) => {
            const count = counts[id];
            return (
              <a key={id} href={'#' + id} className={'nav-link-btn' + (activeSection === id ? ' active' : '')}
                aria-current={activeSection === id ? 'page' : undefined} onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
                  onCloseMobile();
                  onNavigate();
                }}>
                <Icon size={17} aria-hidden="true" />
                <span>{label}</span>
                {count !== undefined && (
                  <span className={'nav-count-pill' + (count === 0 ? ' empty' : '')}
                    aria-label={count + (activeUser.role === 'student' ? ' requests to complete' : ' pending approvals')}>{count}</span>
                )}
              </a>
            );
          })}
        </nav>
        {showReset && (
          <div className="sidebar-footer">
            <button type="button" className="reset-demo-btn" onClick={() => setConfirmResetOpen(true)}>
              <RotateCcw size={14} aria-hidden="true" /> Reset Demo Data
            </button>
          </div>
        )}
      </aside>
      <Modal isOpen={confirmResetOpen} onClose={() => setConfirmResetOpen(false)} title="Reset Demo Data?"
        subtitle="Restores all sample teams, evaluations, committees, emails, and scores to their initial state." maxWidth="420px">
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmResetOpen(false)}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={() => {
            resetDemoData();
            setConfirmResetOpen(false);
            onCloseMobile();
          }}>Confirm Reset</button>
        </div>
      </Modal>
    </>
  );
}

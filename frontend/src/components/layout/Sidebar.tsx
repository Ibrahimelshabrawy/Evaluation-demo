import React, { useState } from 'react';
import {
  ClipboardList,
  UserCheck,
  LayoutDashboard,
  Send,
  BarChart3,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEvaluationStore } from '../../context/EvaluationContext';
import { Modal } from '../common/Modal';

export type NavTab =
  | 'overview'
  | 'evaluations'
  | 'committees'
  | 'assignments'
  | 'results';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { state, resetDemoData } = useEvaluationStore();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const readyToApproveCount = state.assignments.filter(
    (a) => a.status === 'ready_for_approval',
  ).length;

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    onCloseMobile();
  };

  return (
    <>
      {isMobileOpen && (
        <div className="sidebar-mobile-backdrop" onClick={onCloseMobile} />
      )}

      <aside className={`app-sidebar ${isMobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo-icon">G</div>
          <div className="sidebar-brand-text">
            <span className="sidebar-title">Grouve</span>
            <span className="sidebar-subtitle">Academic Evaluations</span>
          </div>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <button
            type="button"
            className={`nav-link-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => handleSelectTab('overview')}
          >
            <LayoutDashboard size={17} />
            <span>Overview</span>
          </button>

          <button
            type="button"
            className={`nav-link-btn ${activeTab === 'evaluations' ? 'active' : ''}`}
            onClick={() => handleSelectTab('evaluations')}
          >
            <ClipboardList size={17} />
            <span>Evaluations</span>
          </button>

          <button
            type="button"
            className={`nav-link-btn ${activeTab === 'committees' ? 'active' : ''}`}
            onClick={() => handleSelectTab('committees')}
          >
            <UserCheck size={17} />
            <span>Committees</span>
          </button>

          <button
            type="button"
            className={`nav-link-btn ${activeTab === 'assignments' ? 'active' : ''}`}
            onClick={() => handleSelectTab('assignments')}
          >
            <Send size={17} />
            <span>Committee Assignments</span>
          </button>

          <button
            type="button"
            className={`nav-link-btn ${activeTab === 'results' ? 'active' : ''}`}
            onClick={() => handleSelectTab('results')}
          >
            <BarChart3 size={17} />
            <span>Results</span>
            {readyToApproveCount > 0 && (
              <span className="nav-count-pill">{readyToApproveCount}</span>
            )}
          </button>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="reset-demo-btn"
            onClick={() => setConfirmResetOpen(true)}
            title="Restore initial sample evaluations, committees, emails, and scores"
          >
            <RotateCcw size={14} />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </aside>

      <Modal
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Reset Demo Data?"
        subtitle="Restores all sample teams, evaluations, committees, simulated emails, and scores to their initial state."
        maxWidth="420px"
      >
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setConfirmResetOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              resetDemoData();
              setConfirmResetOpen(false);
              onCloseMobile();
            }}
          >
            Confirm Reset
          </button>
        </div>
      </Modal>
    </>
  );
};

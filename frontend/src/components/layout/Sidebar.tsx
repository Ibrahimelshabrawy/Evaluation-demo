import React from 'react';
import {
  Users,
  ClipboardList,
  GraduationCap,
  Sparkles,
  PlusCircle,
} from 'lucide-react';

export type NavTab = 'teams' | 'evaluations';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  onOpenCreateEval: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  onOpenCreateEval,
}) => {
  return (
    <aside className="app-sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo-icon">
          <GraduationCap size={22} />
        </div>
        <div className="sidebar-brand-text">
          <span className="sidebar-title">EduBridge</span>
          <span className="sidebar-subtitle">Evaluation & Grades</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-section-title">Academic Management</div>

        <button
          className={`nav-link-btn ${activeTab === 'teams' ? 'active' : ''}`}
          onClick={() => setActiveTab('teams')}
        >
          <Users size={18} />
          <span>My Teams</span>
        </button>

        <button
          className={`nav-link-btn ${activeTab === 'evaluations' ? 'active' : ''}`}
          onClick={() => setActiveTab('evaluations')}
        >
          <ClipboardList size={18} />
          <span>Evaluation Criteria</span>
        </button>

        <div className="sidebar-divider" />

        <div className="sidebar-section-title">Quick Actions</div>
        <button className="quick-action-btn" onClick={onOpenCreateEval}>
          <PlusCircle size={16} />
          <span>New Evaluation</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <div className="doctor-badge-footer">
          <Sparkles size={15} />
          <div>
            <div className="doctor-title">Doctor Portal</div>
            <div className="doctor-sub">Graduation Projects 2026</div>
          </div>
        </div>
      </div>
    </aside>
  );
};

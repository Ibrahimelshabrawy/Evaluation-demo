import React from 'react';
import { Mail, Menu } from 'lucide-react';
import { DemoUserSwitcher } from './DemoUserSwitcher';
import { DemoUser } from '../../types';
import { useEvaluationStore } from '../../context/EvaluationContext';

interface NavbarProps {
  pageTitle: string;
  showMenuButton?: boolean;
  onToggleMobileMenu?: () => void;
  onSelectDemoUser: (user: DemoUser) => void;
  isMailboxOpen: boolean;
  onToggleMailbox: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  pageTitle,
  showMenuButton = false,
  onToggleMobileMenu,
  onSelectDemoUser,
  isMailboxOpen,
  onToggleMailbox,
}) => {
  const { state, activeUser } = useEvaluationStore();

  const unreadCount =
    activeUser.role === 'committee_member'
      ? state.emails.filter(
          (e) =>
            e.toEmail.toLowerCase() === activeUser.email.toLowerCase() &&
            !e.readByRecipient,
        ).length
      : state.emails.filter((e) => !e.readByRecipient).length;

  return (
    <header className="app-navbar">
      <div className="navbar-left">
        {showMenuButton && onToggleMobileMenu ? (
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onToggleMobileMenu}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
          </button>
        ) : (
          <span className="grouve-brand-mark">G</span>
        )}

        <div className="navbar-context">
          <span className="navbar-context-label">Grouve</span>
          <span className="navbar-context-sep">/</span>
          <span className="navbar-context-title">{pageTitle}</span>
        </div>
      </div>

      <div className="navbar-actions">
        <button
          type="button"
          className={`btn btn-sm ${isMailboxOpen ? 'btn-primary' : 'btn-secondary'}`}
          onClick={onToggleMailbox}
          title="Open Simulated Demo Mailbox"
        >
          <Mail size={14} />
          <span className="hide-xs">Demo Mailbox</span>
          {unreadCount > 0 && (
            <span className="header-badge-count">{unreadCount}</span>
          )}
        </button>

        <DemoUserSwitcher onSelectUser={onSelectDemoUser} />
      </div>
    </header>
  );
};

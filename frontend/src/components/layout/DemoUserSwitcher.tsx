import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, Check, UserCog } from 'lucide-react';
import { DemoUser } from '../../types';
import { useEvaluationStore } from '../../context/EvaluationContext';

interface DemoUserSwitcherProps {
  onSelectUser: (user: DemoUser) => void;
}

export const DemoUserSwitcher: React.FC<DemoUserSwitcherProps> = ({
  onSelectUser,
}) => {
  const { activeUser, allDemoUsers, state } = useEvaluationStore();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (containerRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
      setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allDemoUsers;
    return allDemoUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.roleLabel.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [allDemoUsers, query]);

  const doctors = filtered.filter((u) => u.role === 'doctor');
  const tas = filtered.filter((u) => u.role === 'ta');
  const students = filtered.filter((u) => u.role === 'student');
  const committeeMembers = filtered.filter((u) => u.role === 'committee_member');

  const committeeGroups = useMemo(() => {
    const groups = new Map<string, DemoUser[]>();
    committeeMembers.forEach((m) => {
      const key = m.committeeName || 'External Committee';
      const arr = groups.get(key) || [];
      arr.push(m);
      groups.set(key, arr);
    });
    return Array.from(groups.entries());
  }, [committeeMembers]);

  return (
    <div className="user-switcher-wrap" ref={containerRef}>
      <button
        type="button"
        className="user-switcher-trigger"
        ref={triggerRef}
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-label={`Switch demo user, currently ${activeUser.name}, ${activeUser.roleLabel}`}
        title="Demo User Switcher"
      >
        <span className="switcher-avatar">{activeUser.name.charAt(0)}</span>
        <span className="switcher-meta">
          <span className="switcher-name">{activeUser.name}</span>
          <span className="switcher-role">
            <span className={`role-dot role-${activeUser.role}`} />
            {activeUser.roleLabel}
          </span>
        </span>
        <ChevronDown size={14} className="switcher-chevron" />
      </button>

      {isOpen && (
        <div className="user-switcher-popover" role="dialog" aria-label="Demo User Switcher">
          <div className="switcher-popover-header">
            <div className="switcher-popover-title">
              <UserCog size={14} />
              <span>Demo User Switcher</span>
            </div>
          </div>

          <div className="switcher-search-box">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="switcher-search-input"
              placeholder="Search users"
              aria-label="Search by name, role, or committee"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>

          <div className="switcher-list-scroll">
            {doctors.length > 0 && (
              <div className="switcher-group">
                <div className="switcher-group-label">Doctors</div>
                {doctors.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className={`switcher-option ${activeUser.id === u.id ? 'selected' : ''}`}
                    onClick={() => {
                      onSelectUser(u);
                      setIsOpen(false);
                    }}
                  >
                    <span className="opt-avatar">{u.name.charAt(0)}</span>
                    <span className="opt-text">
                      <span className="opt-name">{u.name}</span>
                      <span className="opt-sub">{u.email}</span>
                    </span>
                    {activeUser.id === u.id && <Check size={14} className="opt-check" />}
                  </button>
                ))}
              </div>
            )}

            {committeeGroups.length > 0 && (
              <div className="switcher-group">
                <div className="switcher-group-label">External Committee Members</div>
                {committeeGroups.map(([commName, members]) => (
                  <div key={commName} className="switcher-subgroup">
                    <div className="switcher-subgroup-label">{commName}</div>
                    {members.map((u) => {
                      const unread = state.emails.filter(
                        (em) =>
                          em.toEmail.toLowerCase() === u.email.toLowerCase() &&
                          !em.readByRecipient,
                      ).length;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          className={`switcher-option ${activeUser.id === u.id ? 'selected' : ''}`}
                          onClick={() => {
                            onSelectUser(u);
                            setIsOpen(false);
                          }}
                        >
                          <span className="opt-avatar opt-external">
                            {u.name.replace(/^Dr\.\s*/i, '').charAt(0)}
                          </span>
                          <span className="opt-text">
                            <span className="opt-name">{u.name}</span>
                            <span className="opt-sub">{u.email}</span>
                          </span>
                          {unread > 0 && (
                            <span className="opt-unread-pill" title="Unread emails">
                              {unread}
                            </span>
                          )}
                          {activeUser.id === u.id && <Check size={14} className="opt-check" />}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {students.length > 0 && (
              <div className="switcher-group">
                <div className="switcher-group-label">Students</div>
                {students.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className={`switcher-option ${activeUser.id === u.id ? 'selected' : ''}`}
                    onClick={() => {
                      onSelectUser(u);
                      setIsOpen(false);
                    }}
                  >
                    <span className="opt-avatar opt-student">{u.name.charAt(0)}</span>
                    <span className="opt-text">
                      <span className="opt-name">{u.name}</span>
                      <span className="opt-sub">{u.roleLabel}</span>
                    </span>
                    {activeUser.id === u.id && <Check size={14} className="opt-check" />}
                  </button>
                ))}
              </div>
            )}

            {tas.length > 0 && (
              <div className="switcher-group">
                <div className="switcher-group-label">Teaching Assistants</div>
                {tas.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className={`switcher-option ${activeUser.id === u.id ? 'selected' : ''}`}
                    onClick={() => {
                      onSelectUser(u);
                      setIsOpen(false);
                    }}
                  >
                    <span className="opt-avatar">{u.name.charAt(0)}</span>
                    <span className="opt-text">
                      <span className="opt-name">{u.name}</span>
                      <span className="opt-sub">{u.email}</span>
                    </span>
                    {activeUser.id === u.id && <Check size={14} className="opt-check" />}
                  </button>
                ))}
              </div>
            )}

            {filtered.length === 0 && (
              <div className="switcher-empty">No matching users found.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

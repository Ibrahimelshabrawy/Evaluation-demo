import React from 'react';
import { Award, Bell, Search, UserCheck } from 'lucide-react';

export const Navbar: React.FC = () => {
  return (
    <header className="app-navbar">
      <div className="navbar-search">
        <Search size={16} className="search-icon" />
        <input
          type="text"
          placeholder="Search teams, students, or evaluations..."
          className="search-input"
          readOnly
        />
      </div>

      <div className="navbar-actions">
        <div className="system-pill">
          <Award size={14} />
          <span>EduBridge Academic System</span>
        </div>

        <button className="icon-btn" title="Notifications">
          <Bell size={18} />
        </button>

        <div className="user-profile-badge">
          <div className="user-avatar">
            <UserCheck size={18} />
          </div>
          <div className="user-info">
            <span className="user-name">Dr. Hazem El-Bakry</span>
            <span className="user-role">Supervising Professor</span>
          </div>
        </div>
      </div>
    </header>
  );
};

import React from 'react';
import { Team } from '../../types';
import {
  Users,
  UserCheck,
  ChevronRight,
  GraduationCap,
} from 'lucide-react';
import { Badge } from '../common/Badge';

interface TeamCardProps {
  team: Team;
  onSelect: (team: Team) => void;
}

export const TeamCard: React.FC<TeamCardProps> = ({ team, onSelect }) => {
  return (
    <div className="team-card" onClick={() => onSelect(team)}>
      <div className="team-card-header">
        <div className="team-avatar-icon">
          <GraduationCap size={22} />
        </div>
        <div>
          <h3 className="team-card-title">{team.name}</h3>
          <span className="team-card-count">
            <Users size={13} />
            {team.students.length} Students Enrolled
          </span>
        </div>
      </div>

      <div className="team-card-section">
        <div className="team-section-label">Supervising Doctors</div>
        <div className="supervisors-list">
          {team.supervisingDoctors.map((doc, i) => (
            <div key={i} className="supervisor-chip">
              <UserCheck size={12} />
              <span>{doc}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="team-card-section">
        <div className="team-section-label">Teaching Assistants</div>
        <div className="supervisors-list">
          {team.teachingAssistants.map((ta, i) => (
            <div key={i} className="supervisor-chip ta">
              <span>{ta}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="team-card-section">
        <div className="team-section-label">Team Members</div>
        <div className="students-preview">
          {team.students.slice(0, 3).map((s) => (
            <Badge key={s.id} variant="neutral">
              {s.name} ({s.studentId})
            </Badge>
          ))}
          {team.students.length > 3 && (
            <Badge variant="secondary">+{team.students.length - 3} more</Badge>
          )}
        </div>
      </div>

      <div className="team-card-footer">
        <button
          className="open-eval-btn"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(team);
          }}
        >
          <span>Open Evaluation Table</span>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

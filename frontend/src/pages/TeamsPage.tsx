import React, { useEffect, useState } from 'react';
import { Team } from '../types';
import { teamService } from '../api/teamService';
import { TeamCard } from '../components/teams/TeamCard';
import { Users, PlusCircle, RefreshCw, AlertCircle } from 'lucide-react';

interface TeamsPageProps {
  onSelectTeam: (team: Team) => void;
  onOpenCreateEval: () => void;
}

export const TeamsPage: React.FC<TeamsPageProps> = ({
  onSelectTeam,
  onOpenCreateEval,
}) => {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTeams = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await teamService.getTeams();
      setTeams(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load supervised teams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Supervised Teams</h1>
          <p className="page-description">
            Select a graduation project team below to review student details, enter dynamic evaluation grades, and export reports.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            className="btn btn-secondary"
            onClick={fetchTeams}
            title="Refresh teams list"
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          <button className="btn btn-primary" onClick={onOpenCreateEval}>
            <PlusCircle size={16} />
            <span>Create Evaluation</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <span>Loading teams and student data...</span>
        </div>
      ) : error ? (
        <div className="error-state">
          <AlertCircle size={32} />
          <p>{error}</p>
          <button className="btn btn-secondary mt-3" onClick={fetchTeams}>
            Try Again
          </button>
        </div>
      ) : teams.length === 0 ? (
        <div className="empty-state">
          <Users size={40} />
          <h3>No teams assigned yet</h3>
          <p>Teams assigned to you will appear here automatically.</p>
        </div>
      ) : (
        <div className="teams-grid">
          {teams.map((team) => (
            <TeamCard key={team.id} team={team} onSelect={onSelectTeam} />
          ))}
        </div>
      )}
    </div>
  );
};

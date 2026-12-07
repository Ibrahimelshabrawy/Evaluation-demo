import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { Team } from '../../types';

export function ResultsTeamSelect({
  teams,
  teamId,
  onSelect,
}: {
  teams: Team[];
  teamId?: string;
  onSelect: (id: string) => void;
}) {
  const labelId = useId();
  const valueId = useId();
  const pickerRef = useRef<HTMLDetailsElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const selected = teams.find((team) => team.id === teamId);
  const matches = teams.filter((team) => team.name.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    const closeFromOutside = (event: PointerEvent) => {
      const picker = pickerRef.current;
      if (picker?.open && event.target instanceof Node && !picker.contains(event.target)) {
        picker.open = false;
      }
    };
    document.addEventListener('pointerdown', closeFromOutside);
    return () => document.removeEventListener('pointerdown', closeFromOutside);
  }, []);

  const pickTeam = (id: string) => {
    if (pickerRef.current) pickerRef.current.open = false;
    triggerRef.current?.focus();
    onSelect(id);
  };

  return (
    <div className="results-field results-team-field">
      <span className="form-label" id={labelId}>Team</span>
      <details ref={pickerRef} className="results-team-picker" onToggle={(event) => {
        if (event.currentTarget.open) inputRef.current?.focus();
        else setQuery('');
      }} onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }} onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.open = false;
          triggerRef.current?.focus();
        }
      }}>
        <summary className="form-input" ref={triggerRef} aria-labelledby={labelId + ' ' + valueId}>
          <span id={valueId}>{selected?.name ?? 'No teams available'}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </summary>
        <div className="results-team-menu">
          <div className="field-with-icon">
            <Search size={15} aria-hidden="true" />
            <input ref={inputRef} type="search" className="form-input" value={query}
              placeholder="Search teams" aria-label="Search teams" onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                if (matches[0]) pickTeam(matches[0].id);
              }} />
          </div>
          {matches.length === 0 ? <p className="compact-empty">No matching teams.</p> : (
            <ul className="results-team-options">
              {matches.map((team) => (
                <li key={team.id}>
                  <button type="button" aria-pressed={team.id === teamId} onClick={() => pickTeam(team.id)}>
                    {team.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </div>
  );
}

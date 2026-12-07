import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { MaterialFiles } from '../components/evaluation/MaterialFileActions';
import { useEvaluationStore } from '../context/EvaluationContext';
import type { MaterialRequest, MaterialSubmission } from '../types';
import { formatMaterialDeadline, materialStatusLabels, materialToday } from '../utils/materialRequests';

function CreateMaterialRequest({ onClose, onSent }: {
  onClose: () => void;
  onSent: (request: MaterialRequest) => void;
}) {
  const { state, createMaterialRequest } = useEvaluationStore();
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [extensions, setExtensions] = useState('');
  const [deadline, setDeadline] = useState('');
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const allSelected = state.teams.every(({ id }) => teamIds.includes(id));

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      onSent(createMaterialRequest({
        title,
        instructions,
        deadline,
        teamIds,
        extensions: extensions.split(/[\s,]+/).filter(Boolean),
      }));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not send the request.');
    }
  };

  return (
    <Modal isOpen title="New Material Request" maxWidth="620px" onClose={onClose}>
      <form className="eval-form" onSubmit={send}>
        {error && <p className="form-error-alert" role="alert">{error}</p>}
        <label className="form-group">
          <span className="form-label">Material name</span>
          <input className="form-input" value={title} required data-dialog-initial-focus
            onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label className="form-group">
          <span className="form-label">Instructions</span>
          <textarea className="form-input" rows={3} value={instructions} required
            onChange={(event) => setInstructions(event.target.value)} />
        </label>
        <div className="form-row-2">
          <label className="form-group">
            <span className="form-label">Required file type</span>
            <input className="form-input" value={extensions} placeholder=".pdf or .pdf, .docx" required
              onChange={(event) => setExtensions(event.target.value)} />
          </label>
          <label className="form-group">
            <span className="form-label">Submission deadline</span>
            <input className="form-input" type="date" min={materialToday()} value={deadline} required
              onChange={(event) => setDeadline(event.target.value)} />
          </label>
        </div>
        <fieldset className="material-request-fields">
          <legend className="form-label">Send to</legend>
          <label className="check-item-row">
            <input type="checkbox" checked={allSelected} onChange={(event) =>
              setTeamIds(event.target.checked ? state.teams.map(({ id }) => id) : [])} />
            <strong>All teams</strong>
            <span className="tiny-hint">{teamIds.length} selected</span>
          </label>
          <div className="team-choice-list material-request-team-list">
            {state.teams.map(({ id, name }) => (
              <label className="check-item-row" key={id}>
                <input type="checkbox" checked={teamIds.includes(id)} onChange={(event) => {
                  const checked = event.target.checked;
                  setTeamIds((previous) => checked ? [...previous, id] : previous.filter((teamId) => teamId !== id));
                }} />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={!teamIds.length}>Send Request</button>
        </div>
      </form>
    </Modal>
  );
}

function SubmissionReview({ submission, teamName, onReviewed }: {
  submission: MaterialSubmission;
  teamName: string;
  onReviewed: (message: string) => void;
}) {
  const { reviewTeamMaterials } = useEvaluationStore();
  const [requesting, setRequesting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const allFilesAvailable = submission.items.length > 0 && submission.items.every(({ file }) => file);

  const review = (decision: 'approve' | 'request_changes') => {
    try {
      reviewTeamMaterials(submission.id, decision, feedback);
      setRequesting(false);
      setError('');
      onReviewed(decision === 'approve' ? 'Approved materials for ' + teamName + '.' : 'Requested changes from ' + teamName + '.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not review the submission.');
    }
  };

  return (
    <div className="workspace-section">
      <MaterialFiles submission={submission} />
      {submission.feedback && (
        <div className="material-feedback">
          <strong>Feedback to team</strong>
          <p>{submission.feedback}</p>
        </div>
      )}
      {error && <p role="alert" className="form-error-alert">{error}</p>}
      {submission.status === 'pending_approval' && (requesting ? (
        <form className="eval-form workspace-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          review('request_changes');
        }}>
          <label className="form-group">
            <span className="form-label">Feedback for {teamName}</span>
            <textarea className="form-input" rows={3} required autoFocus value={feedback}
              onChange={(event) => setFeedback(event.target.value)} />
          </label>
          <div className="row-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRequesting(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!feedback.trim()}>Send Feedback</button>
          </div>
        </form>
      ) : (
        <div className="row-actions">
          <button type="button" className="btn btn-primary btn-sm" disabled={!allFilesAvailable}
            onClick={() => review('approve')}>Approve</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            setFeedback('');
            setError('');
            setRequesting(true);
          }}>Request Changes</button>
        </div>
      ))}
    </div>
  );
}

export function MaterialsPage({ requestId }: { requestId: string }) {
  const { state, activeUser, getMaterialSubmission } = useEvaluationStore();
  const [composing, setComposing] = useState(false);
  const [awaitingOnly, setAwaitingOnly] = useState(false);
  const [notice, setNotice] = useState<{ requestId: string; message: string }>();
  if (activeUser.role !== 'doctor') return null;

  const requests = state.materialRequests.map((request) => {
    const teams = request.teamIds.map((id) => ({
      id,
      name: state.teams.find((team) => team.id === id)?.name ?? id,
      submission: getMaterialSubmission(id, request.id),
    }));
    return {
      request,
      teams,
      submitted: teams.filter(({ submission }) => submission && submission.status !== 'not_submitted').length,
      approved: teams.filter(({ submission }) => submission?.status === 'approved').length,
      awaitingReview: teams.filter(({ submission }) => submission?.status === 'pending_approval').length,
    };
  });
  const selected = requests.find(({ request }) => request.id === requestId);
  const visibleRequests = awaitingOnly ? requests.filter(({ awaitingReview }) => awaitingReview > 0) : requests;
  const visibleTeams = selected?.teams.filter(({ submission }) => !awaitingOnly || submission?.status === 'pending_approval');
  const today = materialToday();

  return (
    <div className="page-container">
      {selected && <a className="back-link-btn mb-3" href="#materials"><ArrowLeft size={15} aria-hidden="true" /> All materials</a>}
      <div className="page-header">
        <div>
          <h1 className="page-title">{selected?.request.title ?? 'Materials'}</h1>
          {selected ? (
            <p className="page-description">
              {selected.request.deadline
                ? <>Due <time dateTime={selected.request.deadline}>{formatMaterialDeadline(selected.request.deadline)}</time></>
                : 'No deadline set'}
              {' · '}{selected.submitted}/{selected.teams.length} submitted · {selected.approved} approved
            </p>
          ) : <p className="page-description">Request files from teams, track submissions, and review them here.</p>}
        </div>
        {!selected && (
          <button type="button" className="btn btn-primary" disabled={!state.teams.length} onClick={() => setComposing(true)}>
            <Plus size={16} aria-hidden="true" /> New Material Request
          </button>
        )}
      </div>
      {selected && (
        <div className="workspace-section mb-3">
          {selected.request.instructions && <p className="material-request-instructions">{selected.request.instructions}</p>}
          <p className="tiny-hint">
            {selected.request.items.map(({ label, extensions }) => label + (extensions?.length ? ' (' + extensions.join(', ') + ')' : '')).join(' · ')}
          </p>
        </div>
      )}
      {notice && (!selected || notice.requestId === requestId) && (
        <p className="form-success-alert mb-3" role="status">{notice.message}</p>
      )}
      {requests.length > 0 && (
        <label className="material-review-filter">
          <input type="checkbox" checked={awaitingOnly} onChange={(event) => setAwaitingOnly(event.target.checked)} />
          Awaiting review only
        </label>
      )}
      {selected ? (
        visibleTeams?.length ? (
          <ul className="material-team-list structured-list" aria-label="Assigned teams" key={selected.request.id}>
            {visibleTeams.map(({ id, name, submission }) => (
              <li key={id}>
                {submission && submission.status !== 'not_submitted' ? (
                  <details name="material-team-submissions">
                    <summary>
                      <span>{name}</span>
                      <Badge>{materialStatusLabels[submission.status]}</Badge>
                    </summary>
                    <SubmissionReview key={submission.id} submission={submission} teamName={name}
                      onReviewed={(message) => setNotice({ requestId, message })} />
                  </details>
                ) : (
                  <div className="material-team-empty">
                    <strong>{name}</strong>
                    <div className="row-actions">
                      {selected.request.deadline && selected.request.deadline < today && <span className="tiny-hint">Overdue</span>}
                      <Badge>{materialStatusLabels.not_submitted}</Badge>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="compact-empty">{awaitingOnly ? 'No submissions awaiting review.' : 'No teams assigned.'}</p>
      ) : visibleRequests.length ? (
        <ul className="structured-list" aria-label="Material requests">
          {visibleRequests.map(({ request, teams, submitted, approved, awaitingReview }) => (
            <li className="structured-list-row" key={request.id}>
              <div className="row-main">
                <a className="catalog-open" href={'#materials/' + encodeURIComponent(request.id)}>
                  {request.title} <ArrowRight size={14} aria-hidden="true" />
                </a>
                <p className="row-sub-line">
                  {request.deadline ? <>Due <time dateTime={request.deadline}>{formatMaterialDeadline(request.deadline)}</time></> : 'No deadline set'}
                  {' · '}{submitted}/{teams.length} submitted · {approved} approved
                </p>
              </div>
              {awaitingReview > 0 && <Badge>{awaitingReview} awaiting review</Badge>}
            </li>
          ))}
        </ul>
      ) : <p className="compact-empty">{awaitingOnly ? 'No submissions awaiting review.' : 'No material requests yet.'}</p>}
      {composing && (
        <CreateMaterialRequest onClose={() => setComposing(false)} onSent={(request) => {
          setComposing(false);
          setAwaitingOnly(false);
          setNotice({
            requestId: request.id,
            message: 'Request sent to ' + request.teamIds.length + (request.teamIds.length === 1 ? ' team.' : ' teams.'),
          });
          window.location.hash = 'materials/' + encodeURIComponent(request.id);
        }} />
      )}
    </div>
  );
}

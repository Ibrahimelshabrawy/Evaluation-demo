import { useState, type FormEvent } from 'react';
import type { MaterialRequest, MaterialSubmission } from '../../types';
import { useEvaluationStore } from '../../context/EvaluationContext';
import { formatMaterialDeadline, materialStatusLabels, materialToday } from '../../utils/materialRequests';
import { MaterialFiles } from './MaterialFileActions';

function MaterialSubmissionForm({ teamId, request, submission }: {
  teamId: string;
  request: MaterialRequest;
  submission?: MaterialSubmission;
}) {
  const { submitTeamMaterials } = useEvaluationStore();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const status = submission?.status ?? 'not_submitted';
  const canSubmit = status === 'not_submitted' || status === 'changes_requested';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const files: Record<string, File> = {};
    for (const { id } of request.items) {
      const file = form.get(id);
      if (file instanceof File) files[id] = file;
    }
    setSubmitting(true);
    setError('');
    try {
      await submitTeamMaterials(teamId, request.id, files);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not upload materials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="workspace-section workspace-form">
      {request.instructions && <p className="material-request-instructions">{request.instructions}</p>}
      <ul className="material-file-list" aria-label="Required file types">
        {request.items.map(({ id, label, extensions }) => (
          <li key={id}>{label} · {extensions?.length ? extensions.join(', ') : 'Any file type'}</li>
        ))}
      </ul>
      {submission?.feedback && (
        <div className="material-feedback">
          <strong>Doctor feedback</strong>
          <p>{submission.feedback}</p>
        </div>
      )}
      {submission && status !== 'not_submitted' && (
        <div>
          <h3 className="panel-title">Submitted files</h3>
          <MaterialFiles submission={submission} />
        </div>
      )}
      {canSubmit && (
        <form className="eval-form" onSubmit={submit}>
          {request.items.map(({ id, label, extensions }) => (
            <label className="form-group" key={id}>
              <span className="form-label">Upload {label}</span>
              <input type="file" className="form-input" name={id} accept={extensions?.join(',')} required disabled={submitting} />
            </label>
          ))}
          {error && <p className="form-error-alert" role="alert">{error}</p>}
          <div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Uploading…' : status === 'changes_requested' ? 'Resubmit Materials' : 'Submit for Team'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function StudentMaterials({ teamId }: { teamId: string }) {
  const { state, getMaterialSubmission } = useEvaluationStore();
  const requests = state.materialRequests.filter(({ teamIds }) => teamIds.includes(teamId));
  const today = materialToday();
  if (!requests.length) return <p className="compact-empty">No materials have been requested from your team.</p>;

  return (
    <section aria-label="Materials requested from your team">
      <p className="tiny-hint mb-3">Any team member can upload files for the team.</p>
      {requests.map((request) => {
        const submission = getMaterialSubmission(teamId, request.id);
        const status = submission?.status ?? 'not_submitted';
        return (
          <details className="material-request-tracking workspace-disclosure" name="student-material-request" key={request.id}>
            <summary>
              <strong>{request.title}</strong>
              <span className="row-sub-line">
                {materialStatusLabels[status]} · {request.deadline
                  ? <>Due <time dateTime={request.deadline}>{formatMaterialDeadline(request.deadline)}</time></> : 'No deadline set'}
                {status === 'not_submitted' && request.deadline && request.deadline < today && ' · Overdue'}
              </span>
            </summary>
            <MaterialSubmissionForm key={submission?.id ?? request.id} teamId={teamId} request={request} submission={submission} />
          </details>
        );
      })}
    </section>
  );
}

import type { MaterialRequest, MaterialStatus, MaterialSubmission } from '../types';

export const materialStatusLabels: Record<MaterialStatus, string> = {
  not_submitted: 'Not Submitted',
  pending_approval: 'Submitted',
  approved: 'Approved',
  changes_requested: 'Changes Requested',
};

export const materialToday = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());

export function formatMaterialDeadline(deadline: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(deadline + 'T00:00:00Z'));
}

type StoredSubmission = Omit<MaterialSubmission, 'requestId'> & {
  requestId?: string;
  evaluationId?: string;
};

export function restoreMaterials(
  requests: MaterialRequest[] = [],
  submissions: StoredSubmission[] = [],
) {
  const materialRequests = [...requests];
  const requestIds = new Set(requests.map(({ id }) => id));
  const materials = submissions.flatMap(({ evaluationId, ...submission }) => {
    if (submission.requestId && requestIds.has(submission.requestId)) {
      return [{ ...submission, requestId: submission.requestId }];
    }
    if (submission.status === 'not_submitted') return [];

    // Keep the original submission ID so earlier uploaded files remain accessible.
    const requestId = 'legacy-' + submission.id;
    materialRequests.push({
      id: requestId,
      evaluationId,
      title: submission.items.length === 1 ? submission.items[0].label : 'Project materials',
      instructions: '',
      teamIds: [submission.teamId],
      items: submission.items.map(({ file, ...item }) => item),
    });
    return [{ ...submission, requestId }];
  });

  return { materialRequests, materials };
}

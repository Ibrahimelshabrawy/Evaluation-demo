import { useState } from 'react';
import { useEvaluationStore } from '../../context/EvaluationContext';
import type { CommitteeAssignment } from '../../types';

export function CommitteeInvitations({
  assignment,
  onOpenEmail,
}: {
  assignment: CommitteeAssignment;
  onOpenEmail: (recipient: string, emailId?: string) => void;
}) {
  const { state, resendInvitationEmail, expireAccessLink, revokeAccessLink, reissueAccessLink } = useEvaluationStore();
  const [notice, setNotice] = useState<{ message: string; fails?: boolean } | null>(null);

  const run = async (action: () => unknown, message: string) => {
    try {
      await action();
      setNotice({ message });
    } catch (error) {
      setNotice({ message: error instanceof Error ? error.message : 'Invitation action failed.', fails: true });
    }
  };

  return (
    <details className="committee-invitations">
      <summary>Invitations</summary>
      <ul className="structured-list">
        {assignment.assignedMembers.map((member) => {
          const email = member.email.toLowerCase();
          const link = state.accessLinks.find((item) =>
            item.assignmentId === assignment.id && item.memberEmail.toLowerCase() === email);
          const latestEmail = state.emails.find((item) =>
            item.assignmentId === assignment.id && item.toEmail.toLowerCase() === email);

          return (
            <li key={member.id} className="structured-list-row">
              <div className="row-main">
                <strong>{member.name}</strong>
                <span className="tiny-hint">{link ? 'Link ' + link.status : 'No link'}</span>
              </div>
              <div className="link-action-buttons">
                <button type="button" className="btn btn-secondary btn-sm"
                  onClick={() => onOpenEmail(member.email, latestEmail?.id)}>Open Email</button>
                {link && (
                  <>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => run(() => {
                      const url = new URL(window.location.pathname, window.location.origin);
                      url.searchParams.set('portal', link.token);
                      return navigator.clipboard.writeText(url.href);
                    }, 'Copied link for ' + member.name + '.')}>Copy Link</button>
                    {link.status !== 'revoked' && (
                      <button type="button" className="btn btn-secondary btn-sm"
                        onClick={() => run(() => resendInvitationEmail(assignment.id, member.email),
                          'Resent invitation to ' + member.name + '.')}>Resend</button>
                    )}
                    {link.status === 'active' ? (
                      <>
                        <button type="button" className="btn btn-secondary btn-sm"
                          onClick={() => run(() => expireAccessLink(link.id), 'Expired link for ' + member.name + '.')}>
                          Simulate Expiry
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm"
                          onClick={() => run(() => revokeAccessLink(link.id), 'Revoked access for ' + member.name + '.')}>
                          Revoke Access
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-sm"
                        onClick={() => run(() => reissueAccessLink(link.id), 'Reissued link for ' + member.name + '.')}>
                        Reissue Link
                      </button>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {notice && <p className="tiny-hint" role={notice.fails ? 'alert' : 'status'}>{notice.message}</p>}
    </details>
  );
}

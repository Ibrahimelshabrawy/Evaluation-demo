import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Send,
  Inbox,
  ArrowLeft,
  ExternalLink,
  Copy,
  Check,
  Clock,
  Calendar,
  Users,
  ShieldAlert,
} from 'lucide-react';
import { useEvaluationStore } from '../context/EvaluationContext';
import { SimulatedEmail } from '../types';

interface DemoMailboxPageProps {
  initialRecipientEmail?: string;
  initialFolder?: 'inbox' | 'sent';
  initialEmailId?: string;
  onCloseMailbox: () => void;
  onOpenPortalFromEmail: (memberEmail: string, token: string) => void;
}

export const DemoMailboxPage: React.FC<DemoMailboxPageProps> = ({
  initialRecipientEmail,
  initialFolder = 'inbox',
  initialEmailId,
  onCloseMailbox,
  onOpenPortalFromEmail,
}) => {
  const { state, activeUser, markEmailRead } = useEvaluationStore();

  const recipientOptions = useMemo(() => {
    const map = new Map<string, { name: string; email: string; committeeName: string }>();
    state.committees.forEach((comm) => {
      comm.members.forEach((m) => {
        if (!map.has(m.email.toLowerCase())) {
          map.set(m.email.toLowerCase(), {
            name: m.name,
            email: m.email,
            committeeName: comm.name,
          });
        }
      });
    });
    state.emails.forEach((em) => {
      if (!map.has(em.toEmail.toLowerCase())) {
        map.set(em.toEmail.toLowerCase(), {
          name: em.toName,
          email: em.toEmail,
          committeeName: em.committeeName,
        });
      }
    });
    return Array.from(map.values());
  }, [state.committees, state.emails]);

  const [folder, setFolder] = useState<'inbox' | 'sent'>(initialFolder);
  const [selectedRecipient, setSelectedRecipient] = useState<string>('');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(
    initialEmailId || null,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setFolder(initialFolder);
    if (initialRecipientEmail) {
      setSelectedRecipient(initialRecipientEmail);
    } else if (activeUser.role === 'committee_member') {
      setSelectedRecipient(activeUser.email);
    } else if (recipientOptions.length > 0) {
      const withUnread = recipientOptions.find((r) =>
        state.emails.some(
          (em) => em.toEmail.toLowerCase() === r.email.toLowerCase() && !em.readByRecipient,
        ),
      );
      setSelectedRecipient((withUnread || recipientOptions[0]).email);
    }
    setSelectedEmailId(initialEmailId || null);
  }, [
    initialRecipientEmail,
    initialFolder,
    initialEmailId,
    activeUser,
    recipientOptions,
    state.emails,
  ]);

  const visibleEmails = useMemo(() => {
    const sorted = [...state.emails].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    if (folder === 'sent') return sorted;
    if (!selectedRecipient) return [];
    return sorted.filter(
      (em) => em.toEmail.toLowerCase() === selectedRecipient.toLowerCase(),
    );
  }, [state.emails, folder, selectedRecipient]);

  const activeEmail: SimulatedEmail | null = useMemo(() => {
    if (visibleEmails.length === 0) return null;
    return visibleEmails.find((em) => em.id === selectedEmailId) || visibleEmails[0];
  }, [visibleEmails, selectedEmailId]);

  useEffect(() => {
    if (folder === 'inbox' && activeEmail && !activeEmail.readByRecipient) {
      markEmailRead(activeEmail.id);
    }
  }, [folder, activeEmail, markEmailRead]);

  const totalUnreadAll = state.emails.filter((e) => !e.readByRecipient).length;

  const getMagicLinkStatus = (token: string) => {
    const link = state.accessLinks.find((l) => l.token === token);
    return link?.status || 'active';
  };

  const buildMagicLinkUrl = (token: string) => {
    if (typeof window === 'undefined') return `?portal=${token}`;
    return `${window.location.origin}${window.location.pathname}?portal=${token}`;
  };

  const handleCopyLink = async (email: SimulatedEmail) => {
    try {
      await navigator.clipboard.writeText(buildMagicLinkUrl(email.magicToken));
    } catch {
      // ignore
    }
    setCopiedId(email.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <button type="button" className="back-link-btn mb-2" onClick={onCloseMailbox}>
            <ArrowLeft size={15} />
            <span>Back to Workspace</span>
          </button>
          <h1 className="page-title">Demo Mailbox</h1>
          <p className="page-description">
            Simulated email client for committee invitations, sent messages, and Magic Link access.
          </p>
        </div>

        <div className="mailbox-controls">
          <div className="mailbox-folder-tabs">
            <button
              type="button"
              className={`mailbox-tab ${folder === 'inbox' ? 'active' : ''}`}
              onClick={() => {
                setFolder('inbox');
                setSelectedEmailId(null);
              }}
            >
              <Inbox size={14} />
              <span>Recipient Inbox</span>
              {totalUnreadAll > 0 && (
                <span className="mailbox-count-pill">{totalUnreadAll}</span>
              )}
            </button>
            <button
              type="button"
              className={`mailbox-tab ${folder === 'sent' ? 'active' : ''}`}
              onClick={() => {
                setFolder('sent');
                setSelectedEmailId(null);
              }}
            >
              <Send size={14} />
              <span>Sent ({state.emails.length})</span>
            </button>
          </div>

          {folder === 'inbox' && (
            <select
              className="form-select mailbox-recipient-select"
              value={selectedRecipient}
              onChange={(e) => {
                setSelectedRecipient(e.target.value);
                setSelectedEmailId(null);
              }}
              aria-label="Switch recipient inbox"
            >
              {recipientOptions.map((r) => {
                const unread = state.emails.filter(
                  (em) =>
                    em.toEmail.toLowerCase() === r.email.toLowerCase() &&
                    !em.readByRecipient,
                ).length;
                return (
                  <option key={r.email} value={r.email}>
                    {r.name} ({r.committeeName}){unread > 0 ? ` — ${unread} unread` : ''}
                  </option>
                );
              })}
            </select>
          )}
        </div>
      </div>

      <div className="mailbox-workspace-card">
        <div className="mailbox-body">
          <div className="mailbox-list-pane">
            {visibleEmails.length === 0 ? (
              <div className="mailbox-empty-list">
                <Inbox size={26} />
                <p>No emails in this {folder === 'inbox' ? 'inbox' : 'sent folder'}.</p>
              </div>
            ) : (
              visibleEmails.map((em) => {
                const isSelected = activeEmail?.id === em.id;
                const isUnread = folder === 'inbox' && !em.readByRecipient;
                return (
                  <button
                    key={em.id}
                    type="button"
                    className={`mailbox-list-item ${isSelected ? 'selected' : ''} ${isUnread ? 'unread' : ''}`}
                    onClick={() => {
                      setSelectedEmailId(em.id);
                      if (folder === 'inbox' && !em.readByRecipient) {
                        markEmailRead(em.id);
                      }
                    }}
                  >
                    <div className="mail-item-top">
                      <span className="mail-item-sender">
                        {isUnread && <span className="unread-dot" />}
                        {folder === 'sent' ? `To: ${em.toName}` : em.fromName}
                      </span>
                      <span className="mail-item-time">
                        {new Date(em.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="mail-item-subject">{em.subject}</div>
                    <div className="mail-item-preview">
                      {em.committeeName} • {em.teamName}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="mailbox-detail-pane">
            {!activeEmail ? (
              <div className="mailbox-empty-detail">
                <Mail size={30} />
                <p>Select an email to inspect its message and Magic Link.</p>
              </div>
            ) : (
              <div className="email-message-view">
                <div className="email-headers-block">
                  <div className="email-brand-strip">
                    <span className="grouve-wordmark">GROUVE</span>
                    <span className="email-kind-tag">
                      {activeEmail.kind === 'replacement_link'
                        ? 'Replacement Magic Link'
                        : activeEmail.kind === 'resend'
                          ? 'Invitation Reminder'
                          : 'Committee Invitation'}
                    </span>
                  </div>
                  <h2 className="email-subject-heading">{activeEmail.subject}</h2>
                  <div className="email-meta-grid">
                    <div>
                      <span className="meta-k">From:</span>{' '}
                      <span className="meta-v">
                        {activeEmail.fromName} &lt;{activeEmail.fromEmail}&gt;
                      </span>
                    </div>
                    <div>
                      <span className="meta-k">To:</span>{' '}
                      <span className="meta-v">
                        {activeEmail.toName} &lt;{activeEmail.toEmail}&gt;
                      </span>
                    </div>
                    <div>
                      <span className="meta-k">Sent:</span>{' '}
                      <span className="meta-v">
                        {new Date(activeEmail.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="email-content-card">
                  <p className="email-greeting">Hello {activeEmail.toName},</p>
                  <p className="email-body-copy">{activeEmail.explanation}</p>

                  <div className="email-assignment-summary">
                    <div className="summary-kv">
                      <Users size={14} />
                      <span>
                        <strong>Committee:</strong> {activeEmail.committeeName}
                      </span>
                    </div>
                    <div className="summary-kv">
                      <Mail size={14} />
                      <span>
                        <strong>Evaluation:</strong> {activeEmail.evaluationName}
                      </span>
                    </div>
                    <div className="summary-kv">
                      <Users size={14} />
                      <span>
                        <strong>Team &amp; Students:</strong> {activeEmail.teamName} (
                        {activeEmail.studentNames.join(', ')})
                      </span>
                    </div>
                    {activeEmail.deadline && (
                      <div className="summary-kv">
                        <Calendar size={14} />
                        <span>
                          <strong>Deadline:</strong> {activeEmail.deadline}
                        </span>
                      </div>
                    )}
                  </div>

                  {(() => {
                    const linkStatus = getMagicLinkStatus(activeEmail.magicToken);
                    return (
                      <div className="email-cta-area">
                        {linkStatus === 'expired' && (
                          <div className="inline-warning-note">
                            <Clock size={14} />
                            <span>
                              This Magic Link has expired. Opening it lets the member request a replacement link.
                            </span>
                          </div>
                        )}
                        {linkStatus === 'revoked' && (
                          <div className="form-error-alert">
                            <ShieldAlert size={16} />
                            <span>This Magic Link has been revoked by the supervising doctor.</span>
                          </div>
                        )}

                        <div className="email-cta-buttons">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() =>
                              onOpenPortalFromEmail(activeEmail.toEmail, activeEmail.magicToken)
                            }
                          >
                            <ExternalLink size={15} />
                            <span>Open Evaluation Portal</span>
                          </button>

                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => handleCopyLink(activeEmail)}
                          >
                            {copiedId === activeEmail.id ? <Check size={14} /> : <Copy size={14} />}
                            <span>
                              {copiedId === activeEmail.id ? 'Copied' : 'Copy Magic Link'}
                            </span>
                          </button>
                        </div>

                        <div className="magic-link-url-box">
                          <span className="magic-url-label">Magic Link:</span>
                          <code className="magic-url-code">
                            {buildMagicLinkUrl(activeEmail.magicToken)}
                          </code>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

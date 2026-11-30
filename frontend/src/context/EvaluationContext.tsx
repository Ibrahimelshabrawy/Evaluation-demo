import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ApprovalHistoryEntry,
  Committee,
  CommitteeAssignment,
  CommitteeMember,
  CreateEvaluationPayload,
  CriterionOwner,
  DemoStoreState,
  DemoUser,
  Evaluation,
  MaterialReadiness,
  MemberAccessLink,
  MemberSubmission,
  ScoreEntry,
  SimulatedEmail,
  Team,
  TeamEvaluationResponse,
} from '../types';
import { createInitialDemoState } from '../data/demoSeed';
import {
  calculateAssignmentAverages,
  findAssignmentOverlap,
  getAssignmentProgress,
  isValidEmail,
  resolveCriterionOwner,
  validateEvaluationCriteriaSum,
  validateMemberFormScores,
} from '../utils/committeeCalculations';

const STORAGE_KEY = 'grouve_evaluation_demo_v2';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function generateToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function normalizeEvaluationsWithOwners(
  evaluations: Evaluation[],
  criterionOwners: Record<string, CriterionOwner>,
): Evaluation[] {
  return evaluations.map((ev) => {
    const criteria = [...ev.criteria]
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        ...c,
        owner: resolveCriterionOwner(c, criterionOwners),
      }));
    const sumMax = criteria.reduce((sum, c) => sum + c.maxScore, 0);
    return {
      ...ev,
      maxTotalScore: ev.maxTotalScore ?? sumMax,
      criteria,
    };
  });
}

function loadInitialState(): DemoStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStoreState;
      if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.evaluations)) {
        const owners = parsed.criterionOwners || {};
        return {
          ...createInitialDemoState(),
          ...parsed,
          criterionOwners: owners,
          memberDrafts: parsed.memberDrafts || {},
          emails: parsed.emails || [],
          evaluations: normalizeEvaluationsWithOwners(parsed.evaluations, owners),
        };
      }
    }
  } catch {
    // Fallback to clean seed if localStorage is malformed
  }
  return createInitialDemoState();
}

export interface CreateAssignmentInput {
  evaluationId: string;
  teamId: string;
  studentIds: string[];
  criterionIds: string[];
  committeeId: string;
  deadline?: string;
  createdBy?: string;
}

export interface RequestLinkResult {
  ok: boolean;
  message: string;
  newToken?: string;
  memberName?: string;
}

interface EvaluationContextValue {
  state: DemoStoreState;
  backendConnected: boolean;
  activeUser: DemoUser;
  allDemoUsers: DemoUser[];
  setActiveUser: (user: DemoUser) => void;
  getTeamEvaluation: (teamId: string, evaluationId: string) => TeamEvaluationResponse | null;
  saveDoctorScores: (teamId: string, evaluationId: string, entries: ScoreEntry[]) => Promise<void>;
  createEvaluation: (payload: CreateEvaluationPayload) => Promise<Evaluation>;
  updateEvaluation: (evaluationId: string, payload: CreateEvaluationPayload) => Promise<Evaluation>;
  downloadEvaluationExport: (teamId: string, evaluationId: string) => Promise<void>;
  createCommittee: (name: string, members: Array<{ name: string; email: string }>) => Committee;
  updateCommittee: (
    committeeId: string,
    name: string,
    members: Array<{ id?: string; name: string; email: string }>,
  ) => Committee;
  getTeamMaterials: (teamId: string, evaluationId: string) => MaterialReadiness;
  submitTeamMaterials: (teamId: string, evaluationId: string, submittedBy?: string) => void;
  approveTeamMaterials: (teamId: string, evaluationId: string) => void;
  revokeTeamMaterialsApproval: (teamId: string, evaluationId: string) => void;
  createCommitteeAssignment: (input: CreateAssignmentInput) => {
    assignment: CommitteeAssignment;
    links: MemberAccessLink[];
    emails: SimulatedEmail[];
    reusedExisting: boolean;
  };
  resendInvitationEmail: (assignmentId: string, memberEmail: string) => SimulatedEmail;
  markEmailRead: (emailId: string) => void;
  expireAccessLink: (linkId: string) => void;
  revokeAccessLink: (linkId: string) => void;
  reissueAccessLink: (linkId: string) => MemberAccessLink | null;
  requestNewMagicLinkByEmail: (email: string, fromToken?: string) => RequestLinkResult;
  saveMemberDraftScores: (
    assignmentId: string,
    memberEmail: string,
    draftMap: Record<string, Record<string, string>>,
  ) => void;
  submitMemberEvaluation: (
    actor: { token?: string; memberEmail?: string },
    assignmentId: string,
    rawScores: Record<string, Record<string, string>>,
  ) => MemberSubmission;
  approveCommitteeAssignment: (assignmentId: string) => void;
  resetDemoData: () => void;
}

const EvaluationContext = createContext<EvaluationContextValue | null>(null);

const DEFAULT_DOCTOR_USER: DemoUser = {
  id: 'doc-hazem',
  role: 'doctor',
  name: 'Dr. Hazem El-Bakry',
  email: 'hazem.elbakry@grouve.edu',
  roleLabel: 'Supervising Doctor',
};

export const EvaluationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<DemoStoreState>(() => loadInitialState());
  const [backendConnected, setBackendConnected] = useState(false);
  const [activeUser, setActiveUser] = useState<DemoUser>(DEFAULT_DOCTOR_USER);

  const persistState = useCallback((updater: (prev: DemoStoreState) => DemoStoreState) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (err) {
        console.error('Failed to persist demo state:', err);
      }
      return next;
    });
  }, []);

  // Build searchable catalog of all demo users (Doctors, TAs, Students, External Committee Members)
  const allDemoUsers = useMemo<DemoUser[]>(() => {
    const users: DemoUser[] = [DEFAULT_DOCTOR_USER];
    const seenDoctorNames = new Set<string>([DEFAULT_DOCTOR_USER.name.toLowerCase()]);
    const seenTANames = new Set<string>();

    state.teams.forEach((team) => {
      team.supervisingDoctors.forEach((doc) => {
        if (seenDoctorNames.has(doc.toLowerCase())) return;
        seenDoctorNames.add(doc.toLowerCase());
        const slug = doc.toLowerCase().replace(/^dr\.\s*/i, '').replace(/[^a-z0-9]+/g, '.');
        users.push({
          id: `doc-${slug}`,
          role: 'doctor',
          name: doc,
          email: `${slug}@grouve.edu`,
          roleLabel: 'Supervising Doctor',
        });
      });

      team.teachingAssistants.forEach((ta) => {
        if (seenTANames.has(ta.toLowerCase())) return;
        seenTANames.add(ta.toLowerCase());
        const slug = ta.toLowerCase().replace(/^eng\.\s*/i, '').replace(/[^a-z0-9]+/g, '.');
        users.push({
          id: `ta-${slug}`,
          role: 'ta',
          name: ta,
          email: `${slug}@grouve.edu`,
          roleLabel: 'Teaching Assistant',
        });
      });
    });

    state.teams.forEach((team) => {
      team.students.forEach((stu) => {
        users.push({
          id: stu.id,
          role: 'student',
          name: stu.name,
          email: stu.email || `${stu.studentId}@student.edu`,
          roleLabel: `Student • ${team.name}`,
          teamId: team.id,
        });
      });
    });

    state.committees.forEach((comm) => {
      comm.members.forEach((mem) => {
        users.push({
          id: `${comm.id}-${mem.id}`,
          role: 'committee_member',
          name: mem.name,
          email: mem.email,
          roleLabel: `External Member • ${comm.name}`,
          committeeId: comm.id,
          committeeName: comm.name,
        });
      });
    });

    return users;
  }, [state.teams, state.committees]);

  // Sync across browser tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as DemoStoreState;
          const owners = parsed.criterionOwners || {};
          setState({
            ...parsed,
            memberDrafts: parsed.memberDrafts || {},
            emails: parsed.emails || [],
            evaluations: normalizeEvaluationsWithOwners(parsed.evaluations, owners),
          });
        } catch {
          // Ignore malformed external storage updates
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Optional non-blocking check to detect existing NestJS backend
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 800);

    async function checkBackend() {
      try {
        const res = await fetch('/api/teams', { signal: controller.signal });
        if (res.ok) {
          const json = await res.json();
          const teamsData: Team[] = json?.data ?? json;
          if (Array.isArray(teamsData)) {
            setBackendConnected(true);
          }
        }
      } catch {
        // Offline / frontend-only demo mode
      } finally {
        clearTimeout(timer);
      }
    }

    checkBackend();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const currentDoctorName =
    activeUser.role === 'doctor' || activeUser.role === 'ta'
      ? activeUser.name
      : DEFAULT_DOCTOR_USER.name;

  const getTeamEvaluation = useCallback(
    (teamId: string, evaluationId: string): TeamEvaluationResponse | null => {
      const team = state.teams.find((t) => t.id === teamId);
      const evaluation = state.evaluations.find((e) => e.id === evaluationId);
      if (!team || !evaluation) return null;

      const sortedCriteria = [...evaluation.criteria]
        .sort((a, b) => a.order - b.order)
        .map((c) => ({
          ...c,
          owner: resolveCriterionOwner(c, state.criterionOwners),
        }));

      const students = [...team.students]
        .sort((a, b) => a.studentId.localeCompare(b.studentId))
        .map((student) => {
          const scores: Record<string, number | null> = {};
          sortedCriteria.forEach((crit) => {
            const val = state.officialScores[student.id]?.[crit.id];
            scores[crit.id] = typeof val === 'number' ? val : null;
          });
          return {
            id: student.id,
            name: student.name,
            studentId: student.studentId,
            scores,
          };
        });

      return {
        team: {
          id: team.id,
          name: team.name,
          supervisingDoctors: team.supervisingDoctors,
          teachingAssistants: team.teachingAssistants,
        },
        evaluation: {
          ...evaluation,
          criteria: sortedCriteria,
        },
        students,
      };
    },
    [state.teams, state.evaluations, state.officialScores, state.criterionOwners],
  );

  const saveDoctorScores = useCallback(
    async (teamId: string, evaluationId: string, entries: ScoreEntry[]) => {
      const evaluation = state.evaluations.find((e) => e.id === evaluationId);
      if (!evaluation) throw new Error('Evaluation not found');

      const doctorCriterionIds = new Set(
        evaluation.criteria
          .filter((c) => resolveCriterionOwner(c, state.criterionOwners) === 'doctor')
          .map((c) => c.id),
      );

      const filteredEntries = entries.filter((e) => doctorCriterionIds.has(e.criterionId));

      persistState((prev) => {
        const nextScores = { ...prev.officialScores };
        for (const entry of filteredEntries) {
          const currentStudentScores = { ...(nextScores[entry.studentId] || {}) };
          if (entry.score === null || entry.score === undefined || Number.isNaN(entry.score)) {
            delete currentStudentScores[entry.criterionId];
          } else {
            currentStudentScores[entry.criterionId] = Number(entry.score);
          }
          nextScores[entry.studentId] = currentStudentScores;
        }
        return {
          ...prev,
          officialScores: nextScores,
        };
      });

      if (backendConnected && filteredEntries.length > 0) {
        fetch(`/api/teams/${teamId}/evaluations/${evaluationId}/scores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scores: filteredEntries }),
        }).catch(() => {});
      }
    },
    [state.evaluations, state.criterionOwners, persistState, backendConnected],
  );

  const createEvaluation = useCallback(
    async (payload: CreateEvaluationPayload): Promise<Evaluation> => {
      const targetMax =
        payload.maxTotalScore ??
        payload.criteria.reduce((sum, c) => sum + Number(c.maxScore || 0), 0);

      const validationErr = validateEvaluationCriteriaSum(
        payload.criteria.map((c) => ({ name: c.name, maxScore: Number(c.maxScore) })),
        targetMax,
      );
      if (validationErr) throw new Error(validationErr);

      const evalId = generateId('eval');
      const criteriaWithIds = payload.criteria.map((c, idx) => ({
        id: c.id || generateId('crit'),
        evaluationId: evalId,
        name: c.name.trim(),
        description: c.description?.trim() || undefined,
        maxScore: Number(c.maxScore),
        order: c.order ?? idx + 1,
        owner: c.owner ?? ('doctor' as CriterionOwner),
      }));

      const createdEval: Evaluation = {
        id: evalId,
        name: payload.name.trim(),
        period: payload.period.trim(),
        createdBy: payload.createdBy || currentDoctorName,
        maxTotalScore: targetMax,
        criteria: criteriaWithIds,
        createdAt: new Date().toISOString(),
      };

      persistState((prev) => {
        const nextOwners = { ...prev.criterionOwners };
        createdEval.criteria.forEach((c) => {
          nextOwners[c.id] = c.owner ?? 'doctor';
        });
        return {
          ...prev,
          evaluations: [createdEval, ...prev.evaluations],
          criterionOwners: nextOwners,
        };
      });

      return createdEval;
    },
    [currentDoctorName, persistState],
  );

  const updateEvaluation = useCallback(
    async (evaluationId: string, payload: CreateEvaluationPayload): Promise<Evaluation> => {
      const existing = state.evaluations.find((e) => e.id === evaluationId);
      if (!existing) throw new Error('Evaluation not found');

      const targetMax =
        payload.maxTotalScore ??
        payload.criteria.reduce((sum, c) => sum + Number(c.maxScore || 0), 0);

      const validationErr = validateEvaluationCriteriaSum(
        payload.criteria.map((c) => ({ name: c.name, maxScore: Number(c.maxScore) })),
        targetMax,
      );
      if (validationErr) throw new Error(validationErr);

      const evalAssignments = state.assignments.filter((a) => a.evaluationId === evaluationId);
      const referencedCritIds = new Set(evalAssignments.flatMap((a) => a.criterionIds));

      for (const oldCrit of existing.criteria) {
        if (!referencedCritIds.has(oldCrit.id)) continue;
        const incoming = payload.criteria.find((c) => c.id === oldCrit.id);
        if (!incoming) {
          throw new Error(
            `Criterion "${oldCrit.name}" cannot be removed because it is used by a committee assignment.`,
          );
        }
        const oldOwner = resolveCriterionOwner(oldCrit, state.criterionOwners);
        const newOwner = incoming.owner ?? oldOwner;
        if (oldOwner !== newOwner) {
          throw new Error(
            `Cannot change evaluator owner of "${oldCrit.name}" because it already has committee assignment records.`,
          );
        }
        if (Number(incoming.maxScore) !== oldCrit.maxScore) {
          throw new Error(
            `Cannot change maximum score of "${oldCrit.name}" while it has active or approved committee assignments.`,
          );
        }
      }

      const updatedCriteria = payload.criteria.map((c, idx) => ({
        id: c.id || generateId('crit'),
        evaluationId,
        name: c.name.trim(),
        description: c.description?.trim() || undefined,
        maxScore: Number(c.maxScore),
        order: idx + 1,
        owner: c.owner ?? ('doctor' as CriterionOwner),
      }));

      const updatedEval: Evaluation = {
        ...existing,
        name: payload.name.trim(),
        period: payload.period.trim(),
        maxTotalScore: targetMax,
        criteria: updatedCriteria,
      };

      persistState((prev) => {
        const nextOwners = { ...prev.criterionOwners };
        updatedCriteria.forEach((c) => {
          nextOwners[c.id] = c.owner ?? 'doctor';
        });
        return {
          ...prev,
          evaluations: prev.evaluations.map((ev) => (ev.id === evaluationId ? updatedEval : ev)),
          criterionOwners: nextOwners,
        };
      });

      return updatedEval;
    },
    [state.evaluations, state.assignments, state.criterionOwners, persistState],
  );

  const downloadEvaluationExport = useCallback(
    async (teamId: string, evaluationId: string) => {
      const teamEval = getTeamEvaluation(teamId, evaluationId);
      if (!teamEval) throw new Error('Evaluation data not found');

      if (backendConnected) {
        try {
          const response = await fetch(`/api/teams/${teamId}/evaluations/${evaluationId}/excel`);
          if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${teamEval.team.name}_${teamEval.evaluation.name}.xlsx`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            return;
          }
        } catch {
          // Fall back to CSV export
        }
      }

      const headers = [
        'Student Name',
        'Student ID',
        ...teamEval.evaluation.criteria.map(
          (c) =>
            `${c.name} (Max ${c.maxScore} - ${c.owner === 'external_committee' ? 'External Committee' : 'Doctor'})`,
        ),
        `Total (/${teamEval.evaluation.criteria.reduce((s, c) => s + c.maxScore, 0)})`,
      ];

      const rows = teamEval.students.map((st) => {
        let total = 0;
        let hasScore = false;
        const cells = teamEval.evaluation.criteria.map((c) => {
          const v = st.scores[c.id];
          if (typeof v === 'number') {
            total += v;
            hasScore = true;
            return String(v);
          }
          return '';
        });
        return [st.name, st.studentId, ...cells, hasScore ? String(Number(total.toFixed(2))) : ''];
      });

      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
      const csvContent =
        '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${teamEval.team.name}_${teamEval.evaluation.name}.csv`.replace(/\s+/g, '_');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    },
    [backendConnected, getTeamEvaluation],
  );

  const validateCommitteeMembers = (
    name: string,
    members: Array<{ id?: string; name: string; email: string }>,
    excludeCommitteeId?: string,
  ): CommitteeMember[] => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new Error('Committee name is required.');
    }
    const nameTaken = state.committees.some(
      (c) => c.id !== excludeCommitteeId && c.name.trim().toLowerCase() === trimmedName.toLowerCase(),
    );
    if (nameTaken) {
      throw new Error(`A committee named "${trimmedName}" already exists.`);
    }
    if (members.length === 0) {
      throw new Error('A committee must have at least one member.');
    }

    const seenEmails = new Set<string>();
    return members.map((m, idx) => {
      const mName = m.name.trim();
      const mEmail = m.email.trim();
      if (!mName) {
        throw new Error(`Member #${idx + 1} must have a name.`);
      }
      if (!isValidEmail(mEmail)) {
        throw new Error(`Member "${mName}" has an invalid email address.`);
      }
      const normEmail = mEmail.toLowerCase();
      if (seenEmails.has(normEmail)) {
        throw new Error(`Duplicate member email "${mEmail}" is not allowed within the same committee.`);
      }
      seenEmails.add(normEmail);
      return {
        id: m.id || generateId('mem'),
        name: mName,
        email: mEmail,
      };
    });
  };

  const createCommittee = useCallback(
    (name: string, members: Array<{ name: string; email: string }>): Committee => {
      const validatedMembers = validateCommitteeMembers(name, members);
      const committee: Committee = {
        id: generateId('comm'),
        name: name.trim(),
        members: validatedMembers,
        createdAt: new Date().toISOString(),
        createdBy: currentDoctorName,
      };
      persistState((prev) => ({
        ...prev,
        committees: [...prev.committees, committee],
      }));
      return committee;
    },
    [state.committees, currentDoctorName, persistState],
  );

  const updateCommittee = useCallback(
    (
      committeeId: string,
      name: string,
      members: Array<{ id?: string; name: string; email: string }>,
    ): Committee => {
      const existing = state.committees.find((c) => c.id === committeeId);
      if (!existing) throw new Error('Committee not found.');

      const validatedMembers = validateCommitteeMembers(name, members, committeeId);
      const updated: Committee = {
        ...existing,
        name: name.trim(),
        members: validatedMembers,
      };

      persistState((prev) => ({
        ...prev,
        committees: prev.committees.map((c) => (c.id === committeeId ? updated : c)),
      }));
      return updated;
    },
    [state.committees, persistState],
  );

  const getTeamMaterials = useCallback(
    (teamId: string, evaluationId: string): MaterialReadiness => {
      const exact = state.materials.find(
        (m) => m.teamId === teamId && m.evaluationId === evaluationId,
      );
      if (exact) return exact;
      const wildcard = state.materials.find(
        (m) => m.teamId === teamId && m.evaluationId === '*',
      );
      if (wildcard) return wildcard;

      return {
        id: `mat-${teamId}`,
        teamId,
        evaluationId: '*',
        status: 'not_submitted',
        items: [
          {
            id: `item-${teamId}-1`,
            label: 'Final Project Report & Presentation',
            type: 'report',
            summary: 'Required submission before external committee invitations can be sent.',
          },
        ],
      };
    },
    [state.materials],
  );

  const upsertTeamMaterials = useCallback(
    (teamId: string, updater: (current: MaterialReadiness) => MaterialReadiness) => {
      persistState((prev) => {
        const idx = prev.materials.findIndex(
          (m) => m.teamId === teamId && m.evaluationId === '*',
        );
        if (idx >= 0) {
          const updated = updater(prev.materials[idx]);
          return {
            ...prev,
            materials: prev.materials.map((m, i) => (i === idx ? updated : m)),
          };
        }
        const base: MaterialReadiness = {
          id: `mat-${teamId}`,
          teamId,
          evaluationId: '*',
          status: 'not_submitted',
          items: [
            {
              id: `item-${teamId}-1`,
              label: 'Final Project Report & Presentation',
              type: 'report',
              summary: 'Required project package submitted by Team Leader.',
            },
          ],
        };
        return {
          ...prev,
          materials: [...prev.materials, updater(base)],
        };
      });
    },
    [persistState],
  );

  const submitTeamMaterials = useCallback(
    (teamId: string, _evaluationId: string, submittedBy?: string) => {
      const team = state.teams.find((t) => t.id === teamId);
      const leader = submittedBy || `${team?.students[0]?.name || 'Team Leader'} (Team Leader)`;
      upsertTeamMaterials(teamId, (cur) => ({
        ...cur,
        status: 'pending_approval',
        submittedBy: leader,
        submittedAt: new Date().toISOString(),
        approvedBy: undefined,
        approvedAt: undefined,
      }));
    },
    [state.teams, upsertTeamMaterials],
  );

  const approveTeamMaterials = useCallback(
    (teamId: string, _evaluationId: string) => {
      const now = new Date().toISOString();
      upsertTeamMaterials(teamId, (cur) => ({
        ...cur,
        status: 'approved',
        submittedBy: cur.submittedBy || 'Team Leader',
        submittedAt: cur.submittedAt || now,
        approvedBy: currentDoctorName,
        approvedAt: now,
      }));
    },
    [currentDoctorName, upsertTeamMaterials],
  );

  const revokeTeamMaterialsApproval = useCallback(
    (teamId: string, _evaluationId: string) => {
      upsertTeamMaterials(teamId, (cur) => ({
        ...cur,
        status: 'pending_approval',
        approvedBy: undefined,
        approvedAt: undefined,
      }));
    },
    [upsertTeamMaterials],
  );

  const createCommitteeAssignment = useCallback(
    (input: CreateAssignmentInput) => {
      const { evaluationId, teamId, studentIds, criterionIds, committeeId, deadline } = input;
      const evaluation = state.evaluations.find((e) => e.id === evaluationId);
      const team = state.teams.find((t) => t.id === teamId);
      const committee = state.committees.find((c) => c.id === committeeId);

      if (!evaluation) throw new Error('Selected evaluation not found.');
      if (!team) throw new Error('Selected team not found.');
      if (!committee) throw new Error('Selected committee not found.');
      if (committee.members.length === 0) {
        throw new Error('Selected committee has no members.');
      }
      if (studentIds.length === 0) {
        throw new Error('Select at least one student to evaluate.');
      }
      if (criterionIds.length === 0) {
        throw new Error('Select at least one External Committee criterion.');
      }

      const materials = getTeamMaterials(teamId, evaluationId);
      if (materials.status !== 'approved') {
        throw new Error(
          'Required project materials must be approved by the supervising doctor before sending committee invitations.',
        );
      }

      const selectedCriteriaNames: string[] = [];
      for (const cId of criterionIds) {
        const crit = evaluation.criteria.find((c) => c.id === cId);
        if (!crit) throw new Error('Invalid criterion selected.');
        if (resolveCriterionOwner(crit, state.criterionOwners) !== 'external_committee') {
          throw new Error(
            `Criterion "${crit.name}" is owned by Doctor and cannot be included in a committee form.`,
          );
        }
        selectedCriteriaNames.push(crit.name);
      }

      const sortedStudents = [...studentIds].sort();
      const sortedCriteria = [...criterionIds].sort();

      // Idempotency check
      const duplicate = state.assignments.find(
        (a) =>
          a.evaluationId === evaluationId &&
          a.teamId === teamId &&
          a.committeeId === committeeId &&
          JSON.stringify([...a.studentIds].sort()) === JSON.stringify(sortedStudents) &&
          JSON.stringify([...a.criterionIds].sort()) === JSON.stringify(sortedCriteria),
      );
      if (duplicate) {
        const existingLinks = state.accessLinks.filter(
          (l) => l.assignmentId === duplicate.id,
        );
        const existingEmails = state.emails.filter(
          (em) => em.assignmentId === duplicate.id,
        );
        return {
          assignment: duplicate,
          links: existingLinks,
          emails: existingEmails,
          reusedExisting: true,
        };
      }

      const overlap = findAssignmentOverlap(
        state.assignments,
        evaluationId,
        studentIds,
        criterionIds,
      );
      if (overlap) {
        const stuName =
          team.students.find((s) => s.id === overlap.studentId)?.name ||
          state.teams.flatMap((t) => t.students).find((s) => s.id === overlap.studentId)?.name ||
          overlap.studentId;
        const critName =
          evaluation.criteria.find((c) => c.id === overlap.criterionId)?.name ||
          overlap.criterionId;
        throw new Error(
          `${stuName} already has an active committee assignment for "${critName}" (${overlap.committeeName}). Overlapping assignments for the same student and criterion are prevented.`,
        );
      }

      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const assignmentId = generateId('assign');
      const senderName = input.createdBy || currentDoctorName;
      const studentNames = team.students
        .filter((s) => studentIds.includes(s.id))
        .map((s) => s.name);

      const assignment: CommitteeAssignment = {
        id: assignmentId,
        evaluationId,
        teamId,
        studentIds: [...studentIds],
        criterionIds: [...criterionIds],
        committeeId: committee.id,
        committeeName: committee.name,
        assignedMembers: committee.members.map((m) => ({ ...m })),
        deadline: deadline || undefined,
        status: 'pending_submissions',
        createdAt: now,
        createdBy: senderName,
        approvalHistory: [],
      };

      const links: MemberAccessLink[] = assignment.assignedMembers.map((member) => ({
        id: generateId('link'),
        assignmentId,
        memberId: member.id,
        memberName: member.name,
        memberEmail: member.email,
        token: generateToken(),
        status: 'active',
        createdAt: now,
        expiresAt,
      }));

      const generatedEmails: SimulatedEmail[] = links.map((link) => ({
        id: generateId('email'),
        assignmentId,
        fromName: `${senderName} (via Grouve)`,
        fromEmail: 'evaluations@grouve.edu',
        toName: link.memberName,
        toEmail: link.memberEmail,
        subject: `External Committee Evaluation: ${team.name} — ${evaluation.name}`,
        committeeName: committee.name,
        evaluationName: evaluation.name,
        teamName: team.name,
        studentNames,
        deadline: deadline || undefined,
        explanation: `You have been assigned as a member of ${committee.name} to independently evaluate ${studentNames.length} student(s) in ${team.name} on ${selectedCriteriaNames.join(', ')}.`,
        magicToken: link.token,
        createdAt: now,
        readByRecipient: false,
        kind: 'invitation',
      }));

      persistState((prev) => ({
        ...prev,
        assignments: [assignment, ...prev.assignments],
        accessLinks: [...links, ...prev.accessLinks],
        emails: [...generatedEmails, ...prev.emails],
      }));

      return { assignment, links, emails: generatedEmails, reusedExisting: false };
    },
    [
      state.evaluations,
      state.teams,
      state.committees,
      state.criterionOwners,
      state.assignments,
      state.accessLinks,
      state.emails,
      getTeamMaterials,
      currentDoctorName,
      persistState,
    ],
  );

  const resendInvitationEmail = useCallback(
    (assignmentId: string, memberEmail: string): SimulatedEmail => {
      const assignment = state.assignments.find((a) => a.id === assignmentId);
      if (!assignment) throw new Error('Assignment not found.');
      const evaluation = state.evaluations.find((e) => e.id === assignment.evaluationId);
      const team = state.teams.find((t) => t.id === assignment.teamId);
      const member = assignment.assignedMembers.find(
        (m) => m.email.toLowerCase() === memberEmail.toLowerCase(),
      );
      if (!member) throw new Error('Member not found on this assignment.');

      const existingLink = state.accessLinks.find(
        (l) =>
          l.assignmentId === assignmentId &&
          l.memberEmail.toLowerCase() === memberEmail.toLowerCase(),
      );
      if (existingLink && existingLink.status === 'revoked') {
        throw new Error('Access for this member was revoked and cannot be re-sent.');
      }

      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const token =
        existingLink && existingLink.status === 'active'
          ? existingLink.token
          : generateToken();

      const studentNames = (team?.students || [])
        .filter((s) => assignment.studentIds.includes(s.id))
        .map((s) => s.name);
      const critNames = (evaluation?.criteria || [])
        .filter((c) => assignment.criterionIds.includes(c.id))
        .map((c) => c.name);

      const newEmail: SimulatedEmail = {
        id: generateId('email'),
        assignmentId,
        fromName: `${currentDoctorName} (via Grouve)`,
        fromEmail: 'evaluations@grouve.edu',
        toName: member.name,
        toEmail: member.email,
        subject: `[Reminder] External Committee Evaluation: ${team?.name || assignment.teamId} — ${evaluation?.name || assignment.evaluationId}`,
        committeeName: assignment.committeeName,
        evaluationName: evaluation?.name || 'Evaluation',
        teamName: team?.name || 'Team',
        studentNames,
        deadline: assignment.deadline,
        explanation: `Reminder to submit your independent ${assignment.committeeName} evaluation for ${team?.name || 'the assigned team'} (${critNames.join(', ')}).`,
        magicToken: token,
        createdAt: now,
        readByRecipient: false,
        kind: 'resend',
      };

      persistState((prev) => ({
        ...prev,
        accessLinks: prev.accessLinks.map((l) =>
          l.id === existingLink?.id
            ? { ...l, token, status: 'active', expiresAt }
            : l,
        ),
        emails: [newEmail, ...prev.emails],
      }));

      return newEmail;
    },
    [state.assignments, state.evaluations, state.teams, state.accessLinks, currentDoctorName, persistState],
  );

  const markEmailRead = useCallback(
    (emailId: string) => {
      persistState((prev) => ({
        ...prev,
        emails: prev.emails.map((em) =>
          em.id === emailId ? { ...em, readByRecipient: true } : em,
        ),
      }));
    },
    [persistState],
  );

  const expireAccessLink = useCallback(
    (linkId: string) => {
      persistState((prev) => ({
        ...prev,
        accessLinks: prev.accessLinks.map((l) =>
          l.id === linkId && l.status !== 'revoked' ? { ...l, status: 'expired' } : l,
        ),
      }));
    },
    [persistState],
  );

  const revokeAccessLink = useCallback(
    (linkId: string) => {
      persistState((prev) => ({
        ...prev,
        accessLinks: prev.accessLinks.map((l) =>
          l.id === linkId ? { ...l, status: 'revoked' } : l,
        ),
      }));
    },
    [persistState],
  );

  const reissueAccessLink = useCallback(
    (linkId: string): MemberAccessLink | null => {
      let updated: MemberAccessLink | null = null;
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      persistState((prev) => ({
        ...prev,
        accessLinks: prev.accessLinks.map((l) => {
          if (l.id !== linkId) return l;
          updated = {
            ...l,
            token: generateToken(),
            status: 'active',
            createdAt: now,
            expiresAt,
          };
          return updated;
        }),
      }));
      return updated;
    },
    [persistState],
  );

  const requestNewMagicLinkByEmail = useCallback(
    (email: string, fromToken?: string): RequestLinkResult => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!isValidEmail(normalizedEmail)) {
        return { ok: false, message: 'Please enter a valid email address.' };
      }

      if (fromToken) {
        const originLink = state.accessLinks.find((l) => l.token === fromToken);
        if (originLink && originLink.status === 'revoked') {
          return {
            ok: false,
            message:
              'Access for this invitation was revoked by the supervising doctor and cannot be restored via self-service.',
          };
        }
      }

      const memberLinks = state.accessLinks.filter(
        (l) => l.memberEmail.toLowerCase() === normalizedEmail,
      );

      if (memberLinks.length === 0) {
        return {
          ok: false,
          message: 'No external committee assignments were found for this email address.',
        };
      }

      const nonRevokedLinks = memberLinks.filter((l) => l.status !== 'revoked');
      if (nonRevokedLinks.length === 0) {
        return {
          ok: false,
          message:
            'Your committee access has been revoked and cannot be restored. Contact the supervising doctor.',
        };
      }

      const newToken = generateToken();
      const now = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      let targetLink = nonRevokedLinks[0];
      if (fromToken) {
        const matched = nonRevokedLinks.find((l) => l.token === fromToken);
        if (matched) targetLink = matched;
      }

      const assignment = state.assignments.find((a) => a.id === targetLink.assignmentId);
      const evaluation = state.evaluations.find((e) => e.id === assignment?.evaluationId);
      const team = state.teams.find((t) => t.id === assignment?.teamId);
      const studentNames = (team?.students || [])
        .filter((s) => assignment?.studentIds.includes(s.id))
        .map((s) => s.name);

      const replacementEmail: SimulatedEmail = {
        id: generateId('email'),
        assignmentId: targetLink.assignmentId,
        fromName: 'Grouve Evaluation Portal',
        fromEmail: 'noreply@grouve.edu',
        toName: targetLink.memberName,
        toEmail: targetLink.memberEmail,
        subject: `New Magic Link: ${team?.name || 'Committee'} — ${evaluation?.name || 'Evaluation'}`,
        committeeName: assignment?.committeeName || 'External Committee',
        evaluationName: evaluation?.name || 'Evaluation',
        teamName: team?.name || 'Assigned Team',
        studentNames,
        deadline: assignment?.deadline,
        explanation:
          'You requested a replacement Magic Link after link expiration. Your existing assignments, drafts, and submitted scores remain preserved.',
        magicToken: newToken,
        createdAt: now,
        readByRecipient: false,
        kind: 'replacement_link',
      };

      persistState((prev) => ({
        ...prev,
        accessLinks: prev.accessLinks.map((l) => {
          if (l.memberEmail.toLowerCase() !== normalizedEmail || l.status === 'revoked') {
            return l;
          }
          if (l.id === targetLink.id) {
            return {
              ...l,
              token: newToken,
              status: 'active',
              createdAt: now,
              expiresAt,
            };
          }
          return l.status === 'expired'
            ? { ...l, status: 'active', createdAt: now, expiresAt }
            : l;
        }),
        emails: [replacementEmail, ...prev.emails],
      }));

      return {
        ok: true,
        message: `A replacement Magic Link email was delivered to ${targetLink.memberName} (${targetLink.memberEmail}).`,
        newToken,
        memberName: targetLink.memberName,
      };
    },
    [state.accessLinks, state.assignments, state.evaluations, state.teams, persistState],
  );

  const saveMemberDraftScores = useCallback(
    (
      assignmentId: string,
      memberEmail: string,
      draftMap: Record<string, Record<string, string>>,
    ) => {
      const emailKey = memberEmail.trim().toLowerCase();
      persistState((prev) => ({
        ...prev,
        memberDrafts: {
          ...prev.memberDrafts,
          [assignmentId]: {
            ...(prev.memberDrafts[assignmentId] || {}),
            [emailKey]: draftMap,
          },
        },
      }));
    },
    [persistState],
  );

  const submitMemberEvaluation = useCallback(
    (
      actor: { token?: string; memberEmail?: string },
      assignmentId: string,
      rawScores: Record<string, Record<string, string>>,
    ): MemberSubmission => {
      let resolvedEmail = actor.memberEmail?.trim().toLowerCase();

      if (actor.token) {
        const link = state.accessLinks.find((l) => l.token === actor.token);
        if (!link) throw new Error('Invalid access link.');
        if (link.status === 'revoked') {
          throw new Error('Your access has been revoked.');
        }
        if (link.status === 'expired') {
          throw new Error('Your access link has expired. Request a new link to continue.');
        }
        resolvedEmail = link.memberEmail.toLowerCase();
      }

      if (!resolvedEmail) {
        throw new Error('Member identity could not be verified.');
      }

      const assignment = state.assignments.find((a) => a.id === assignmentId);
      if (!assignment) throw new Error('Assignment not found.');

      // Ensure member link is not revoked for this assignment
      const assignLink = state.accessLinks.find(
        (l) =>
          l.assignmentId === assignmentId &&
          l.memberEmail.toLowerCase() === resolvedEmail,
      );
      if (assignLink?.status === 'revoked') {
        throw new Error('Your access to this assignment has been revoked.');
      }

      const member = assignment.assignedMembers.find(
        (m) => m.email.toLowerCase() === resolvedEmail,
      );
      if (!member) {
        throw new Error('You are not authorized to submit scores for this assignment.');
      }

      const existingSub = state.submissions.find(
        (s) =>
          s.assignmentId === assignmentId &&
          s.memberEmail.toLowerCase() === member.email.toLowerCase(),
      );
      if (existingSub) {
        throw new Error('You have already submitted scores for this assignment.');
      }

      const evaluation = state.evaluations.find((e) => e.id === assignment.evaluationId);
      const team = state.teams.find((t) => t.id === assignment.teamId);
      if (!evaluation || !team) throw new Error('Evaluation or team record missing.');

      const assignedStudents = team.students.filter((s) =>
        assignment.studentIds.includes(s.id),
      );
      const selectedCriteria = evaluation.criteria.filter((c) =>
        assignment.criterionIds.includes(c.id),
      );

      const validation = validateMemberFormScores(
        assignedStudents,
        selectedCriteria,
        rawScores,
      );
      if (!validation.valid || !validation.scores) {
        throw new Error(validation.error || 'Please complete all required scores.');
      }

      const submission: MemberSubmission = {
        id: generateId('sub'),
        assignmentId,
        memberId: member.id,
        memberName: member.name,
        memberEmail: member.email,
        scores: validation.scores,
        submittedAt: new Date().toISOString(),
      };

      persistState((prev) => {
        const nextSubmissions = [...prev.submissions, submission];
        const nextAssignments = prev.assignments.map((a) => {
          if (a.id !== assignmentId || a.status === 'approved') return a;
          const progress = getAssignmentProgress(a, nextSubmissions);
          return {
            ...a,
            status: progress.isComplete
              ? ('ready_for_approval' as const)
              : ('pending_submissions' as const),
          };
        });
        return {
          ...prev,
          submissions: nextSubmissions,
          assignments: nextAssignments,
        };
      });

      return submission;
    },
    [state.accessLinks, state.assignments, state.submissions, state.evaluations, state.teams, persistState],
  );

  const approveCommitteeAssignment = useCallback(
    (assignmentId: string) => {
      const assignment = state.assignments.find((a) => a.id === assignmentId);
      if (!assignment) throw new Error('Assignment not found.');
      if (assignment.status === 'approved') {
        throw new Error('This committee assignment is already approved and locked.');
      }

      const averages = calculateAssignmentAverages(assignment, state.submissions);
      if (!averages) {
        throw new Error(
          'Cannot approve yet: all required committee members must submit complete scores first.',
        );
      }

      const progress = getAssignmentProgress(assignment, state.submissions);
      const now = new Date().toISOString();

      const historyEntry: ApprovalHistoryEntry = {
        id: generateId('appr'),
        approvedBy: currentDoctorName,
        approvedAt: now,
        averages,
        memberSnapshots: assignment.assignedMembers.map((m) => {
          const sub = progress.submissionsByMemberEmail[m.email.toLowerCase()];
          return {
            memberId: m.id,
            memberName: m.name,
            memberEmail: m.email,
            submittedAt: sub.submittedAt,
            scores: sub.scores,
          };
        }),
      };

      const scoreEntriesToSync: ScoreEntry[] = [];
      for (const studentId of assignment.studentIds) {
        for (const criterionId of assignment.criterionIds) {
          scoreEntriesToSync.push({
            studentId,
            criterionId,
            score: averages[studentId][criterionId],
          });
        }
      }

      persistState((prev) => {
        const nextOfficial = { ...prev.officialScores };
        for (const studentId of assignment.studentIds) {
          const stuScores = { ...(nextOfficial[studentId] || {}) };
          for (const criterionId of assignment.criterionIds) {
            stuScores[criterionId] = averages[studentId][criterionId];
          }
          nextOfficial[studentId] = stuScores;
        }

        return {
          ...prev,
          officialScores: nextOfficial,
          assignments: prev.assignments.map((a) =>
            a.id === assignmentId
              ? {
                  ...a,
                  status: 'approved' as const,
                  approvalHistory: [...a.approvalHistory, historyEntry],
                }
              : a,
          ),
        };
      });

      if (backendConnected && scoreEntriesToSync.length > 0) {
        fetch(`/api/teams/${assignment.teamId}/evaluations/${assignment.evaluationId}/scores`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scores: scoreEntriesToSync }),
        }).catch(() => {});
      }
    },
    [state.assignments, state.submissions, currentDoctorName, persistState, backendConnected],
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDemoState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setState(fresh);
    setActiveUser(DEFAULT_DOCTOR_USER);
  }, []);

  return (
    <EvaluationContext.Provider
      value={{
        state,
        backendConnected,
        activeUser,
        allDemoUsers,
        setActiveUser,
        getTeamEvaluation,
        saveDoctorScores,
        createEvaluation,
        updateEvaluation,
        downloadEvaluationExport,
        createCommittee,
        updateCommittee,
        getTeamMaterials,
        submitTeamMaterials,
        approveTeamMaterials,
        revokeTeamMaterialsApproval,
        createCommitteeAssignment,
        resendInvitationEmail,
        markEmailRead,
        expireAccessLink,
        revokeAccessLink,
        reissueAccessLink,
        requestNewMagicLinkByEmail,
        saveMemberDraftScores,
        submitMemberEvaluation,
        approveCommitteeAssignment,
        resetDemoData,
      }}
    >
      {children}
    </EvaluationContext.Provider>
  );
};

export function useEvaluationStore(): EvaluationContextValue {
  const ctx = useContext(EvaluationContext);
  if (!ctx) {
    throw new Error('useEvaluationStore must be used within an EvaluationProvider');
  }
  return ctx;
}

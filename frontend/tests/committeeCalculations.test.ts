import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAssignmentAverages,
  findAssignmentOverlap,
  formatScoreDisplay,
  getAssignmentProgress,
  isValidEmail,
  resolveCriterionOwner,
  validateEvaluationCriteriaSum,
  validateMemberFormScores,
} from '../src/utils/committeeCalculations.ts';
import type { CommitteeAssignment, MemberSubmission } from '../src/types/index.ts';

test('resolveCriterionOwner defaults persisted criteria without owner to doctor', () => {
  assert.equal(resolveCriterionOwner({ id: 'c1' }), 'doctor');
  assert.equal(resolveCriterionOwner({ id: 'c1' }, { c1: 'external_committee' }), 'external_committee');
  assert.equal(resolveCriterionOwner({ id: 'c2', owner: 'external_committee' }), 'external_committee');
});

test('validateEvaluationCriteriaSum enforces sum equals evaluation max', () => {
  assert.equal(
    validateEvaluationCriteriaSum(
      [
        { name: 'Oral', maxScore: 30 },
        { name: 'Practical', maxScore: 30 },
        { name: 'Coursework', maxScore: 40 },
      ],
      100,
    ),
    null,
  );
  const err = validateEvaluationCriteriaSum(
    [
      { name: 'Oral', maxScore: 30 },
      { name: 'Practical', maxScore: 20 },
    ],
    100,
  );
  assert.match(err || '', /must equal the evaluation maximum/i);
});

test('validateMemberFormScores accepts 0 as valid, rejects missing, negative, or over max', () => {
  const students = [
    { id: 's1', name: 'Adel' },
    { id: 's2', name: 'Mona' },
  ];
  const criteria = [{ id: 'c-oral', name: 'Oral', maxScore: 30 }];

  // Valid with 0
  const zeroRes = validateMemberFormScores(students, criteria, {
    s1: { 'c-oral': '0' },
    s2: { 'c-oral': '21' },
  });
  assert.equal(zeroRes.valid, true);
  assert.equal(zeroRes.scores?.s1['c-oral'], 0);
  assert.equal(zeroRes.scores?.s2['c-oral'], 21);

  // Incomplete form (missing Mona)
  const missingRes = validateMemberFormScores(students, criteria, {
    s1: { 'c-oral': '0' },
    s2: { 'c-oral': '' },
  });
  assert.equal(missingRes.valid, false);
  assert.match(missingRes.error || '', /Missing score/i);

  // Negative score
  const negRes = validateMemberFormScores(students, criteria, {
    s1: { 'c-oral': '-1' },
    s2: { 'c-oral': '20' },
  });
  assert.equal(negRes.valid, false);

  // Over max score
  const overRes = validateMemberFormScores(students, criteria, {
    s1: { 'c-oral': '31' },
    s2: { 'c-oral': '20' },
  });
  assert.equal(overRes.valid, false);
});

test('calculateAssignmentAverages computes independent per-student per-criterion arithmetic means and gates on completion', () => {
  const assignment1: CommitteeAssignment = {
    id: 'a1',
    evaluationId: 'eval-mixed',
    teamId: 'team-alpha',
    studentIds: ['adel', 'mona'],
    criterionIds: ['oral', 'presentation'],
    committeeId: 'comm-1',
    committeeName: 'Committee 1',
    assignedMembers: [
      { id: 'm1', name: 'Dr. Walid', email: 'walid@external.edu' },
      { id: 'm2', name: 'Dr. Mohamed', email: 'mohamed@external.edu' },
      { id: 'm3', name: 'Dr. Ali', email: 'ali@external.edu' },
    ],
    status: 'pending_submissions',
    createdAt: '2026-11-30T10:00:00Z',
    createdBy: 'Dr. Hazem El-Bakry',
    approvalHistory: [],
  };

  // Unrelated Committee 2 submission should never leak into Committee 1
  const unrelatedSubmission: MemberSubmission = {
    id: 'sub-other',
    assignmentId: 'a2',
    memberId: 'm4',
    memberName: 'Dr. Ahmed',
    memberEmail: 'ahmed@external.edu',
    scores: { adel: { oral: 5, presentation: 5 }, mona: { oral: 5, presentation: 5 } },
    submittedAt: '2026-11-30T10:05:00Z',
  };

  const sub1: MemberSubmission = {
    id: 'sub-1',
    assignmentId: 'a1',
    memberId: 'm1',
    memberName: 'Dr. Walid',
    memberEmail: 'walid@external.edu',
    scores: {
      adel: { oral: 24, presentation: 10 },
      mona: { oral: 18, presentation: 15 },
    },
    submittedAt: '2026-11-30T10:01:00Z',
  };
  const sub2: MemberSubmission = {
    id: 'sub-2',
    assignmentId: 'a1',
    memberId: 'm2',
    memberName: 'Dr. Mohamed',
    memberEmail: 'mohamed@external.edu',
    scores: {
      adel: { oral: 27, presentation: 20 },
      mona: { oral: 21, presentation: 15 },
    },
    submittedAt: '2026-11-30T10:02:00Z',
  };
  const sub3: MemberSubmission = {
    id: 'sub-3',
    assignmentId: 'a1',
    memberId: 'm3',
    memberName: 'Dr. Ali',
    memberEmail: 'ali@external.edu',
    scores: {
      adel: { oral: 30, presentation: 15 },
      mona: { oral: 24, presentation: 18 },
    },
    submittedAt: '2026-11-30T10:03:00Z',
  };

  // Pending state before final member submits (2/3)
  const partialProgress = getAssignmentProgress(assignment1, [sub1, sub2, unrelatedSubmission]);
  assert.equal(partialProgress.submittedCount, 2);
  assert.equal(partialProgress.isComplete, false);
  assert.equal(calculateAssignmentAverages(assignment1, [sub1, sub2, unrelatedSubmission]), null);

  // Complete state (3/3)
  const averages = calculateAssignmentAverages(assignment1, [
    sub1,
    sub2,
    sub3,
    unrelatedSubmission,
  ]);
  assert.ok(averages);
  assert.equal(averages.adel.oral, 27);
  assert.equal(averages.mona.oral, 21);
  assert.equal(averages.adel.presentation, 15);
  assert.equal(averages.mona.presentation, 16);
});

test('findAssignmentOverlap prevents overlapping student-criterion pairs in same evaluation', () => {
  const existing: CommitteeAssignment[] = [
    {
      id: 'a1',
      evaluationId: 'eval-1',
      teamId: 'team-alpha',
      studentIds: ['adel', 'mona'],
      criterionIds: ['oral'],
      committeeId: 'comm-1',
      committeeName: 'Committee 1',
      assignedMembers: [{ id: 'm1', name: 'Dr. Walid', email: 'walid@external.edu' }],
      status: 'pending_submissions',
      createdAt: '2026-11-30T10:00:00Z',
      createdBy: 'Dr. Hazem El-Bakry',
      approvalHistory: [],
    },
  ];

  assert.ok(findAssignmentOverlap(existing, 'eval-1', ['mona', 'sara'], ['oral']));
  assert.equal(findAssignmentOverlap(existing, 'eval-1', ['sara'], ['oral']), null);
  assert.equal(findAssignmentOverlap(existing, 'eval-1', ['mona'], ['presentation']), null);
});

test('formatScoreDisplay and isValidEmail behave consistently', () => {
  assert.equal(formatScoreDisplay(27), '27');
  assert.equal(formatScoreDisplay(20.6666667), '20.67');
  assert.equal(formatScoreDisplay(null), '—');
  assert.equal(isValidEmail('walid@external.edu'), true);
  assert.equal(isValidEmail('not-an-email'), false);
});

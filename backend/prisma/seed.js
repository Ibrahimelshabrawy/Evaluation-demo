"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const adapter_pg_1 = require("@prisma/adapter-pg");
const adapter = new adapter_pg_1.PrismaPg({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:12345@localhost:5432/evaluations_db?schema=public',
});
const prisma = new client_1.PrismaClient({ adapter });
async function main() {
    console.log('Seeding EduBridge Evaluations database...');
    await prisma.studentEvaluation.deleteMany();
    await prisma.evaluationCriterion.deleteMany();
    await prisma.evaluation.deleteMany();
    await prisma.student.deleteMany();
    await prisma.team.deleteMany();
    const teamAlpha = await prisma.team.create({
        data: {
            name: 'Team Alpha',
            supervisingDoctors: ['Dr. Hazem El-Bakry', 'Dr. Alaa Hamdy'],
            teachingAssistants: ['Eng. Nouran Reda', 'Eng. Ahmed Ali'],
            students: {
                create: [
                    { studentId: '2023001', name: 'Ahmed Mansour' },
                    { studentId: '2023002', name: 'Mohamed Khaled' },
                    { studentId: '2023003', name: 'Sara Ibrahim' },
                    { studentId: '2023004', name: 'Youssef Tarek' },
                ],
            },
        },
        include: { students: true },
    });
    const teamBeta = await prisma.team.create({
        data: {
            name: 'Team Beta',
            supervisingDoctors: ['Dr. Hazem El-Bakry', 'Dr. Sherif Mostafa'],
            teachingAssistants: ['Eng. Mariam Taha'],
            students: {
                create: [
                    { studentId: '2023005', name: 'Omar Hassan' },
                    { studentId: '2023006', name: 'Laila Mahmoud' },
                    { studentId: '2023007', name: 'Ziad Karim' },
                ],
            },
        },
        include: { students: true },
    });
    const teamGamma = await prisma.team.create({
        data: {
            name: 'Team Gamma',
            supervisingDoctors: ['Dr. Hazem El-Bakry', 'Dr. Reham Hosny'],
            teachingAssistants: ['Eng. Omar Farouk'],
            students: {
                create: [
                    { studentId: '2023008', name: 'Salma Nabil' },
                    { studentId: '2023009', name: 'Mostafa Fathy' },
                    { studentId: '2023010', name: 'Hala Samir' },
                ],
            },
        },
        include: { students: true },
    });
    console.log(`Created 3 teams: ${teamAlpha.name}, ${teamBeta.name}, ${teamGamma.name}`);
    const eval1 = await prisma.evaluation.create({
        data: {
            name: 'Project Evaluation',
            period: 'Term 1',
            createdBy: 'Dr. Hazem El-Bakry',
            criteria: {
                create: [
                    { name: 'Oral', maxScore: 20, order: 1 },
                    { name: 'Practical', maxScore: 30, order: 2 },
                    { name: 'Coursework', maxScore: 50, order: 3 },
                ],
            },
        },
        include: { criteria: true },
    });
    const eval2 = await prisma.evaluation.create({
        data: {
            name: 'Graduation Project Evaluation',
            period: 'Yearly',
            createdBy: 'Dr. Hazem El-Bakry',
            criteria: {
                create: [
                    { name: 'Community Contribution', maxScore: 30, order: 1 },
                    { name: 'Implementation', maxScore: 40, order: 2 },
                    { name: 'Documentation', maxScore: 30, order: 3 },
                ],
            },
        },
        include: { criteria: true },
    });
    console.log(`Created Evaluations: "${eval1.name}" & "${eval2.name}"`);
    const oralCrit = eval1.criteria.find((c) => c.name === 'Oral');
    const practicalCrit = eval1.criteria.find((c) => c.name === 'Practical');
    const courseworkCrit = eval1.criteria.find((c) => c.name === 'Coursework');
    const alphaStudents = teamAlpha.students;
    const ahmed = alphaStudents.find((s) => s.studentId === '2023001');
    const mohamed = alphaStudents.find((s) => s.studentId === '2023002');
    const sara = alphaStudents.find((s) => s.studentId === '2023003');
    await prisma.studentEvaluation.createMany({
        data: [
            { studentId: ahmed.id, criterionId: oralCrit.id, score: 18 },
            { studentId: ahmed.id, criterionId: practicalCrit.id, score: 25 },
            { studentId: ahmed.id, criterionId: courseworkCrit.id, score: 45 },
            { studentId: mohamed.id, criterionId: oralCrit.id, score: 15 },
            { studentId: mohamed.id, criterionId: practicalCrit.id, score: 28 },
            { studentId: mohamed.id, criterionId: courseworkCrit.id, score: 40 },
            { studentId: sara.id, criterionId: oralCrit.id, score: 20 },
            { studentId: sara.id, criterionId: practicalCrit.id, score: 30 },
            { studentId: sara.id, criterionId: courseworkCrit.id, score: 48 },
        ],
    });
    const commCrit = eval2.criteria.find((c) => c.name === 'Community Contribution');
    const implCrit = eval2.criteria.find((c) => c.name === 'Implementation');
    const docCrit = eval2.criteria.find((c) => c.name === 'Documentation');
    await prisma.studentEvaluation.createMany({
        data: [
            { studentId: ahmed.id, criterionId: commCrit.id, score: 25 },
            { studentId: ahmed.id, criterionId: implCrit.id, score: 35 },
            { studentId: ahmed.id, criterionId: docCrit.id, score: 28 },
            { studentId: mohamed.id, criterionId: commCrit.id, score: 20 },
            { studentId: mohamed.id, criterionId: implCrit.id, score: 30 },
            { studentId: sara.id, criterionId: commCrit.id, score: 28 },
            { studentId: sara.id, criterionId: implCrit.id, score: 38 },
            { studentId: sara.id, criterionId: docCrit.id, score: 30 },
        ],
    });
    console.log('Seed completed successfully!');
}
main()
    .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map
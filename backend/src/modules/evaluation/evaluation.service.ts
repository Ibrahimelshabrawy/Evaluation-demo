import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';
import { SaveScoresDto } from './dto/save-scores.dto';
import { ExcelService, ExcelTeamData } from './excel.service';

@Injectable()
export class EvaluationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly excelService: ExcelService,
  ) {}

  async createEvaluation(dto: CreateEvaluationDto) {
    if (!dto.criteria || dto.criteria.length === 0) {
      throw new BadRequestException('At least one criterion is required');
    }

    return this.prisma.evaluation.create({
      data: {
        name: dto.name,
        period: dto.period,
        createdBy: dto.createdBy || 'Dr. Hazem El-Bakry',
        criteria: {
          create: dto.criteria.map((c, index) => ({
            name: c.name,
            maxScore: c.maxScore,
            order: c.order ?? index + 1,
          })),
        },
      },
      include: {
        criteria: {
          orderBy: { order: 'asc' },
        },
      },
    });
  }

  async getEvaluations() {
    return this.prisma.evaluation.findMany({
      include: {
        criteria: {
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getEvaluationById(id: string) {
    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id },
      include: {
        criteria: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!evaluation) {
      throw new NotFoundException(`Evaluation with ID ${id} not found`);
    }

    return evaluation;
  }

  async getTeamEvaluation(teamId: string, evaluationId: string): Promise<ExcelTeamData> {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: {
        students: {
          orderBy: { studentId: 'asc' },
        },
      },
    });

    if (!team) {
      throw new NotFoundException(`Team with ID ${teamId} not found`);
    }

    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id: evaluationId },
      include: {
        criteria: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!evaluation) {
      throw new NotFoundException(`Evaluation with ID ${evaluationId} not found`);
    }

    const studentIds = team.students.map((s) => s.id);
    const criterionIds = evaluation.criteria.map((c) => c.id);

    // Fetch existing scores for this team's students and this evaluation's criteria
    const savedScores = await this.prisma.studentEvaluation.findMany({
      where: {
        studentId: { in: studentIds },
        criterionId: { in: criterionIds },
      },
    });

    // Map into score lookup map [studentId][criterionId] -> score
    const scoreMap: Record<string, Record<string, number>> = {};
    for (const scoreRow of savedScores) {
      if (!scoreMap[scoreRow.studentId]) {
        scoreMap[scoreRow.studentId] = {};
      }
      scoreMap[scoreRow.studentId][scoreRow.criterionId] = scoreRow.score;
    }

    const studentsFormatted = team.students.map((student) => {
      const studentScores: Record<string, number | null> = {};
      evaluation.criteria.forEach((criterion) => {
        studentScores[criterion.id] =
          scoreMap[student.id]?.[criterion.id] ?? null;
      });

      return {
        id: student.id,
        name: student.name,
        studentId: student.studentId,
        scores: studentScores,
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
        id: evaluation.id,
        name: evaluation.name,
        period: evaluation.period,
        criteria: evaluation.criteria.map((c) => ({
          id: c.id,
          name: c.name,
          maxScore: c.maxScore,
          order: c.order,
        })),
      },
      students: studentsFormatted,
    };
  }

  async saveScores(
    teamId: string,
    evaluationId: string,
    dto: SaveScoresDto,
  ) {
    // Validate team and evaluation exist
    await this.getTeamEvaluation(teamId, evaluationId);

    // Process all score entries in a transaction
    await this.prisma.$transaction(async (tx) => {
      for (const entry of dto.scores) {
        if (
          entry.score === null ||
          entry.score === undefined ||
          isNaN(Number(entry.score))
        ) {
          // Remove score if cleared
          await tx.studentEvaluation.deleteMany({
            where: {
              studentId: entry.studentId,
              criterionId: entry.criterionId,
            },
          });
        } else {
          // Upsert score
          await tx.studentEvaluation.upsert({
            where: {
              studentId_criterionId: {
                studentId: entry.studentId,
                criterionId: entry.criterionId,
              },
            },
            create: {
              studentId: entry.studentId,
              criterionId: entry.criterionId,
              score: Number(entry.score),
            },
            update: {
              score: Number(entry.score),
            },
          });
        }
      }
    });

    return this.getTeamEvaluation(teamId, evaluationId);
  }

  async exportExcel(teamId: string, evaluationId: string) {
    const data = await this.getTeamEvaluation(teamId, evaluationId);
    const buffer = await this.excelService.generateTeamEvaluationWorkbook(data);
    const safeTeamName = data.team.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeEvalName = data.evaluation.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safeTeamName}_${safeEvalName}.xlsx`;

    return { buffer, filename };
  }
}

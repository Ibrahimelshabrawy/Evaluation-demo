import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { EvaluationService } from './evaluation.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';
import { SaveScoresDto } from './dto/save-scores.dto';

@Controller()
export class EvaluationController {
  constructor(private readonly evaluationService: EvaluationService) {}

  @Post('evaluations')
  async createEvaluation(@Body() dto: CreateEvaluationDto) {
    return this.evaluationService.createEvaluation(dto);
  }

  @Get('evaluations')
  async getEvaluations() {
    return this.evaluationService.getEvaluations();
  }

  @Get('evaluations/:id')
  async getEvaluationById(@Param('id') id: string) {
    return this.evaluationService.getEvaluationById(id);
  }

  @Get('teams/:teamId/evaluations/:evaluationId')
  async getTeamEvaluation(
    @Param('teamId') teamId: string,
    @Param('evaluationId') evaluationId: string,
  ) {
    return this.evaluationService.getTeamEvaluation(teamId, evaluationId);
  }

  @Post('teams/:teamId/evaluations/:evaluationId/scores')
  async saveScores(
    @Param('teamId') teamId: string,
    @Param('evaluationId') evaluationId: string,
    @Body() dto: SaveScoresDto,
  ) {
    return this.evaluationService.saveScores(teamId, evaluationId, dto);
  }

  @Get('teams/:teamId/evaluations/:evaluationId/excel')
  async downloadExcel(
    @Param('teamId') teamId: string,
    @Param('evaluationId') evaluationId: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.evaluationService.exportExcel(
      teamId,
      evaluationId,
    );

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Content-Length', buffer.length.toString());

    res.end(buffer);
  }
}

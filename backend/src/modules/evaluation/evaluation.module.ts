import { Module } from '@nestjs/common';
import { EvaluationController } from './evaluation.controller';
import { EvaluationService } from './evaluation.service';
import { ExcelService } from './excel.service';

@Module({
  controllers: [EvaluationController],
  providers: [EvaluationService, ExcelService],
  exports: [EvaluationService, ExcelService],
})
export class EvaluationModule {}

import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';

export interface ExcelTeamData {
  team: {
    id: string;
    name: string;
    supervisingDoctors: string[];
    teachingAssistants: string[];
  };
  evaluation: {
    id: string;
    name: string;
    period: string;
    criteria: Array<{
      id: string;
      name: string;
      maxScore: number;
      order: number;
    }>;
  };
  students: Array<{
    id: string;
    name: string;
    studentId: string;
    scores: Record<string, number | null>;
  }>;
}

@Injectable()
export class ExcelService {
  async generateTeamEvaluationWorkbook(data: ExcelTeamData): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'EduBridge System';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Team Evaluation', {
      views: [{ showGridLines: true }],
    });

    // 1. Title Banner
    worksheet.mergeCells('A1:F1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'EDUBRIDGE — TEAM EVALUATION REPORT';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' }, // Deep Blue
    };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    worksheet.getRow(1).height = 32;

    // 2. Metadata Section
    const metaRows = [
      ['Team Name:', data.team.name, '', 'Evaluation:', data.evaluation.name],
      [
        'Doctors:',
        data.team.supervisingDoctors.join(', ') || 'None',
        '',
        'Period:',
        data.evaluation.period,
      ],
      [
        'Teaching Assistants:',
        data.team.teachingAssistants.join(', ') || 'None',
        '',
        'Export Date:',
        new Date().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
      ],
    ];

    metaRows.forEach((row, idx) => {
      const rowIndex = idx + 3; // rows 3, 4, 5
      const r = worksheet.getRow(rowIndex);
      r.values = row;
      r.font = { name: 'Arial', size: 10 };

      // Label styling
      r.getCell(1).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
      r.getCell(4).font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF334155' } };
      r.height = 20;
    });

    // 3. Evaluation Table Header
    const tableHeaderRowIndex = 7;
    const headerRow = worksheet.getRow(tableHeaderRowIndex);
    const headers = ['Student Name', 'Student ID'];
    data.evaluation.criteria.forEach((c) => {
      headers.push(`${c.name} (${c.maxScore})`);
    });
    headers.push('Total');

    headerRow.values = headers;
    headerRow.height = 26;

    for (let col = 1; col <= headers.length; col++) {
      const cell = headerRow.getCell(col);
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF0F172A' }, // Slate 900
      };
      cell.alignment = { vertical: 'middle', horizontal: col <= 2 ? 'left' : 'center' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'medium', color: { argb: 'FF0F172A' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };
    }

    // 4. Data Rows
    let currentRowIndex = 8;
    data.students.forEach((student, studentIndex) => {
      const row = worksheet.getRow(currentRowIndex);
      const rowValues: any[] = [student.name, student.studentId];

      let totalScore = 0;
      let hasAnyScore = false;

      data.evaluation.criteria.forEach((c) => {
        const val = student.scores[c.id];
        if (val !== null && val !== undefined) {
          rowValues.push(val);
          totalScore += Number(val);
          hasAnyScore = true;
        } else {
          rowValues.push(''); // Empty cell if not saved
        }
      });

      rowValues.push(hasAnyScore ? totalScore : '');
      row.values = rowValues;
      row.height = 22;

      // Cell formatting & alternating background
      const isEven = studentIndex % 2 === 0;
      const rowBg = isEven ? 'FFFFFFFF' : 'FFF8FAFC';

      for (let col = 1; col <= headers.length; col++) {
        const cell = row.getCell(col);
        cell.font = { name: 'Arial', size: 10 };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: rowBg },
        };
        cell.alignment = { vertical: 'middle', horizontal: col <= 2 ? 'left' : 'center' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        };

        if (col === headers.length) {
          cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1E3A8A' } };
        }
      }

      currentRowIndex++;
    });

    // 5. Adjust Column Widths
    worksheet.columns = headers.map((header, index) => {
      let minWidth = Math.max(header.length + 5, 14);
      if (index === 0) minWidth = 24; // Student Name
      if (index === 1) minWidth = 16; // Student ID
      return { width: minWidth };
    });

    const uint8Array = await workbook.xlsx.writeBuffer();
    return Buffer.from(uint8Array);
  }
}

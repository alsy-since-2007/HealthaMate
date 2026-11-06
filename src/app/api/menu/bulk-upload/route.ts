import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { db } from '@/lib/db';

function spreadsheetToCsv(input: ArrayBuffer | Uint8Array | string, fileName = 'menu.xlsx'): string {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('<') || trimmed.includes('\n') || trimmed.includes(',')) {
      return trimmed;
    }

    try {
      const workbook = XLSX.read(Buffer.from(trimmed, 'base64'), { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      return XLSX.utils.sheet_to_csv(firstSheet);
    } catch {
      return trimmed;
    }
  }

  const workbook = XLSX.read(input, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_csv(firstSheet);
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let body: any = {};

    if (contentType.includes('application/json')) {
      body = await req.json();
    } else if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const uploadedFile = formData.get('file') || formData.get('excelFile') || formData.get('menuFile');
      if (uploadedFile && typeof uploadedFile !== 'string' && 'arrayBuffer' in uploadedFile) {
        const file = uploadedFile as File;
        const buffer = Buffer.from(await file.arrayBuffer());
        const csvContent = spreadsheetToCsv(new Uint8Array(buffer), file.name);
        body = { csvContent, month: Number(formData.get('month') || 10), year: Number(formData.get('year') || 2026) };
      }
    }

    const { csvContent, month = 10, year = 2026, excelContent, filename } = body;
    let finalCsv = typeof csvContent === 'string' ? csvContent : '';

    if (!finalCsv && typeof excelContent === 'string') {
      const base64 = excelContent.includes(',') ? excelContent.split(',')[1] : excelContent;
      const buffer = Buffer.from(base64, 'base64');
      finalCsv = spreadsheetToCsv(new Uint8Array(buffer), filename || 'menu.xlsx');
    }

    if (!finalCsv || typeof finalCsv !== 'string') {
      return NextResponse.json({ success: false, error: 'Excel or CSV content is required.' }, { status: 400 });
    }

    const updatedMenu = db.bulkUploadMenuFromCsv(finalCsv, month, year);

    return NextResponse.json({
      success: true,
      message: 'Bulk Excel/CSV menu upload parsed and integrated successfully.',
      menu: updatedMenu
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import * as XLSX from 'xlsx';

export async function POST(request: Request) {
  const session = await getAuthSession(request);
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || file.size > 5 * 1024 * 1024 || !/\.(xlsx?|csv)$/i.test(file.name)) return NextResponse.json({ error: 'Choose a CSV or Excel file smaller than 5 MB.' }, { status: 400 });
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', sheetRows: 2002 });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const table = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: false });
    if (table.length > 2001) return NextResponse.json({ error: 'Import at most 2,000 rows per file.' }, { status: 400 });
    return NextResponse.json({ table });
  } catch { return NextResponse.json({ error: 'This statement could not be read. Check the file format.' }, { status: 400 }); }
}

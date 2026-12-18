import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { getAuthSession } from '@/lib/auth-helpers';
import { mobileResponse } from '@/lib/server/mobile-response';
import { uploadReceipt } from '@/lib/server/mobile-receipts';
import { getUploadDir } from '@/lib/server/upload';

export async function POST(request: Request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (new URL(request.url).searchParams.get('mobile') === '1') return mobileResponse(() => uploadReceipt(request, session.user.id));
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Create unique filename
    const timestamp = Date.now();
    const originalName = file.name.replace(/[^a-zA-Z0-9.-]/g, '');
    const filename = `${timestamp}-${originalName}`;
    
    const uploadDir = getUploadDir();
    await mkdir(uploadDir, { recursive: true });

    const path = join(uploadDir, filename);
    await writeFile(path, buffer);
    
    // Return the public URL path
    return NextResponse.json({ success: true, url: `/api/v1/uploads/${filename}` });
    
  } catch (err: any) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}

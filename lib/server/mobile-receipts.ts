import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { MobileError } from './mobile-validation';
export async function uploadReceipt(request: Request, userId: string) {
  if (Number(request.headers.get('content-length') || 0) > 9 * 1024 * 1024) throw new MobileError('Receipt must be smaller than 8 MB.');
  const file = (await request.formData()).get('file');
  if (!(file instanceof File) || file.size > 8 * 1024 * 1024) throw new MobileError('Choose an image smaller than 8 MB.');
  const bytes = Buffer.from(await file.arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (!jpeg && !png) throw new MobileError('Choose a JPEG or PNG receipt.');
  const filename = `${randomUUID()}.${jpeg ? 'jpg' : 'png'}`;
  const directory = join(process.cwd(), 'private-receipts', userId);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, filename), bytes, { flag: 'wx' });
  return { url: `/api/v1/receipts/${userId}/${filename}` };
}

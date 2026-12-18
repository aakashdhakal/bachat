import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';
import { join } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import { getUploadDir } from '@/lib/server/upload';

export async function GET(req: Request) {
  try {
    const session = await getAuthSession(req);
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    
    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        phone: user.phone
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthSession(req);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const name = formData.get('name') as string;
    const phone = formData.get('phone') as string;
    const image = formData.get('image') as File | null;

    // We fetch the current user to retain their existing image if no new one is provided
    const currentUser = await prisma.user.findUnique({
      where: { id: session.user.id }
    });

    let imageUrl = currentUser?.image;

    if (image && image.size > 0) {
      if (image.size > 5 * 1024 * 1024 || !/\.(png|jpe?g|webp)$/i.test(image.name)) return NextResponse.json({ error: 'Choose a PNG, JPEG or WebP image smaller than 5 MB.' }, { status: 400 });
      const bytes = await image.arrayBuffer();
      const buffer = Buffer.from(bytes);
      
      const uploadDir = getUploadDir();
      const ext = image.name.split('.').pop() || 'png';
      const filename = `avatar-${session.user.id}-${Date.now()}.${ext}`;
      
      await mkdir(uploadDir, { recursive: true });
      await writeFile(join(uploadDir, filename), buffer);
      
      imageUrl = `/api/v1/uploads/${filename}`;
    }

    const updateData: any = {};
    if (name !== null) updateData.name = name;
    if (phone !== null) updateData.phone = phone;
    if (imageUrl !== undefined) updateData.image = imageUrl;

    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData
    });

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        image: updatedUser.image,
        phone: updatedUser.phone
      }
    });

  } catch (error: any) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

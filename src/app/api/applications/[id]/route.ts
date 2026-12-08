import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Sign in with Google to modify data' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.application.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: 'Application not found' },
        { status: 404 }
      );
    }

    const body = (await request.json()) as {
      status?: string;
      notes?: string;
    };

    const data: { status?: string; notes?: string } = {};
    if (typeof body.status === 'string') data.status = body.status;
    if (typeof body.notes === 'string') data.notes = body.notes;

    const updated = await prisma.application.update({
      where: { id: existing.id },
      data,
      include: {
        timeline: {
          orderBy: { receivedAt: 'asc' },
        },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('PATCH /api/applications/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to update application' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Sign in with Google to modify data' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const existing = await prisma.application.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: 'Application not found' },
        { status: 404 }
      );
    }

    await prisma.application.delete({
      where: { id: existing.id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/applications/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to delete application' },
      { status: 500 }
    );
  }
}

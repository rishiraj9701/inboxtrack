import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      status?: string;
      notes?: string;
    };

    const data: { status?: string; notes?: string } = {};
    if (typeof body.status === 'string') data.status = body.status;
    if (typeof body.notes === 'string') data.notes = body.notes;

    const updated = await prisma.application.update({
      where: { id },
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
    const { id } = await context.params;
    await prisma.application.delete({
      where: { id },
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

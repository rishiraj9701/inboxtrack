import { connection, NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { CreateApplicationInput } from '@/types/application';

export async function GET() {
  await connection();
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({
        isDemo: true,
        user: null,
        applications: [],
      });
    }

    const applications = await prisma.application.findMany({
      where: { userId: user.id },
      include: {
        timeline: {
          orderBy: { receivedAt: 'asc' },
        },
      },
      orderBy: [{ lastUpdatedAt: 'desc' }, { appliedAt: 'desc' }],
    });

    return NextResponse.json({
      isDemo: false,
      user: {
        email: user.email,
        lastSyncedAt: user.lastSyncedAt ? user.lastSyncedAt.toISOString() : null,
      },
      applications,
    });
  } catch (error) {
    console.error('GET /api/applications error:', error);
    return NextResponse.json(
      { error: 'Failed to load applications' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Sign in with Google to modify data' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as CreateApplicationInput;

    if (!body.company?.trim() || !body.role?.trim()) {
      return NextResponse.json(
        { error: 'Company and role are required' },
        { status: 400 }
      );
    }

    const created = await prisma.application.create({
      data: {
        userId: user.id,
        company: body.company.trim(),
        role: body.role.trim(),
        platform: body.platform || 'MANUAL',
        status: body.status || 'APPLIED',
        appliedAt: body.appliedAt ? new Date(body.appliedAt) : new Date(),
        location: body.location?.trim() || null,
        compensation: body.compensation?.trim() || null,
        contactEmail: body.contactEmail?.trim() || null,
        contactName: body.contactName?.trim() || null,
        notes: body.notes?.trim() || '',
        isManual: true,
      },
      include: {
        timeline: true,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('POST /api/applications error:', error);
    return NextResponse.json(
      { error: 'Failed to create application' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { getGoogleAuthUrl } from '@/lib/gmail';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const url = getGoogleAuthUrl();
    return NextResponse.redirect(url);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to initialize Google OAuth';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { connection, NextResponse } from 'next/server';
import { getGoogleAuthUrl } from '@/lib/gmail';

export async function GET() {
  await connection();
  try {
    const url = getGoogleAuthUrl();
    return NextResponse.redirect(url);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to initialize Google OAuth';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

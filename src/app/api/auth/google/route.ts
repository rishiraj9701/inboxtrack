import { connection, NextRequest, NextResponse } from 'next/server';
import { getGoogleAuthUrl } from '@/lib/gmail';

export async function GET(request: NextRequest) {
  await connection();
  try {
    const url = getGoogleAuthUrl(request.nextUrl.origin);
    return NextResponse.redirect(url);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to initialize Google OAuth';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

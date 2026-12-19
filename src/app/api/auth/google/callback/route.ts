import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { createOAuth2Client } from '@/lib/gmail';
import { prisma } from '@/lib/prisma';
import { setSessionCookie } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const errorParam = request.nextUrl.searchParams.get('error');

  if (errorParam) {
    return NextResponse.redirect(
      new URL(`/?auth_error=${encodeURIComponent(errorParam)}`, request.url)
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL('/?auth_error=missing_code', request.url)
    );
  }

  try {
    const oauth2Client = createOAuth2Client(request.nextUrl.origin);
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    if (
      tokens.scope &&
      !tokens.scope.includes('https://www.googleapis.com/auth/gmail.readonly')
    ) {
      return NextResponse.redirect(
        new URL('/?auth_error=insufficient_scope', request.url)
      );
    }

    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: userInfo } = await oauth2.userinfo.get();
    const email = userInfo.email;

    if (!email) {
      return NextResponse.redirect(
        new URL('/?auth_error=missing_email', request.url)
      );
    }

    const allowedEmail = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
    if (allowedEmail && email.toLowerCase() !== allowedEmail) {
      return NextResponse.json(
        { error: 'Access denied: this Google account is not authorized.' },
        { status: 403 }
      );
    }

    const user = await prisma.user.upsert({
      where: { email },
      update: {
        ...(tokens.access_token ? { accessToken: tokens.access_token } : {}),
        ...(tokens.refresh_token ? { refreshToken: tokens.refresh_token } : {}),
        ...(tokens.expiry_date
          ? { tokenExpiry: new Date(tokens.expiry_date) }
          : {}),
      },
      create: {
        email,
        accessToken: tokens.access_token ?? null,
        refreshToken: tokens.refresh_token ?? null,
        tokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        parserConfig: {
          create: {},
        },
      },
    });

    const response = NextResponse.redirect(new URL('/?connected=1', request.url));
    setSessionCookie(response, user.id);
    return response;
  } catch (error) {
    console.error('Google OAuth callback error:', error);
    const reason =
      error instanceof Error
        ? error.message.replace(/\s+/g, ' ').slice(-250)
        : 'unknown';
    return NextResponse.redirect(
      new URL(
        `/?auth_error=oauth_failed&reason=${encodeURIComponent(reason)}`,
        request.url
      )
    );
  }
}

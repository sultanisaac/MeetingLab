import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/domain/constants';
import { verifySessionCookie } from '@/server/auth/cookie';

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isPortal = pathname.startsWith('/portal');
  const isAdmin = pathname.startsWith('/admin');

  if (!isPortal && !isAdmin) {
    return NextResponse.next();
  }

  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionCookie(rawCookie);

  if (!session) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdmin && session.role !== 'admin') {
    return NextResponse.redirect(new URL('/portal', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/portal/:path*', '/admin/:path*'],
};


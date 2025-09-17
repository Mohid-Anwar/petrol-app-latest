import { updateSession } from "@/lib/supabase/middleware";
import { type NextRequest } from "next/server";

export async function middleware(request: any) {
  // Skip authentication for API routes
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return;
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - api/ (API routes) - Added this exclusion
     */
    "/((?!_next/static|_next/image|favicon.ico|api/).*)",
  ],
};

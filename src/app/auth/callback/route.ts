import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const token_hash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type");

  const response = NextResponse.redirect(new URL("/daily", request.url));

  if (code || (token_hash && type)) {
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return cookieStore.get(name)?.value;
          },
          set(name: string, value: string, options: Record<string, unknown>) {
            response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2]);
          },
          remove(name: string, options: Record<string, unknown>) {
            response.cookies.set(name, "", options as Parameters<typeof response.cookies.set>[2]);
          },
        },
      }
    );

    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
    } else if (token_hash && type) {
      await supabase.auth.verifyOtp({
        token_hash,
        type: type as "magiclink" | "email",
      });
    }
  }

  return response;
}

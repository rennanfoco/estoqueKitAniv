import { NextResponse } from "next/server";
import { COOKIE } from "@/modules/auth/constantes";
import type { NextRequest } from "next/server";

// Barreira grosseira: sem cookie de sessão -> /login. A validação real da assinatura é feita
// em exigirUsuario() (páginas, ações e rotas), que consulta o banco.
export function proxy(req: NextRequest) {
  if (!req.cookies.has(COOKIE)) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!login|api/sync|_next|favicon.ico).*)"] };

import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/auth/signin",
  },
});

export const config = {
  matcher: [
    /*
     * Protege todo excepto:
     * - /auth/* (páginas de inicio de sesión / registro)
     * - /api/auth/* (NextAuth + registro)
     * - /invitacion/* (se ve sin cuenta; ofrece registrarse o iniciar sesión)
     * - Archivos internos y estáticos de Next.js
     */
    "/((?!auth|api/auth|invitacion|_next/static|_next/image|favicon.ico|icon.svg).*)",
  ],
};

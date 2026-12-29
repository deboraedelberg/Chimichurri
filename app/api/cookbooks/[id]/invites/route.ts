import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { INVITE_TTL_DAYS, getCookbookRole } from "@/lib/cookbooks";
import { EmailNotConfiguredError, sendInviteEmail } from "@/lib/email";

type Params = { params: { id: string } };

const schema = z.object({
  role: z.enum(["admin", "member"]).default("member"),
  email: z.string().trim().toLowerCase().email("Email inválido").optional(),
});

export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const role = await getCookbookRole(params.id, session.user.id);
  if (!role) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (role !== "admin") {
    return NextResponse.json({ error: "Solo un admin puede invitar" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Datos inválidos" },
      { status: 400 }
    );
  }

  const invite = await prisma.cookbookInvite.create({
    data: {
      cookbook_id: params.id,
      created_by_id: session.user.id,
      role: parsed.data.role,
      email: parsed.data.email ?? null,
      token: randomBytes(24).toString("base64url"),
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  const url = new URL(`/invitacion/${invite.token}`, req.url).toString();

  // Si el email falla, la invitación queda creada y se devuelve el link
  // para que el admin lo pueda mandar a mano.
  let emailError: string | null = null;
  if (parsed.data.email) {
    try {
      const [cookbook, inviter] = await Promise.all([
        prisma.cookbook.findUniqueOrThrow({ where: { id: params.id }, select: { name: true } }),
        prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true, email: true } }),
      ]);
      await sendInviteEmail({
        to: parsed.data.email,
        inviterName: inviter?.name?.split(" ")[0] ?? inviter?.email ?? "Alguien",
        cookbookName: cookbook.name,
        url,
      });
    } catch (err) {
      console.error("No se pudo enviar el email de invitación", err);
      emailError =
        err instanceof EmailNotConfiguredError
          ? "El envío de emails no está configurado todavía. Mandale el link a mano."
          : "No pudimos enviar el email. Mandale el link a mano.";
    }
  }

  return NextResponse.json(
    {
      id: invite.id,
      role: invite.role,
      email: invite.email,
      expiresAt: invite.expiresAt,
      url,
      emailError,
    },
    { status: 201 }
  );
}

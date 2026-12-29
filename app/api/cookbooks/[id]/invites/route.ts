import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { INVITE_TTL_DAYS, getCookbookRole } from "@/lib/cookbooks";

type Params = { params: { id: string } };

const schema = z.object({ role: z.enum(["admin", "member"]).default("member") });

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
    return NextResponse.json({ error: "Rol inválido" }, { status: 400 });
  }

  const invite = await prisma.cookbookInvite.create({
    data: {
      cookbook_id: params.id,
      created_by_id: session.user.id,
      role: parsed.data.role,
      token: randomBytes(24).toString("base64url"),
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  return NextResponse.json(
    {
      id: invite.id,
      role: invite.role,
      expiresAt: invite.expiresAt,
      url: new URL(`/invitacion/${invite.token}`, req.url).toString(),
    },
    { status: 201 }
  );
}

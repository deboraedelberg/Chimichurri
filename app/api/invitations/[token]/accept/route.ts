import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getValidInvite, setActiveCookbookCookie } from "@/lib/cookbooks";

type Params = { params: { token: string } };

export async function POST(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const invite = await getValidInvite(params.token);
  if (!invite) {
    return NextResponse.json(
      { error: "La invitación venció o ya no es válida" },
      { status: 410 }
    );
  }

  // Si ya era miembro no le bajamos el rol.
  await prisma.cookbookMember.upsert({
    where: {
      cookbook_id_user_id: { cookbook_id: invite.cookbook_id, user_id: session.user.id },
    },
    create: { cookbook_id: invite.cookbook_id, user_id: session.user.id, role: invite.role },
    update: {},
  });

  setActiveCookbookCookie(invite.cookbook_id);
  return NextResponse.json({ cookbookId: invite.cookbook_id });
}

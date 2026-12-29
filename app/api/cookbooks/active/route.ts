import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getCookbookRole, setActiveCookbookCookie } from "@/lib/cookbooks";

const schema = z.object({ id: z.string().min(1) });

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const role = await getCookbookRole(parsed.data.id, session.user.id);
  if (!role) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  setActiveCookbookCookie(parsed.data.id);
  return NextResponse.json({ ok: true });
}

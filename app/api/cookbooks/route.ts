import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  cookbookNameSchema,
  createCookbook,
  getActiveCookbook,
  getUserCookbooks,
  setActiveCookbookCookie,
} from "@/lib/cookbooks";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const active = await getActiveCookbook(session.user.id);
  const cookbooks = await getUserCookbooks(session.user.id);
  return NextResponse.json({ activeId: active.id, cookbooks });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const parsed = cookbookNameSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Datos inválidos" },
      { status: 400 }
    );
  }

  const cookbook = await createCookbook(session.user.id, parsed.data.name);
  setActiveCookbookCookie(cookbook.id);
  return NextResponse.json({ id: cookbook.id, name: cookbook.name }, { status: 201 });
}

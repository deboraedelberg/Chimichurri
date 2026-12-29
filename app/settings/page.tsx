import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveCookbook, type CookbookRole } from "@/lib/cookbooks";
import { SettingsSections } from "@/components/SettingsSections";
import { CookbookSettings } from "@/components/CookbookSettings";

export const dynamic = "force-dynamic";

export const metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, provider: true },
  });
  if (!user) redirect("/auth/signin");

  const cookbook = await getActiveCookbook(session.user.id);
  const [members, invites, recipeCount] = await Promise.all([
    prisma.cookbookMember.findMany({
      where: { cookbook_id: cookbook.id },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
      orderBy: { joinedAt: "asc" },
    }),
    cookbook.role === "admin"
      ? prisma.cookbookInvite.findMany({
          where: { cookbook_id: cookbook.id, revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    prisma.recipe.count({ where: { cookbook_id: cookbook.id } }),
  ]);

  return (
    <main className="container max-w-2xl space-y-6 py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Configuración</h1>
        <p className="text-muted-foreground">
          Tu recetario, tu cuenta, apariencia y preferencias de cocina.
        </p>
      </div>
      <CookbookSettings
        key={cookbook.id}
        cookbookId={cookbook.id}
        name={cookbook.name}
        myRole={cookbook.role}
        myUserId={session.user.id}
        recipeCount={recipeCount}
        members={members.map((m) => ({
          userId: m.user.id,
          name: m.user.name,
          email: m.user.email,
          image: m.user.image,
          role: m.role as CookbookRole,
        }))}
        invites={invites.map((i) => ({
          id: i.id,
          token: i.token,
          email: i.email,
          role: i.role as CookbookRole,
          expiresAt: i.expiresAt.toISOString(),
        }))}
      />
      <SettingsSections
        name={user.name ?? ""}
        email={user.email ?? ""}
        provider={user.provider}
      />
    </main>
  );
}

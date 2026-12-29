import Link from "next/link";
import { ChefHat } from "@/components/icons";

import { auth } from "@/lib/auth";
import { getCookbookRole, getValidInvite } from "@/lib/cookbooks";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AcceptInviteButton } from "./AcceptInviteButton";

export const dynamic = "force-dynamic";

export const metadata = { title: "Invitación" };

export default async function InvitationPage({ params }: { params: { token: string } }) {
  const [session, invite] = await Promise.all([auth(), getValidInvite(params.token)]);
  const userId = session?.user?.id;

  if (!invite) {
    return (
      <Shell>
        <CardHeader className="items-center text-center">
          <ChefHat className="h-10 w-10 text-primary" />
          <CardTitle>Esta invitación ya no es válida</CardTitle>
          <CardDescription>
            Puede que haya vencido o que la hayan revocado. Pedile a quien te invitó un link nuevo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" className="w-full">
            <Link href="/">Ir al inicio</Link>
          </Button>
        </CardContent>
      </Shell>
    );
  }

  const inviter = invite.created_by.name?.split(" ")[0] ?? "Alguien";
  const callbackUrl = encodeURIComponent(`/invitacion/${params.token}`);
  const alreadyMember = userId ? Boolean(await getCookbookRole(invite.cookbook_id, userId)) : false;

  return (
    <Shell>
      <CardHeader className="items-center text-center">
        <ChefHat className="h-10 w-10 text-primary" />
        <CardTitle>{inviter} te invitó a «{invite.cookbook.name}»</CardTitle>
        <CardDescription>Un espacio para compartir recetas con tu familia</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {userId ? (
          <AcceptInviteButton
            token={params.token}
            label={alreadyMember ? "Ir al recetario" : "Unirme al recetario"}
          />
        ) : (
          <>
            <Button asChild className="w-full">
              <Link href={`/auth/signup?callbackUrl=${callbackUrl}`}>Crear cuenta y unirme</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href={`/auth/signin?callbackUrl=${callbackUrl}`}>Ya tengo cuenta</Link>
            </Button>
          </>
        )}
      </CardContent>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="container flex min-h-[calc(100vh-4rem)] items-center justify-center py-8">
      <Card className="w-full max-w-md">{children}</Card>
    </div>
  );
}

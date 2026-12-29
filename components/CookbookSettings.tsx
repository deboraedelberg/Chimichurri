"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Check, Copy, Loader2, Share2, Trash2, Users } from "@/components/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { CookbookRole } from "@/lib/cookbooks";

export interface CookbookMemberView {
  userId: string;
  name: string | null;
  email: string | null;
  image: string | null;
  role: CookbookRole;
}

export interface CookbookInviteView {
  id: string;
  token: string;
  role: CookbookRole;
  expiresAt: string;
}

interface CookbookSettingsProps {
  cookbookId: string;
  name: string;
  myRole: CookbookRole;
  myUserId: string;
  members: CookbookMemberView[];
  invites: CookbookInviteView[];
}

const ROLE_LABEL: Record<CookbookRole, string> = {
  admin: "Admin",
  member: "Miembro",
};

function initials(name: string | null, email: string | null) {
  return (name ?? email ?? "?")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function inviteUrl(token: string) {
  return `${window.location.origin}/invitacion/${token}`;
}

async function request(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Algo salió mal");
  return data;
}

export function CookbookSettings({
  cookbookId,
  name: initialName,
  myRole,
  myUserId,
  members,
  invites,
}: CookbookSettingsProps) {
  const router = useRouter();
  const isAdmin = myRole === "admin";
  const base = `/api/cookbooks/${cookbookId}`;

  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [inviteRole, setInviteRole] = useState<CookbookRole>("member");
  const [newInviteUrl, setNewInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await action();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal");
    } finally {
      setBusy(null);
    }
  }

  function rename(e: React.FormEvent) {
    e.preventDefault();
    run("rename", () => request(base, "PATCH", { name }));
  }

  function createInvite() {
    run("invite", async () => {
      const data = await request(`${base}/invites`, "POST", { role: inviteRole });
      setNewInviteUrl(data.url);
    });
  }

  async function copy(url: string) {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied((c) => (c === url ? null : c)), 2000);
  }

  async function share(url: string) {
    if (navigator.share) {
      await navigator
        .share({ title: `Sumate a «${initialName}»`, text: "Te invito a nuestro recetario familiar", url })
        .catch(() => {});
    } else {
      await copy(url);
    }
  }

  function leave() {
    run("leave", async () => {
      await request(`${base}/members/${myUserId}`, "DELETE");
      router.push("/");
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Users className="h-5 w-5" />
          Recetario «{initialName}»
        </CardTitle>
        <CardDescription>
          Quiénes pueden ver y editar las recetas de este recetario.
          {isAdmin ? " Como admin, podés invitar gente y cambiar sus roles." : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {isAdmin && (
          <form onSubmit={rename} className="flex gap-2">
            <Input
              aria-label="Nombre del recetario"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
            <Button
              type="submit"
              variant="outline"
              disabled={busy === "rename" || !name.trim() || name.trim() === initialName}
            >
              {busy === "rename" && <Loader2 className="animate-spin" />}
              Renombrar
            </Button>
          </form>
        )}

        <ul className="space-y-3">
          {members.map((member) => {
            const isMe = member.userId === myUserId;
            return (
              <li key={member.userId} className="flex items-center gap-3">
                <Avatar className="h-9 w-9">
                  {member.image && <AvatarImage src={member.image} alt="" />}
                  <AvatarFallback className="text-xs">
                    {initials(member.name, member.email)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {member.name ?? member.email}
                    {isMe && <span className="text-muted-foreground"> (vos)</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                </div>
                {isAdmin && !isMe ? (
                  <>
                    <Select
                      value={member.role}
                      disabled={busy !== null}
                      onValueChange={(role) =>
                        run(`role-${member.userId}`, () =>
                          request(`${base}/members/${member.userId}`, "PATCH", { role })
                        )
                      }
                    >
                      <SelectTrigger className="h-8 w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">{ROLE_LABEL.admin}</SelectItem>
                        <SelectItem value="member">{ROLE_LABEL.member}</SelectItem>
                      </SelectContent>
                    </Select>
                    <RemoveMemberButton
                      name={member.name ?? member.email ?? "esta persona"}
                      busy={busy === `remove-${member.userId}`}
                      onConfirm={() =>
                        run(`remove-${member.userId}`, () =>
                          request(`${base}/members/${member.userId}`, "DELETE")
                        )
                      }
                    />
                  </>
                ) : (
                  <Badge variant="secondary">{ROLE_LABEL[member.role]}</Badge>
                )}
              </li>
            );
          })}
        </ul>

        {isAdmin && (
          <>
            <Separator />
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium">Invitar</p>
                <p className="text-sm text-muted-foreground">
                  Generá un link y mandalo por WhatsApp o donde quieras. Vence en 7 días y
                  sirve para varias personas.
                </p>
              </div>
              <div className="flex gap-2">
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as CookbookRole)}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Como miembro</SelectItem>
                    <SelectItem value="admin">Como admin</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="button" onClick={createInvite} disabled={busy === "invite"}>
                  {busy === "invite" && <Loader2 className="animate-spin" />}
                  Generar link
                </Button>
              </div>
              {inviteRole === "admin" && (
                <p className="text-xs text-muted-foreground">
                  Los admins también pueden invitar a otras personas.
                </p>
              )}

              {newInviteUrl && (
                <InviteLinkRow
                  url={newInviteUrl}
                  copied={copied === newInviteUrl}
                  onCopy={() => copy(newInviteUrl)}
                  onShare={() => share(newInviteUrl)}
                />
              )}

              {invites.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Links activos
                  </p>
                  <ul className="space-y-2">
                    {invites.map((invite) => (
                      <li
                        key={invite.id}
                        className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <p>{invite.role === "admin" ? "Como admin" : "Como miembro"}</p>
                          <p className="text-xs text-muted-foreground">
                            Vence el{" "}
                            {new Date(invite.expiresAt).toLocaleDateString("es-AR", {
                              day: "numeric",
                              month: "long",
                            })}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Copiar link"
                          onClick={() => copy(inviteUrl(invite.token))}
                        >
                          {copied === inviteUrl(invite.token) ? <Check /> : <Copy />}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() =>
                            run(`revoke-${invite.id}`, () =>
                              request(`${base}/invites/${invite.id}`, "DELETE")
                            )
                          }
                        >
                          Revocar
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>
        )}

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Separator />
        <Button
          type="button"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          disabled={busy === "leave"}
          onClick={leave}
        >
          {busy === "leave" && <Loader2 className="animate-spin" />}
          Salir de este recetario
        </Button>
      </CardContent>
    </Card>
  );
}

function InviteLinkRow({
  url,
  copied,
  onCopy,
  onShare,
}: {
  url: string;
  copied: boolean;
  onCopy: () => void;
  onShare: () => void;
}) {
  return (
    <div className="flex gap-2">
      <Input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      <Button type="button" variant="outline" size="icon" aria-label="Copiar link" onClick={onCopy}>
        {copied ? <Check /> : <Copy />}
      </Button>
      <Button type="button" variant="outline" size="icon" aria-label="Compartir link" onClick={onShare}>
        <Share2 />
      </Button>
    </div>
  );
}

function RemoveMemberButton({
  name,
  busy,
  onConfirm,
}: {
  name: string;
  busy: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={`Sacar a ${name}`}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Sacar a {name}?</DialogTitle>
          <DialogDescription>
            Va a dejar de ver las recetas de este recetario. Las recetas que subió se quedan.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() => {
              onConfirm();
              setOpen(false);
            }}
          >
            Sacar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { type FormEvent, useState } from "react";
import { useSession } from "next-auth/react";
import { Loader2, Trash2, User } from "@/components/icons";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { CommentDTO } from "@/lib/types";

function initials(name?: string | null) {
  if (!name) return null;
  const parts = name.trim().split(/\s+/).slice(0, 2);
  const letters = parts.map((p) => p[0]?.toUpperCase()).join("");
  return letters || null;
}

function formatCommentDate(iso: string) {
  return new Date(iso).toLocaleString("es", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function createComment(recipeId: string, content: string, parentId: string | null) {
  const res = await fetch(`/api/recipes/${recipeId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, parentId }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? "No se pudo publicar el comentario");
  }
  return (await res.json()) as CommentDTO;
}

/** Inserta un comentario nuevo en el árbol, como raíz o como respuesta anidada. */
function insertComment(list: CommentDTO[], comment: CommentDTO): CommentDTO[] {
  if (!comment.parentId) return [...list, comment];
  return list.map((c) =>
    c.id === comment.parentId
      ? { ...c, replies: [...c.replies, comment] }
      : { ...c, replies: insertComment(c.replies, comment) }
  );
}

/** Saca un comentario (y a sus respuestas, si tenía) del árbol. */
function removeComment(list: CommentDTO[], id: string): CommentDTO[] {
  return list
    .filter((c) => c.id !== id)
    .map((c) => ({ ...c, replies: removeComment(c.replies, id) }));
}

async function deleteComment(id: string) {
  const res = await fetch(`/api/comments/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? "No se pudo eliminar el comentario");
  }
}

function CommentAvatar({
  image,
  name,
  className,
}: {
  image?: string | null;
  name?: string | null;
  className?: string;
}) {
  const letters = initials(name);
  return (
    <Avatar className={className}>
      {image && <AvatarImage src={image} alt="" />}
      <AvatarFallback className="text-xs font-medium">
        {letters ?? <User className="h-4 w-4" />}
      </AvatarFallback>
    </Avatar>
  );
}

function CommentItem({
  comment,
  recipeId,
  onReply,
  onDelete,
}: {
  comment: CommentDTO;
  recipeId: string;
  onReply: (comment: CommentDTO) => void;
  onDelete: (id: string) => void;
}) {
  const { data: session } = useSession();
  const [replying, setReplying] = useState(false);
  const [replyContent, setReplyContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const canDelete = session?.user?.id === comment.author.id;

  async function handleReplySubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = replyContent.trim();
    if (!trimmed) return;
    setPosting(true);
    setError(null);
    try {
      const created = await createComment(recipeId, trimmed, comment.id);
      onReply(created);
      setReplyContent("");
      setReplying(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al responder");
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteComment(comment.id);
      onDelete(comment.id);
    } catch {
      setDeleting(false);
    }
  }

  return (
    <li className="space-y-3">
      <div className="flex gap-3">
        <CommentAvatar image={comment.author.image} name={comment.author.name} className="h-9 w-9 shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-medium">{comment.author.name ?? "Alguien de la familia"}</span>
            <span className="text-xs text-muted-foreground">{formatCommentDate(comment.createdAt)}</span>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{comment.content}</p>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto px-0 text-xs text-muted-foreground hover:bg-transparent hover:text-foreground"
              onClick={() => setReplying((v) => !v)}
            >
              Responder
            </Button>

            {canDelete && (
              <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-auto px-0 text-xs text-muted-foreground hover:bg-transparent hover:text-destructive"
                  >
                    Eliminar
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>¿Eliminar este comentario?</DialogTitle>
                    <DialogDescription>
                      {comment.replies.length > 0
                        ? "También se eliminan sus respuestas. No se puede deshacer."
                        : "No se puede deshacer."}
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
                      {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                      Eliminar comentario
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>

          {replying && (
            <form onSubmit={handleReplySubmit} className="flex gap-2 pt-1">
              <CommentAvatar
                image={session?.user?.image}
                name={session?.user?.name}
                className="h-7 w-7 shrink-0"
              />
              <div className="flex-1 space-y-2">
                <Textarea
                  autoFocus
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  placeholder={`Responderle a ${comment.author.name?.split(" ")[0] ?? "este comentario"}…`}
                  rows={2}
                  disabled={posting}
                />
                <div className="flex items-center justify-between gap-2">
                  {error && <p className="text-sm text-destructive">{error}</p>}
                  <div className="ml-auto flex gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setReplying(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" size="sm" disabled={posting || !replyContent.trim()}>
                      {posting && <Loader2 className="animate-spin" />}
                      Responder
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {comment.replies.length > 0 && (
        <ul className="ml-6 space-y-3 border-l pl-4 sm:ml-12">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              recipeId={recipeId}
              onReply={onReply}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function CommentSection({
  recipeId,
  initialComments,
}: {
  recipeId: string;
  initialComments: CommentDTO[];
}) {
  const { data: session } = useSession();
  const [comments, setComments] = useState(initialComments);
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    setPosting(true);
    setError(null);
    try {
      const created = await createComment(recipeId, trimmed, null);
      setComments((prev) => insertComment(prev, created));
      setContent("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al comentar");
    } finally {
      setPosting(false);
    }
  }

  function handleReply(comment: CommentDTO) {
    setComments((prev) => insertComment(prev, comment));
  }

  function handleDelete(id: string) {
    setComments((prev) => removeComment(prev, id));
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">
        ¿Tenés algún consejo o sugerencia para esta receta? ¿Alguna variante? Comentalo acá.
      </h2>

      <form onSubmit={handleSubmit} className="flex gap-3">
        <CommentAvatar image={session?.user?.image} name={session?.user?.name} className="h-9 w-9 shrink-0" />
        <div className="flex-1 space-y-2">
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Escribí tu comentario…"
            rows={2}
            disabled={posting}
          />
          <div className="flex items-center justify-between gap-2">
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" size="sm" disabled={posting || !content.trim()} className="ml-auto">
              {posting && <Loader2 className="animate-spin" />}
              Comentar
            </Button>
          </div>
        </div>
      </form>

      {comments.length > 0 && (
        <ul className="space-y-5">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              recipeId={recipeId}
              onReply={handleReply}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

// Envío de emails vía la API REST de Resend (https://resend.com).
// Requiere RESEND_API_KEY y EMAIL_FROM (ej. "Chimichurri <recetas@tudominio.com>").

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("El envío de emails no está configurado (falta RESEND_API_KEY o EMAIL_FROM)");
  }
}

async function sendEmail(to: string, subject: string, html: string, text: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new EmailNotConfiguredError();

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend respondió ${res.status}: ${detail}`);
  }
}

export async function sendInviteEmail({
  to,
  inviterName,
  cookbookName,
  url,
}: {
  to: string;
  inviterName: string;
  cookbookName: string;
  url: string;
}) {
  const subject = `${inviterName} te invitó al recetario «${cookbookName}»`;
  const inviter = escapeHtml(inviterName);
  const cookbook = escapeHtml(cookbookName);
  const href = escapeHtml(url);

  const html = `<!DOCTYPE html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#fafaf9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1c1917;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e7e5e4;border-radius:12px;padding:32px;">
          <tr><td>
            <p style="margin:0 0 8px;font-size:14px;color:#78716c;">Chimichurri · Un espacio para compartir recetas con tu familia</p>
            <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">${inviter} te invitó al recetario «${cookbook}»</h1>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.5;">
              Creá tu cuenta para ver todas las recetas, sumar las tuyas y editarlas. La invitación vence en 7 días.
            </p>
            <a href="${href}" style="display:inline-block;background:#b45309;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:8px;">Unirme al recetario</a>
            <p style="margin:24px 0 4px;font-size:13px;color:#78716c;">Si el botón no funciona, copiá y pegá este link en tu navegador:</p>
            <p style="margin:0;font-size:13px;word-break:break-all;"><a href="${href}" style="color:#b45309;">${href}</a></p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  const text = `${inviterName} te invitó al recetario «${cookbookName}» en Chimichurri.

Creá tu cuenta para ver todas las recetas, sumar las tuyas y editarlas. La invitación vence en 7 días.

Unite acá: ${url}`;

  await sendEmail(to, subject, html, text);
}

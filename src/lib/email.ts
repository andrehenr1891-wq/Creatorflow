/**
 * Envio opcional de e-mail transacional (Resend) quando infraestrutura estiver configurada.
 * Não simula envios nem falha quando RESEND_API_KEY não estiver definida.
 */
export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY não configurada." };
  }

  const from = process.env.EMAIL_FROM || "CreatorFlow <contato@creatorflow.app>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    });

    if (!res.ok) {
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Erro de rede ao enviar e-mail.",
    };
  }
}

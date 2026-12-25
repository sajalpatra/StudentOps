// Sends one plain-text email through Brevo's HTTP API (brevo.com). Without the
// two settings nothing is sent and the app only shows a preview.

export type EmailSettings = { apiKey: string; from: string };

export function emailSettings(): EmailSettings | null {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  return apiKey && from ? { apiKey, from } : null;
}

// Addresses that can never exist, such as the demo accounts. Sending to them
// would only bounce and hurt the sender's reputation.
export function isReservedAddress(email: string): boolean {
  return /[@.](test|example|invalid|localhost|example\.(com|net|org))$/i.test(
    email,
  );
}

export async function sendEmail(
  { apiKey, from }: EmailSettings,
  message: { to: string; name: string; subject: string; text: string },
) {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      sender: { name: "StudentOps", email: from },
      to: [{ email: message.to, name: message.name }],
      subject: message.subject,
      textContent: message.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`The email service answered ${response.status}.`);
  }
}

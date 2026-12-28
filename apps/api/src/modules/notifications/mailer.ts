export type Mailer = (to: string, subject: string, text: string) => Promise<void>;

type Env = Record<string, string | undefined>;

// Development only: prints the message, including any invite link, in the server console.
const consoleMailer: Mailer = async (to, subject, text) => {
  console.log(`[dev] email to ${to}: ${subject}\n${text}`);
};

/** Resend when configured. createNotifier already refuses to start production without it. */
export function createMailer(env: Env): Mailer {
  const { RESEND_API_KEY, EMAIL_FROM } = env;
  if (!RESEND_API_KEY || !EMAIL_FROM) return consoleMailer;
  return async (to, subject, text) => {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Email provider answered ${res.status}`);
  };
}

export let sendEmail: Mailer = consoleMailer;

export function setMailer(next: Mailer) {
  sendEmail = next;
}

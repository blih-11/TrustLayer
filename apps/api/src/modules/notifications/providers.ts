import { ConsoleNotifier, SendFailed, type Notifier } from './notifier.js';

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;
type Send = (destination: string, text: string) => Promise<void>;

const message = (code: string) =>
  `Your TrustLayer code is ${code}. It expires in 10 minutes. Do not share it.`;

async function postJson(
  fetcher: Fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
) {
  let status: number;
  try {
    const res = await fetcher(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    status = res.status;
    if (res.ok) return;
  } catch {
    throw new SendFailed('Message provider could not be reached');
  }
  // The status only: provider replies and requests can contain keys, numbers and codes.
  throw new SendFailed(`Message provider answered ${status}`);
}

function termii(env: Env, fetcher: Fetch): Send | null {
  const { TERMII_API_KEY, TERMII_BASE_URL, TERMII_SENDER_ID } = env;
  if (!TERMII_API_KEY || !TERMII_BASE_URL || !TERMII_SENDER_ID) return null;
  const url = `${TERMII_BASE_URL.replace(/\/+$/, '')}/api/sms/send`;
  return (to, text) =>
    postJson(
      fetcher,
      url,
      {},
      {
        api_key: TERMII_API_KEY,
        to: to.replace(/^\+/, ''),
        from: TERMII_SENDER_ID,
        sms: text,
        type: 'plain',
        // "dnd" is the route that also reaches numbers with do-not-disturb on.
        channel: 'dnd',
      },
    );
}

function resend(env: Env, fetcher: Fetch): Send | null {
  const { RESEND_API_KEY, EMAIL_FROM } = env;
  if (!RESEND_API_KEY || !EMAIL_FROM) return null;
  return (to, text) =>
    postJson(
      fetcher,
      'https://api.resend.com/emails',
      { Authorization: `Bearer ${RESEND_API_KEY}` },
      { from: EMAIL_FROM, to: [to], subject: 'Your TrustLayer code', text },
    );
}

/** Real providers where configured. Development prints the rest; production refuses to start. */
export function createNotifier(env: Env, fetcher: Fetch = fetch): Notifier {
  const sms = termii(env, fetcher);
  const email = resend(env, fetcher);

  if (env.NODE_ENV === 'production' && (!sms || !email)) {
    throw new Error(
      'SMS and email must be configured in production: TERMII_API_KEY, TERMII_BASE_URL, ' +
        'TERMII_SENDER_ID, RESEND_API_KEY and EMAIL_FROM.',
    );
  }

  const fallback = new ConsoleNotifier();
  return {
    async sendCode(channel, destination, code) {
      const send = channel === 'phone' ? sms : email;
      if (send) await send(destination, message(code));
      else await fallback.sendCode(channel, destination, code);
    },
  };
}

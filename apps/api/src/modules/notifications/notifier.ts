export interface Notifier {
  sendCode(channel: 'phone' | 'email', destination: string, code: string): Promise<void>;
}

export class SendFailed extends Error {}

// Development only: prints the code in the server console.
// Real providers are in providers.ts and are chosen at startup.
export class ConsoleNotifier implements Notifier {
  async sendCode(channel: 'phone' | 'email', destination: string, code: string) {
    console.log(`[dev] ${channel} code for ${destination}: ${code}`);
  }
}

export let notifier: Notifier = new ConsoleNotifier();

// Lets tests capture codes, and lets real providers be plugged in later.
export function setNotifier(next: Notifier) {
  notifier = next;
}

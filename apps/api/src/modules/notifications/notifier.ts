export interface Notifier {
  sendCode(channel: 'phone' | 'email', destination: string, code: string): Promise<void>;
}

// Development only: prints the code in the server console.
// Replace with real SMS and email providers before any pilot.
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

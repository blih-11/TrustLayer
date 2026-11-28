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

export const notifier: Notifier = new ConsoleNotifier();

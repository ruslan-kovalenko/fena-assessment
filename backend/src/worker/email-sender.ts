export type EmailMessage = { to: string; body: string };

export type EmailSender = {
  send(message: EmailMessage): Promise<void>;
};

export const defaultSender: EmailSender = {
  async send() {
    return undefined;
  },
};

import nodemailer from "nodemailer";
import { resolveCreds } from "./creds";

export interface EmailResult {
  ok: boolean;
  providerId?: string;
  error?: string;
  simulated?: boolean;
}

export async function sendEmail(opts: {
  workspaceId: string;
  to: string;
  subject: string;
  body: string;
}): Promise<EmailResult> {
  const creds = await resolveCreds(opts.workspaceId, "gmail");
  if (!creds) {
    return {
      ok: false,
      error: "Gmail is not connected. Add an app password in Connections to send real email.",
    };
  }
  try {
    const transport = nodemailer.createTransport({
      service: "gmail",
      auth: { user: creds.user, pass: creds.app_password },
    });
    const info = await transport.sendMail({
      from: creds.user,
      to: opts.to,
      subject: opts.subject,
      text: opts.body,
    });
    return { ok: true, providerId: info.messageId };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e).slice(0, 300) };
  }
}

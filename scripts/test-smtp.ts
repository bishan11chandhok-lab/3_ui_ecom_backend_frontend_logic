import "dotenv/config";
import { getEnv } from "../src/config/env.js";
import { renderStokesEmail, sendEmail, verifySmtpConnection } from "../src/services/emailService.js";

async function main() {
  const env = getEnv();
  const recipient = process.argv[2] || process.env.SMTP_TEST_TO || env.SMTP_USER;
  if (!recipient) {
    console.error("Usage: npm run smtp:test -- <recipient-email>");
    process.exit(1);
  }

  const conn = await verifySmtpConnection();
  console.log("SMTP Connection:", JSON.stringify(conn));
  if (!conn.verified) {
    console.error("SMTP is not configured or failed verification.");
    process.exit(1);
  }

  const tpl = renderStokesEmail({
    title: "STOKES EUROCAT SMTP Verification",
    greeting: "Hello,",
    bodyParagraphs: [
      "This is a verification email confirming TLS SMTP delivery for STOKES EUROCAT Phase 3.1 authentication.",
      "Verification and password reset templates are operational.",
    ],
    actionLabel: "Open STOKES EUROCAT",
    actionUrl: `${env.FRONTEND_URL}/eurocat`,
  });

  const res = await sendEmail({
    to: recipient,
    subject: "STOKES EUROCAT — Phase 3.1 SMTP Verification",
    text: tpl.text,
    html: tpl.html,
  });

  console.log("SMTP Send Result:", JSON.stringify({ delivered: res.delivered, mode: res.mode, hasMessageId: Boolean(res.messageId) }));
}

main().catch((err) => {
  console.error("SMTP test failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});

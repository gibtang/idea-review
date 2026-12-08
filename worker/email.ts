// Amazon SES v2 sender for transactional mail (password reset links and
// confirmations). Signs SigV4 with WebCrypto so no AWS SDK dependency is
// added; Workers fetch() delivers the request. All credentials come from
// Worker bindings: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION
// (default eu-north-1) and MAIL_FROM (verified SES identity, e.g.
// "Idea Review <no-reply@a2z-soft.co>"). When any of these is missing,
// mail is disabled: callers degrade gracefully.

type MailBindings = {
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
  AWS_REGION?: string;
  MAIL_FROM?: string;
};

type SendMailInput = { to: string; subject: string; text: string; html: string };

const encoder = new TextEncoder();
const ALGORITHM = "AWS4-HMAC-SHA256";

function sha256Hex(value: string | Uint8Array<ArrayBuffer>): Promise<string> {
  return crypto.subtle.digest("SHA-256", typeof value === "string" ? encoder.encode(value) : value).then((digest) =>
    Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(""),
  );
}

async function hmac(key: ArrayBuffer | Uint8Array<ArrayBuffer>, value: string): Promise<ArrayBuffer> {
  const material = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", material, encoder.encode(value));
}

export function isMailConfigured(env: MailBindings): boolean {
  return Boolean(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.MAIL_FROM);
}

export function mailFrom(env: MailBindings): string {
  return env.MAIL_FROM ?? "";
}

// Sends one SESv2 SendEmail request. Returns ok + messageId, or ok:false with
// a coarse error string; the caller logs it and the API response stays generic.
export async function sendMail(
  env: MailBindings,
  input: SendMailInput,
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const accessKeyId = env.AWS_ACCESS_KEY_ID ?? "";
  const secretAccessKey = env.AWS_SECRET_ACCESS_KEY ?? "";
  const region = env.AWS_REGION || "eu-north-1";
  const from = env.MAIL_FROM ?? "";
  if (!accessKeyId || !secretAccessKey || !from) return { ok: false, error: "ses_not_configured" };

  const host = `email.${region}.amazonaws.com`;
  const path = "/v2/email/outbound-emails";
  const payload = JSON.stringify({
    FromEmailAddress: from,
    Destination: { ToAddresses: [input.to] },
    Content: {
      Simple: {
        Subject: { Data: input.subject, Charset: "UTF-8" },
        Body: {
          Text: { Data: input.text, Charset: "UTF-8" },
          Html: { Data: input.html, Charset: "UTF-8" },
        },
      },
    },
  });

  const now = new Date();
  const amzDate = `${now.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
  const dateStamp = amzDate.slice(0, 8);
  const signedHeaders = "host;x-amz-date";
  const canonicalRequest = [
    "POST",
    path,
    "",
    `host:${host}\nx-amz-date:${amzDate}\n`,
    signedHeaders,
    await sha256Hex(payload),
  ].join("\n");
  const scope = `${dateStamp}/${region}/ses/aws4_request`;
  const stringToSign = [ALGORITHM, amzDate, scope, await sha256Hex(canonicalRequest)].join("\n");

  const kDate = new Uint8Array(await hmac(encoder.encode(`AWS4${secretAccessKey}`), dateStamp));
  const kRegion = new Uint8Array(await hmac(kDate, region));
  const kService = new Uint8Array(await hmac(kRegion, "ses"));
  const kSigning = new Uint8Array(await hmac(kService, "aws4_request"));
  const signature = Array.from(new Uint8Array(await hmac(kSigning, stringToSign)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  let response: Response;
  try {
    response = await fetch(`https://${host}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-amz-date": amzDate,
        authorization: `${ALGORITHM} Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      },
      body: payload,
    });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message.slice(0, 200) : "network_error" };
  }
  if (!response.ok) {
    return { ok: false, error: `ses_status_${response.status}` };
  }
  const data = await response.json<{ MessageId?: string }>().catch(() => ({}) as { MessageId?: string });
  return { ok: true, messageId: data.MessageId };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
}

export function resetPasswordEmail(link: string) {
  const safeLink = escapeHtml(link);
  return {
    subject: "Reset your Idea Review password",
    text:
      `A password reset was requested for your Idea Review account.\n\n` +
      `Open this link to choose a new password (valid for 1 hour):\n${link}\n\n` +
      `If you did not request this, you can ignore this email; your password stays unchanged.`,
    html:
      `<p>A password reset was requested for your Idea Review account.</p>` +
      `<p><a href="${safeLink}">Choose a new password</a> (valid for 1 hour).</p>` +
      `<p style="color:#666;font-size:13px">If you did not request this, ignore this email; your password stays unchanged.</p>`,
  };
}

export function passwordChangedEmail() {
  return {
    subject: "Your Idea Review password was changed",
    text: `The password for your Idea Review account was just reset. ` +
      `If this was not you, contact the site administrator right away.`,
    html:
      `<p>The password for your Idea Review account was just reset.</p>` +
      `<p style="color:#666;font-size:13px">If this was not you, contact the site administrator right away.</p>`,
  };
}

// Vercel Serverless Function: POST /api/contact
// Sends the submission to the studio inbox and an auto-reply to the sender.
// Uses the Resend API (https://resend.com) via fetch — no dependencies required.
//
// Required environment variable (set in Vercel > Project > Settings > Environment Variables):
//   RESEND_API_KEY   Your Resend API key (starts with "re_")
// Optional environment variables:
//   TO_EMAIL         Where submissions are delivered (default: craftedfuturestudio@gmail.com)
//   FROM_EMAIL       Verified sender (default: onboarding@resend.dev test sender)
//   BRAND_NAME       Display name used in emails (default: Crafted Future)

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const readBody = async (req) => {
  // Vercel usually parses JSON into req.body, but handle raw bodies + form posts too.
  if (req.body && typeof req.body === "object") return req.body;

  const raw = await new Promise((resolve) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", () => resolve(""));
  });

  if (!raw) return {};

  const contentType = (req.headers["content-type"] || "").toLowerCase();
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  // application/x-www-form-urlencoded or multipart fallback
  return Object.fromEntries(new URLSearchParams(raw));
};

const sendEmail = async (apiKey, payload) => {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend error ${res.status}: ${detail}`);
  }
  return res.json();
};

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res
      .status(500)
      .json({ ok: false, error: "Email service is not configured." });
  }

  const TO_EMAIL = process.env.TO_EMAIL || "craftedfuturestudio@gmail.com";
  const FROM_EMAIL = process.env.FROM_EMAIL || "onboarding@resend.dev";
  const BRAND_NAME = process.env.BRAND_NAME || "Crafted Future";

  let body;
  try {
    body = await readBody(req);
  } catch {
    return res.status(400).json({ ok: false, error: "Invalid request body." });
  }

  // Honeypot: if the hidden "company" field is filled, silently accept (drop bot).
  if (body.company && String(body.company).trim() !== "") {
    return res.status(200).json({ ok: true });
  }

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim();
  const project = String(body.project || "").trim();
  const budget = String(body.budget || "").trim();
  const message = String(body.message || "").trim();

  if (!name || !email || !message) {
    return res
      .status(400)
      .json({ ok: false, error: "Name, email, and message are required." });
  }
  if (!isValidEmail(email)) {
    return res
      .status(400)
      .json({ ok: false, error: "Please provide a valid email address." });
  }

  const fromHeader = `${BRAND_NAME} <${FROM_EMAIL}>`;

  const notificationHtml = `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#111;line-height:1.6">
      <h2 style="margin:0 0 12px">New enquiry from the website</h2>
      <table style="border-collapse:collapse;font-size:15px">
        <tr><td style="padding:4px 12px 4px 0;font-weight:bold">Name</td><td>${escapeHtml(name)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;font-weight:bold">Email</td><td>${escapeHtml(email)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;font-weight:bold">Project</td><td>${escapeHtml(project) || "—"}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;font-weight:bold">Budget</td><td>${escapeHtml(budget) || "—"}</td></tr>
      </table>
      <p style="margin:16px 0 4px;font-weight:bold">Message</p>
      <p style="white-space:pre-wrap;margin:0">${escapeHtml(message)}</p>
    </div>
  `;

  const autoReplyHtml = `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#111;line-height:1.6">
      <h2 style="margin:0 0 12px">Thanks for reaching out, ${escapeHtml(name)}!</h2>
      <p>We've received your message and a member of the ${escapeHtml(
        BRAND_NAME
      )} team will get back to you <strong>within 24 hours</strong>.</p>
      <p style="margin:16px 0 4px;font-weight:bold">Here's a copy of what you sent:</p>
      <blockquote style="margin:0;padding:12px 16px;border-left:3px solid #4169E1;background:#f4f6ff;white-space:pre-wrap">${escapeHtml(
        message
      )}</blockquote>
      <p style="margin-top:20px">Talk soon,<br/>The ${escapeHtml(BRAND_NAME)} Team</p>
    </div>
  `;

  try {
    // 1) Notify the studio (reply-to set to the sender for one-click replies).
    await sendEmail(apiKey, {
      from: fromHeader,
      to: [TO_EMAIL],
      reply_to: email,
      subject: `New enquiry from ${name}`,
      html: notificationHtml,
    });

    // 2) Auto-reply/confirmation to the sender.
    await sendEmail(apiKey, {
      from: fromHeader,
      to: [email],
      reply_to: TO_EMAIL,
      subject: `We've received your message — ${BRAND_NAME}`,
      html: autoReplyHtml,
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Contact form send failed:", err);
    return res
      .status(502)
      .json({ ok: false, error: "Could not send your message. Please try again or email us directly." });
  }
};

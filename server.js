require("dotenv").config();

const express = require("express");
const axios = require("axios");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const BREVO_API_KEY = process.env.BREVO_API_KEY;
const SENDER_EMAIL = process.env.SENDER_EMAIL;
const SENDER_NAME = process.env.SENDER_NAME || "Website";

if (!BREVO_API_KEY) {
  console.error("Missing BREVO_API_KEY in .env");
  process.exit(1);
}

if (!SENDER_EMAIL) {
  console.error("Missing SENDER_EMAIL in .env");
  process.exit(1);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildWebsiteMessageEmail({ websiteName, senderName, senderEmail, message }) {
  const safeWebsiteName = escapeHtml(websiteName || "your website");
  const safeSenderName = escapeHtml(senderName || "A visitor");
  const safeSenderEmail = escapeHtml(senderEmail || "Not provided");
  const safeMessage = escapeHtml(message || "No message provided").replace(/\n/g, "<br>");

  return `
    <!DOCTYPE html>
    <html>
      <body style="margin:0;padding:0;background:#f7f7f7;font-family:Arial,sans-serif;color:#222;">
        <div style="max-width:600px;margin:30px auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:12px;overflow:hidden;">
          <div style="padding:24px 28px;background:#111;color:#fff;">
            <h2 style="margin:0;font-size:24px;">New message from ${safeWebsiteName}</h2>
          </div>

          <div style="padding:28px;">
            <p style="margin-top:0;font-size:16px;">You got a new message from your website.</p>

            <table style="width:100%;border-collapse:collapse;margin:20px 0;">
              <tr>
                <td style="padding:10px;border:1px solid #eee;width:140px;"><strong>Name</strong></td>
                <td style="padding:10px;border:1px solid #eee;">${safeSenderName}</td>
              </tr>
              <tr>
                <td style="padding:10px;border:1px solid #eee;"><strong>Email</strong></td>
                <td style="padding:10px;border:1px solid #eee;">${safeSenderEmail}</td>
              </tr>
            </table>

            <div style="margin-top:20px;">
              <p style="margin-bottom:8px;"><strong>Message</strong></p>
              <div style="padding:16px;border:1px solid #eee;border-radius:10px;background:#fafafa;line-height:1.6;">
                ${safeMessage}
              </div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}

app.get("/", (req, res) => {
  res.json({
    ok: true,
    message: "Email API is running",
  });
});

app.post("/send-email", async (req, res) => {
  try {
    const {
      toEmail,
      toName,
      websiteName,
      senderName,
      senderEmail,
      message,
    } = req.body;

    if (!toEmail) {
      return res.status(400).json({ ok: false, error: "toEmail is required" });
    }

    if (!isValidEmail(toEmail)) {
      return res.status(400).json({ ok: false, error: "Invalid receiver email" });
    }

    if (senderEmail && !isValidEmail(senderEmail)) {
      return res.status(400).json({ ok: false, error: "Invalid senderEmail" });
    }

    const htmlContent = buildWebsiteMessageEmail({
      websiteName,
      senderName,
      senderEmail,
      message,
    });

    const payload = {
      sender: {
        email: SENDER_EMAIL,
        name: SENDER_NAME,
      },
      to: [
        {
          email: toEmail,
          name: toName || "Website Owner",
        },
      ],
      subject: `New message from ${websiteName || "your website"}`,
      htmlContent,
    };

    const response = await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      payload,
      {
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": BREVO_API_KEY,
        },
        timeout: 15000,
      }
    );

    return res.status(200).json({
      ok: true,
      message: "Email sent successfully",
      data: response.data,
    });
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json({
        ok: false,
        error: error.response.data?.message || "Brevo API error",
        details: error.response.data,
      });
    }

    return res.status(500).json({
      ok: false,
      error: error.message || "Internal server error",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
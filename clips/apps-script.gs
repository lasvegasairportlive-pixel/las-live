/**
 * LAS Vegas Airport LIVE clip-request web app.
 *
 * This file is the server source for:
 *   https://script.google.com/macros/s/AKfycbxrD-Wzs2VYSGT3IOMHJu73yqzhlPNPTl4W0bObQfJ7vgCC0nhbdiSYNVL7T1JDA3Lo/exec
 *
 * GitHub Pages cannot deploy Apps Script. After the clips page is live:
 *   1. Open the existing Apps Script project.
 *   2. Replace the current Code.gs contents with this file.
 *   3. Deploy > Manage deployments > Edit > New version > Deploy.
 *      Keep the same web-app URL.
 *
 * Deploy the updated clips page BEFORE this script. The new page sends
 * elapsedMs; this script rejects requests that omit it.
 */

var OWNER_EMAIL = "lasvegasairportlive@gmail.com";
var BCC_EMAIL = "adam91short@gmail.com";
var MIN_SUBMIT_MS = 3000;
var MAX_ELAPSED_MS = 24 * 60 * 60 * 1000;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
var ALLOWED_PRODUCTS = {
  "Photo / Screenshot": true,
  "HD Video Clip": true
};
var ALLOWED_MOVEMENTS = {
  Landing: true,
  Takeoff: true,
  Taxi: true
};

function doGet() {
  return json_({ ok: true, service: "las-clips-request" });
}

function doPost(e) {
  try {
    var data = parseBody_(e);

    if (asText_(data.honey)) {
      return json_({ ok: true });
    }

    var fields = normalize_(data);
    var problem = validate_(fields);
    if (problem) {
      return json_({ ok: false, error: problem });
    }

    sendNotification_(fields);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function parseBody_(e) {
  var raw = e && e.postData && e.postData.contents ? String(e.postData.contents) : "";
  if (!raw) {
    throw new Error("Missing required fields.");
  }
  return JSON.parse(raw);
}

function asText_(value) {
  if (value == null) return "";
  var type = typeof value;
  if (type === "string" || type === "number" || type === "boolean") {
    return String(value);
  }
  return "";
}

function clean_(value) {
  return asText_(value).replace(/[\r\n]+/g, " ").trim();
}

function normalize_(data) {
  data = data || {};
  var movement = clean_(data.movement) || "Landing";
  return {
    flight: clean_(data.flight),
    movement: movement,
    date: clean_(data.date),
    time: clean_(data.time),
    name: clean_(data.name),
    email: clean_(data.email),
    product: clean_(data.product),
    price: clean_(data.price),
    notes: clean_(data.notes),
    honey: clean_(data.honey),
    elapsedMs: Number(asText_(data.elapsedMs) || data.elapsedMs)
  };
}

function validate_(fields) {
  if (!fields.flight || !fields.date || !fields.name || !fields.email || !fields.product || !fields.price) {
    return "Missing required fields.";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) {
    return "Enter a valid date.";
  }
  if (fields.email.indexOf("[object ") !== -1 || !EMAIL_RE.test(fields.email) || fields.email.length > 120) {
    return "Enter a valid email address.";
  }
  if (!ALLOWED_PRODUCTS[fields.product]) {
    return "Pick photo or video.";
  }
  if (!isValidPrice_(fields.product, fields.price)) {
    return "Enter a valid price.";
  }
  if (!ALLOWED_MOVEMENTS[fields.movement]) {
    return "Choose landing, takeoff, or taxi.";
  }
  if (!isFinite(fields.elapsedMs) || fields.elapsedMs < MIN_SUBMIT_MS || fields.elapsedMs > MAX_ELAPSED_MS) {
    return "Please wait a moment and try again.";
  }
  if (fields.name.length > 80 || fields.flight.length > 60 || fields.time.length > 40 || fields.notes.length > 800) {
    return "One of the fields is too long.";
  }
  return "";
}

function isValidPrice_(product, price) {
  if (!/^\$\d+(?:\.\d{1,2})?$/.test(price)) return false;
  var amount = Number(price.slice(1));
  if (!isFinite(amount)) return false;
  if (product === "Photo / Screenshot") {
    return amount >= 2.5 && amount <= 50;
  }
  return amount >= 5 && amount <= 100;
}

function sendNotification_(fields) {
  var timeLabel = fields.time || "Not specified";
  var notesLabel = fields.notes || "None";
  var subject = "Clip Request — " + fields.flight + " (" + fields.date + ") — " + fields.product + " (" + fields.price + ")";
  var rows = [
    ["Product", fields.product],
    ["Named price", fields.price],
    ["Flight / Tail", fields.flight],
    ["Movement", fields.movement],
    ["Flight date", fields.date],
    ["Approx. time", timeLabel],
    ["Name", fields.name],
    ["Email", fields.email],
    ["Notes", notesLabel]
  ];

  var text = [
    "New LAS Vegas Airport LIVE Clip Request",
    "----------------------------------------"
  ];
  var htmlRows = "";
  for (var i = 0; i < rows.length; i++) {
    text.push(rows[i][0] + ": " + rows[i][1]);
    htmlRows +=
      '<tr><td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:600;background:#f9fafb;width:150px;">' +
      escapeHtml_(rows[i][0]) +
      '</td><td style="padding:8px 12px;border:1px solid #e5e7eb;">' +
      escapeHtml_(rows[i][1]) +
      "</td></tr>";
  }
  text.push("");
  text.push("Reply directly to this email to reach " + fields.name + " (" + fields.email + ").");

  var html =
    '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;color:#111827;">' +
    '<h2 style="margin:0 0 12px;">New LAS Vegas Airport LIVE Clip Request</h2>' +
    '<table style="border-collapse:collapse;width:100%;max-width:600px;">' +
    htmlRows +
    "</table>" +
    '<p style="margin-top:14px;color:#4b5563;font-size:13px;">Hit Reply to respond directly to ' +
    escapeHtml_(fields.name) +
    " (" +
    escapeHtml_(fields.email) +
    ").</p></div>";

  MailApp.sendEmail({
    to: OWNER_EMAIL,
    bcc: BCC_EMAIL,
    replyTo: fields.email,
    subject: subject,
    body: text.join("\n"),
    htmlBody: html
  });
}

function escapeHtml_(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

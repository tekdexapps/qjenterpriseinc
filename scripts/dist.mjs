// Builds dist/ for Netlify: copies the site, then fills the EmailJS IDs into dist/js/main.js.
// IDs come from the environment (Netlify env vars) or, locally, from .env. Source code holds only placeholders.
import fs from "fs";
try { process.loadEnvFile(); } catch {} // .env is optional; real env vars win

fs.rmSync("dist", { recursive: true, force: true });
for (const f of ["index.html", "about.html", "blog.html", "careers.html", "css", "js", "img", "fonts"]) fs.cpSync(f, "dist/" + f, { recursive: true });

const file = "dist/js/main.js";
let js = fs.readFileSync(file, "utf8");
const missing = [];
for (const key of ["PUBLIC_KEY", "SERVICE_ID", "TEMPLATE_ID"]) {
  const v = process.env[key]?.trim();
  if (!v) { missing.push(key); continue; }
  if (!/^[\w-]+$/.test(v)) throw new Error(`${key} has unexpected characters`);
  js = js.replace(`"YOUR_${key}"`, JSON.stringify(v));
}
fs.writeFileSync(file, js);

if (missing.length) {
  const msg = `EmailJS not configured: set ${missing.join(", ")} (Netlify env vars or .env). The contact form will show a fallback message.`;
  if (process.env.NETLIFY) { console.error(msg); process.exit(1); }
  console.warn("Warning: " + msg);
} else console.log("dist/ built with EmailJS IDs from the environment.");

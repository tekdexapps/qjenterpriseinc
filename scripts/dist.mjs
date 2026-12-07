// Builds dist/ for Netlify: copies the site, then fills in config from the environment
// (Netlify env vars) or, locally, from .env. Source code holds only placeholders.
//   PUBLIC_KEY, SERVICE_ID, TEMPLATE_ID -> EmailJS IDs in dist/js/main.js
//   EMAIL                               -> every __EMAIL__ in dist/*.html and dist/js/main.js
import fs from "fs";
try { process.loadEnvFile(); } catch {} // .env is optional; real env vars win

fs.rmSync("dist", { recursive: true, force: true });
for (const f of ["index.html", "about.html", "blog.html", "careers.html", "css", "js", "img", "fonts"]) fs.cpSync(f, "dist/" + f, { recursive: true });

const missing = [];
const env = (key, re) => {
  const v = process.env[key]?.trim();
  if (!v) { missing.push(key); return null; }
  if (!re.test(v)) throw new Error(`${key} has unexpected characters`);
  return v;
};

const file = "dist/js/main.js";
let js = fs.readFileSync(file, "utf8");
for (const key of ["PUBLIC_KEY", "SERVICE_ID", "TEMPLATE_ID"]) {
  const v = env(key, /^[\w-]+$/);
  if (v) js = js.replace(`"YOUR_${key}"`, JSON.stringify(v));
}
fs.writeFileSync(file, js);

const email = env("EMAIL", /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/);
if (email) {
  for (const f of [file, ...fs.readdirSync("dist").filter((n) => n.endsWith(".html")).map((n) => "dist/" + n)]) {
    fs.writeFileSync(f, fs.readFileSync(f, "utf8").replaceAll("__EMAIL__", email));
  }
}

if (missing.length) {
  const msg = `Not configured: set ${missing.join(", ")} (Netlify env vars or .env).`;
  if (process.env.NETLIFY) { console.error(msg); process.exit(1); }
  console.warn("Warning: " + msg);
} else console.log("dist/ built with EmailJS IDs and contact email from the environment.");

// Live EmailJS check: submits the real contact form once, using EMAIL from .env as the visitor's address.
// Sends a real email through the configured service/template. Run: npm run test:email
import { chromium } from "playwright-core";
import http from "http"; import fs from "fs"; import path from "path";

const env = Object.fromEntries(
  (fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; })
);
const to = process.env.EMAIL || env.EMAIL;
if (!to) { console.error("Set EMAIL in .env (the inbox to use for testing)."); process.exit(1); }

const mime = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const root = path.resolve(".");
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  const f = path.join(root, u === "/" ? "index.html" : u);
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { "Content-Type": mime[path.extname(f)] || "application/octet-stream" }); s.end(d); } });
}).listen(5299);

const browser = await chromium.launch({ executablePath: process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const p = await browser.newPage();
await p.addInitScript(() => sessionStorage.setItem("qjIntro", "1"));
const reply = new Promise((r) => p.on("response", async (res) => { if (res.url().includes("api.emailjs.com")) r([res.status(), (await res.text()).slice(0, 160)]); }));
await p.goto("http://localhost:5299/index.html#contact");
await p.fill("#f-name", "Website Test");
await p.fill("#f-company", "QJ test run");
await p.check('input[name=services][value="Cloud"]', { force: true });
await p.fill("#f-email", to);
await p.fill("#f-message", "Automated test of the website contact form and EmailJS templates. Safe to delete.");
await p.click("#contact-form button[type=submit]");
const [status, body] = await Promise.race([reply, new Promise((r) => setTimeout(() => r([0, "no response from EmailJS in 15s"]), 15000))]);
await p.waitForTimeout(500);
console.log(`EmailJS ${status}: ${body}`);
console.log("Form says:", (await p.textContent("[data-status]"))?.trim());
await browser.close(); srv.close();
process.exit(status === 200 ? 0 : 1);

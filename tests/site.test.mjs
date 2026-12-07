// Usage: node test.mjs <siteDir> <outDir> [shots]
import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const [root, out, mode] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  if (p.endsWith(path.sep)) p += "index.html";
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const pages = ["index", "about", "blog", "careers"];
const results = [];
const ok = (name) => { results.push("PASS " + name); };

// apple-touch-icon from the favicon
{
  const p = await browser.newPage({ viewport: { width: 180, height: 180 } });
  await p.setContent(`<body style="margin:0;background:#0A1122;display:grid;place-items:center;height:180px">${fs.readFileSync(path.join(root, "img/favicon.svg"), "utf8").replace("<svg ", "<svg width=\"132\" height=\"132\" ").replace(/#2558E8/g, "#4D82FF").replace(/#0B1530/g, "#E8EDF7").replace("fill:#EEF2F8", "fill:#0A1122")}</body>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(root, "img/apple-touch-icon.png") });
  await p.close();
}

// Screenshots + console errors, light/dark, desktop/mobile
for (const scheme of ["light", "dark"]) {
  for (const [vp, size] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport: size, colorScheme: scheme, reducedMotion: "reduce" });
    for (const name of pages) {
      const p = await ctx.newPage();
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      p.on("requestfailed", (r) => errors.push("failed " + r.url()));
      await p.goto(`${base}/${name}.html`, { waitUntil: "networkidle" });
      assert.equal(await p.evaluate(() => document.documentElement.classList.contains("dark")), scheme === "dark");
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 0, `${name} ${vp} horizontal overflow ${overflow}px`);
      if (mode === "shots") await p.screenshot({ path: `${out}/${name}-${vp}-${scheme}.png`, fullPage: true });
      assert.deepEqual(errors, [], `${name}: ${errors.join(" | ")}`);
      await p.close();
    }
    await ctx.close();
  }
}
ok("4 pages x light/dark x desktop/mobile: no console errors, no failed requests, no horizontal overflow");

// Functional tests (normal motion)
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
await p.goto(`${base}/index.html`, { waitUntil: "networkidle" });

// Theme toggle persists across pages
await p.click("[data-theme-toggle]");
await p.waitForTimeout(200);
const darkNow = await p.evaluate(() => document.documentElement.classList.contains("dark"));
await p.goto(`${base}/about.html`);
assert.equal(await p.evaluate(() => document.documentElement.classList.contains("dark")), darkNow);
await p.click("[data-theme-toggle]");
await p.waitForTimeout(200);
ok("theme toggle switches and persists across pages");

// Internal links resolve
for (const name of pages) {
  await p.goto(`${base}/${name}.html`);
  const links = await p.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
  for (const href of links) {
    if (/^(mailto:|tel:|https?:)/.test(href)) continue;
    const [file, hash] = href.split("#");
    const target = file || `${name}.html`;
    assert.ok(fs.existsSync(path.join(root, target)), `${name}: missing ${target}`);
    if (hash) {
      const html = fs.readFileSync(path.join(root, target), "utf8");
      assert.ok(html.includes(`id="${hash}"`), `${name}: missing #${hash} in ${target}`);
    }
  }
}
ok("all internal links and anchors resolve");

// Industries selector
await p.goto(`${base}/index.html`);
await p.click('.ind-tab[data-ind="1"]');
assert.equal(await p.textContent(".ind-card.on h3"), "Finance");
assert.equal(await p.getAttribute('.ind-tab[data-ind="1"]', "aria-expanded"), "true");
ok("industries deck expands the chosen card and sets aria-expanded");

// Counters end on real values
await p.locator("[data-count]").first().scrollIntoViewIfNeeded();
await p.waitForTimeout(2000);
assert.deepEqual(await p.$$eval("[data-count]", (els) => els.map((e) => e.textContent)), ["120+", "50M+", "99.99%"]);
ok("stat counters animate to 120+, 50M+, 99.99%");

// Form validation
await p.click("#contact-form button[type=submit]");
assert.equal(await p.locator("#contact-form .field.bad").count(), 3);
assert.match(await p.textContent("[data-status]"), /fix the highlighted/);
await p.fill("#f-email", "not-an-email");
await p.locator("#f-email").blur();
assert.ok(await p.locator("#f-email").evaluate((i) => i.closest(".field").classList.contains("bad")));
ok("form validation flags empty/invalid fields");

// EmailJS library unavailable (blocked/failed CDN) -> friendly fallback message, no request
await p.fill("#f-name", "Test User");
await p.fill("#f-email", "test@example.com");
await p.fill("#f-message", "Hello, this is an automated test message.");
const realEmailjs = await p.evaluateHandle(() => { const e = window.emailjs; window.emailjs = undefined; return e; });
await p.click("#contact-form button[type=submit]");
assert.match(await p.textContent("[data-status]"), /not configured/);
await p.evaluate((e) => (window.emailjs = e), realEmailjs);
ok("missing EmailJS shows fallback message");

// Configured keys, EmailJS API mocked as success: verify exact payload
let sent;
await p.route("https://api.emailjs.com/**", async (r) => { sent = JSON.parse(r.request().postData()); await r.fulfill({ status: 200, body: "OK" }); });
await p.evaluate(() => Object.assign(EMAILJS, { publicKey: "pk_test", serviceId: "service_test", templateId: "template_test" }));
await p.fill("#f-company", "Acme Test");
await p.check('[name=services][value="Cloud"]', { force: true });
await p.check('[name=services][value="DevOps"]', { force: true });
await p.click("#contact-form button[type=submit]");
await p.waitForFunction(() => /Thanks/.test(document.querySelector("[data-status]").textContent));
assert.equal(sent.service_id, "service_test");
assert.equal(sent.template_id, "template_test");
assert.equal(sent.user_id, "pk_test");
assert.deepEqual(sent.template_params, { name: "Test User", email: "test@example.com", company: "Acme Test", message: "Hello, this is an automated test message.", services: "Cloud, DevOps" });
assert.equal(await p.inputValue("#f-name"), "");
ok("EmailJS send: correct service/template/key/params, success state, form reset");

// EmailJS failure path
await p.unroute("https://api.emailjs.com/**");
await p.route("https://api.emailjs.com/**", (r) => r.fulfill({ status: 400, body: "The Public Key is invalid" }));
await p.fill("#f-name", "Test User"); await p.fill("#f-email", "test@example.com"); await p.fill("#f-message", "Second automated test message.");
await p.click("#contact-form button[type=submit]");
await p.waitForFunction(() => /could not be sent/.test(document.querySelector("[data-status]").textContent));
assert.equal(await p.isDisabled("#contact-form button[type=submit]"), false);
ok("EmailJS error shows retry message and re-enables button");

// Live EmailJS API with fake keys: proves the real request reaches EmailJS
await p.unroute("https://api.emailjs.com/**");
const live = p.waitForResponse("https://api.emailjs.com/**");
await p.click("#contact-form button[type=submit]");
const resp = await live;
results.push(`INFO live EmailJS API reachable, fake keys answered ${resp.status()}: ${(await resp.text()).slice(0, 80)}`);

// Blog filter
await p.goto(`${base}/blog.html`);
await p.click('.filter[data-filter="cloud"]');
assert.equal(await p.locator("[data-cat]:visible").count(), 2);
assert.equal(await p.textContent("[data-blog-count]"), "Showing 2 articles");
await p.click('.filter[data-filter="all"]');
assert.equal(await p.locator("[data-cat]:visible").count(), 6);
ok("blog category filter + count");

// Mobile menu
const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
await m.goto(`${base}/careers.html`);
await m.click("[data-menu-toggle]");
assert.equal(await m.getAttribute("[data-menu-toggle]", "aria-expanded"), "true");
await m.keyboard.press("Escape");
assert.equal(await m.getAttribute("[data-menu-toggle]", "aria-expanded"), "false");
ok("mobile menu opens/closes (button + Escape)");

console.log(results.join("\n"));
await browser.close();
server.close();

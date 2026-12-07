/* QJ Enterprise Inc site script */

// EmailJS: create a free account at https://www.emailjs.com, then fill these in.
// Template variables used: {{name}}, {{email}}, {{company}}, {{message}}
const EMAILJS = {
  publicKey: "YOUR_PUBLIC_KEY",
  serviceId: "YOUR_SERVICE_ID",
  templateId: "YOUR_TEMPLATE_ID",
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches && !reduceMotion;
const root = document.documentElement;
const introDelay = root.classList.contains("intro-on") ? 1550 : 0;

// Smooth scroll (skipped for reduced motion)
const lenis = window.Lenis && !reduceMotion ? new Lenis({ autoRaf: true, anchors: { offset: -90 } }) : null;

// Theme toggle: circular wipe out of the button (initial theme is set inline in <head>)
$$("[data-theme-toggle]").forEach((btn) =>
  btn.addEventListener("click", () => {
    const flip = () => localStorage.setItem("theme", root.classList.toggle("dark") ? "dark" : "light");
    if (!document.startViewTransition || reduceMotion) return flip();
    const r = btn.getBoundingClientRect();
    root.style.setProperty("--vx", r.left + r.width / 2 + "px");
    root.style.setProperty("--vy", r.top + r.height / 2 + "px");
    root.classList.add("vt-theme");
    document.startViewTransition(flip).finished.finally(() => root.classList.remove("vt-theme"));
  })
);

// Header: condense after scrolling, tuck away on scroll down, return on scroll up
const header = $("[data-header]");
const menu = $("#mobile-menu");
if (header) {
  let lastY = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY;
    header.toggleAttribute("data-scrolled", y > 24);
    header.toggleAttribute("data-hide", y > 320 && y > lastY + 2 && (!menu || menu.hidden) && !header.contains(document.activeElement));
    if (Math.abs(y - lastY) > 2) lastY = y;
  }, { passive: true });
}

// Nav: a pill glides to the hovered link and rests on the current page
const navLinks = $("[data-navlinks]");
if (navLinks) {
  const cur = $('[aria-current="page"]', navLinks);
  const set = (a) => {
    navLinks.style.setProperty("--px", a.offsetLeft + "px");
    navLinks.style.setProperty("--pw", a.offsetWidth + "px");
    navLinks.style.setProperty("--po", 1);
  };
  const rest = () => (cur ? set(cur) : navLinks.style.setProperty("--po", 0));
  $$(".nav-link", navLinks).forEach((a) => a.addEventListener("pointerenter", () => set(a)));
  navLinks.addEventListener("pointerleave", rest);
  document.fonts.ready.then(rest);
}

// Mobile menu (full screen)
const menuBtn = $("[data-menu-toggle]");
if (menuBtn && menu) {
  const setOpen = (open) => {
    menu.hidden = !open;
    root.style.overflow = open ? "hidden" : "";
    open ? lenis?.stop() : lenis?.start();
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menuBtn.firstElementChild.className = `ph ${open ? "ph-x" : "ph-list"} text-2xl`;
  };
  menuBtn.addEventListener("click", () => setOpen(menu.hidden));
  menu.addEventListener("click", (e) => e.target.closest("a") && setOpen(false));
  addEventListener("keydown", (e) => e.key === "Escape" && !menu.hidden && setOpen(false));
}

// Count-up for stats, runs once when visible
function countUp(el) {
  const end = parseFloat(el.dataset.count);
  const dec = (el.dataset.count.split(".")[1] || "").length;
  const t0 = performance.now();
  const dur = 1600;
  const step = (t) => {
    const p = Math.min((t - t0) / dur, 1);
    const v = end * (1 - Math.pow(2, -10 * p)); // expo-out
    el.textContent = (p === 1 ? end : v).toFixed(dec) + el.dataset.suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Reveal on scroll
const io = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
    }),
  { rootMargin: "0px 0px -8% 0px" }
);
// Split headline words so they rise line by line
$$("[data-split]").forEach((el) => {
  let i = 0;
  const walk = (node) =>
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) return walk(n);
      if (n.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (!part.trim()) return frag.append(part);
        const w = document.createElement("span");
        const s = document.createElement("span");
        w.className = "w";
        s.style.setProperty("--i", i++);
        s.textContent = part;
        w.append(s);
        frag.append(w);
      });
      n.replaceWith(frag);
    });
  walk(el);
});
$$("[data-reveal], [data-split]").forEach((el) => io.observe(el));

// Network map: a copy rides along the services story, pulses travel every line
const heroMap = $(".netmap.draw");
const storyBox = $("[data-story-map]");
let storyMap = null;
if (heroMap && storyBox) {
  storyMap = heroMap.cloneNode(true);
  storyMap.classList.remove("draw");
  storyMap.removeAttribute("role");
  storyMap.removeAttribute("aria-label");
  storyMap.setAttribute("aria-hidden", "true");
  $$("[id]", storyMap).forEach((n) => n.removeAttribute("id"));
  $$("a", storyMap).forEach((a) => a.setAttribute("tabindex", "-1"));
  storyBox.append(storyMap);
}
if (!reduceMotion)
  setTimeout(() =>
    $$(".netmap").forEach((map) =>
      $$(".rt", map).forEach((p, i) => {
        const q = p.cloneNode();
        q.setAttribute("class", "pulse");
        q.removeAttribute("stroke");
        q.style.cssText = `--i:${i};--t:${3 + (i % 3) * 0.9}s`;
        p.after(q);
      })
    ), 2300 + introDelay);

// Services console (desktop): the section pins, scroll progress picks the active service
const svc = $("[data-svc]");
if (svc) {
  const items = $$(".svc-item", svc);
  const panes = $$(".svc-pane", svc);
  const card = $(".svc-card", svc);
  const lg = matchMedia("(min-width: 1024px)");
  let cur = -1;
  const activate = (i) => {
    if (i === cur) return;
    cur = i;
    const id = panes[i].id;
    items.forEach((b, k) => b.setAttribute("aria-current", k === i));
    panes.forEach((p, k) => p.classList.toggle("on", k === i));
    card.dataset.num = String(i + 1).padStart(2, "0");
    if (!storyMap) return;
    storyMap.dataset.active = id;
    $$("g.line", storyMap).forEach((g) => g.classList.toggle("on", g.parentNode.getAttribute("href") === "#" + id));
  };
  const span = () => svc.offsetHeight - innerHeight;
  const onScroll = () => {
    if (!lg.matches) return;
    const p = Math.min(Math.max(-svc.getBoundingClientRect().top / span(), 0), 0.9999);
    const f = p * panes.length;
    svc.style.setProperty("--seg", (f - Math.floor(f)).toFixed(3));
    activate(Math.floor(f));
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const goTo = (i) => {
    const y = svc.offsetTop + span() * (i + 0.35) / panes.length;
    lenis ? lenis.scrollTo(y) : scrollTo({ top: y, behavior: reduceMotion ? "auto" : "smooth" });
  };
  items.forEach((b, k) => b.addEventListener("click", () => goTo(k)));
  // #svc-* links (hero map, footer) land on the right step instead of the pinned section's top
  const paneIndex = (hash) => panes.findIndex((p) => "#" + p.id === hash);
  addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#svc-"]');
    if (!a || !lg.matches || paneIndex(a.getAttribute("href")) < 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    goTo(paneIndex(a.getAttribute("href")));
  }, true);
  if (lg.matches && paneIndex(location.hash) >= 0) addEventListener("load", () => goTo(paneIndex(location.hash)));
}

// Pointer niceties: hero dot field follows the cursor, magnetic buttons, spotlight borders
if (finePointer) {
  const hero = $("[data-hero]");
  hero?.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--mx", e.clientX - r.left + "px");
    hero.style.setProperty("--my", e.clientY - r.top + "px");
    hero.style.setProperty("--spot", 1);
  });
  hero?.addEventListener("pointerleave", () => hero.style.setProperty("--spot", 0));
  $$(".btn").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.1}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
    });
    b.addEventListener("pointerleave", () => (b.style.transform = ""));
  });
  addEventListener("pointermove", (e) => {
    const c = e.target.closest?.("[data-spot]");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--sx", e.clientX - r.left + "px");
    c.style.setProperty("--sy", e.clientY - r.top + "px");
  }, { passive: true });
}

if (!reduceMotion) {
  const cio = new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      countUp(e.target);
      cio.unobserve(e.target);
    }), { threshold: 0.6 });
  $$("[data-count]").forEach((el) => cio.observe(el));
}

// Industries selector
const INDUSTRIES = [
  ["Healthcare", "ph-heartbeat", "Secure, compliant platforms for patient care, medical records and clinical operations."],
  ["Finance", "ph-bank", "High-availability systems for payments, risk analysis and regulatory reporting."],
  ["Education", "ph-graduation-cap", "Learning platforms and analytics that scale from a single classroom to an entire campus."],
  ["Retail", "ph-storefront", "Commerce, inventory and personalization engines that turn browsers into buyers."],
  ["Enterprise", "ph-buildings", "Modernization of legacy systems and integration across every department."],
  ["Tech Startups", "ph-rocket-launch", "From first MVP to scale-up, with the architecture to support rapid growth."],
];
const indRoot = $("[data-industries]");
function selectIndustry(i) {
  if (!indRoot) return;
  const [title, icon, text] = INDUSTRIES[i];
  $$(".ind-btn", indRoot).forEach((b) => b.setAttribute("aria-pressed", b.dataset.ind == i));
  indRoot.style.setProperty("--a", i);
  const rail = $(".ind-rail", indRoot), btn = $(`.ind-btn[data-ind="${i}"]`, indRoot);
  if (rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: btn.offsetLeft - (rail.clientWidth - btn.offsetWidth) / 2, behavior: reduceMotion ? "auto" : "smooth" });
  $(".ind-panel", indRoot).animate?.([{ opacity: 0, filter: "blur(6px)", transform: "translateY(12px)" }, { opacity: 1, filter: "none", transform: "none" }], { duration: reduceMotion ? 0 : 600, easing: "cubic-bezier(.16,1,.3,1)" });
  $("[data-ind-num]").textContent = String(i + 1).padStart(2, "0");
  $("[data-ind-title]").textContent = title;
  $("[data-ind-text]").textContent = text;
  $("[data-ind-icon]").className = `ph ${icon}`;
}
if (indRoot) {
  $$(".ind-btn", indRoot).forEach((b) => b.addEventListener("click", () => selectIndustry(+b.dataset.ind)));
  $$("[data-goto-ind]").forEach((a) => a.addEventListener("click", () => selectIndustry(+a.dataset.gotoInd)));
  // auto-advance when the active station's timer bar finishes (CSS animation, paused on hover/focus)
  indRoot.addEventListener("animationend", (e) => e.animationName === "ind-timer" && selectIndustry((+e.target.closest(".ind-btn").dataset.ind + 1) % INDUSTRIES.length));
  new IntersectionObserver(([e]) => indRoot.classList.toggle("live", e.isIntersecting), { threshold: 0.3 }).observe(indRoot);
}

// Marquee: clone sets until half the track covers the widest screen, so -50% loops seamlessly anywhere
const tracks = $$(".marquee-track");
tracks.forEach((t) => {
  const w = Math.max(innerWidth, screen.width);
  while (t.scrollWidth < w * 2) [...t.children].forEach((u) => { const c = u.cloneNode(true); c.removeAttribute("aria-label"); c.setAttribute("aria-hidden", "true"); t.append(c); });
  t.style.animationDuration = `calc(var(--dur) * ${t.children.length / 2})`; // keep speed constant
});
// scrolling throws the marquees forward, then they ease back to cruising speed
if (lenis) {
  let boost = 0;
  lenis.on("scroll", ({ velocity }) => (boost = Math.max(boost, Math.min(Math.abs(velocity) * 0.3, 5))));
  const anims = tracks.map((t) => t.getAnimations()[0]).filter(Boolean);
  (function tick() {
    if (boost > 0.01) { boost *= 0.93; anims.forEach((a) => (a.playbackRate = 1 + boost)); }
    requestAnimationFrame(tick);
  })();
}

// Contact form + EmailJS
const form = $("#contact-form");
if (form) {
  const status = $("[data-status]", form);
  const btn = $("button[type=submit]", form);
  const label = $("[data-label]", btn);
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const rules = {
    name: (v) => v.trim().length > 0,
    email: (v) => emailRe.test(v.trim()),
    message: (v) => v.trim().length >= 10,
  };
  const check = (input, show) => {
    const field = input.closest(".field");
    const rule = rules[input.name];
    const ok = rule ? rule(input.value) : input.value.trim().length > 0;
    field.classList.toggle("ok", ok);
    if (show && rule) field.classList.toggle("bad", !ok);
    if (ok) field.classList.remove("bad");
    input.setAttribute("aria-invalid", rule ? String(!ok) : "false");
    return ok || !rule;
  };
  // ticket dot travels From -> To as required fields become valid
  const progress = () => {
    form.classList.remove("sent");
    form.style.setProperty("--p", Object.keys(rules).filter((n) => rules[n](form.elements[n].value)).length / 3);
  };
  $$(".input", form).forEach((i) => {
    i.addEventListener("input", () => { check(i, false); progress(); });
    i.addEventListener("blur", () => i.value && check(i, true));
  });

  const setStatus = (msg, tone) => {
    status.textContent = msg;
    status.style.color = tone === "error" ? "var(--err)" : tone === "ok" ? "var(--l-ai)" : "var(--soft)";
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const inputs = $$(".input", form);
    const valid = inputs.map((i) => check(i, true)).every(Boolean);
    if (!valid) {
      $(".field.bad .input", form)?.focus();
      setStatus("Please fix the highlighted fields.", "error");
      return;
    }
    if (form.elements.website.value) return; // honeypot: silently drop bots

    if (!window.emailjs || Object.values(EMAILJS).some((v) => v.startsWith("YOUR_"))) {
      setStatus("Email is not configured yet. Please email info@qjenterpriseinc.net directly.", "error");
      return;
    }

    btn.disabled = true;
    label.textContent = "Sending...";
    setStatus("", "");
    try {
      const val = (n) => form.elements[n].value.trim();
      await emailjs.send(EMAILJS.serviceId, EMAILJS.templateId, {
        name: val("name"),
        email: val("email"),
        company: val("company") || "-",
        message: val("message"),
        services: $$("[name=services]:checked", form).map((c) => c.value).join(", ") || "-",
      }, { publicKey: EMAILJS.publicKey });
      form.reset();
      progress();
      form.classList.add("sent");
      $$(".field", form).forEach((f) => f.classList.remove("ok", "bad"));
      setStatus("Thanks. Your message is on its way, we'll reply within one business day.", "ok");
    } catch (err) {
      console.error("EmailJS error", err);
      setStatus("Message could not be sent. Please try again or email info@qjenterpriseinc.net.", "error");
    } finally {
      btn.disabled = false;
      label.textContent = "Send message";
    }
  });
}

// Blog filter
const blog = $("[data-blog]");
if (blog) {
  const cards = $$("[data-cat]", blog);
  const count = $("[data-blog-count]");
  $$(".filter").forEach((f) =>
    f.addEventListener("click", () => {
      $$(".filter").forEach((x) => x.setAttribute("aria-pressed", x === f));
      let n = 0;
      cards.forEach((c) => {
        const show = f.dataset.filter === "all" || c.dataset.cat === f.dataset.filter;
        c.hidden = !show;
        if (show) {
          n++;
          c.animate?.([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: reduceMotion ? 0 : 500, delay: n * 50, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
        }
      });
      count.textContent = `Showing ${n} article${n === 1 ? "" : "s"}`;
      $("[data-blog-empty]").hidden = n > 0;
    })
  );
}

$$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

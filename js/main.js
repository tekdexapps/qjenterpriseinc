/* QJ Enterprise Inc site script */

// EmailJS IDs are filled in at build time by scripts/dist.mjs from env vars (Netlify) or .env (local).
// Keep the placeholders here: real values never live in source. Template vars: {{name}} {{email}} {{company}} {{services}} {{message}}
const EMAILJS = {
  publicKey: "YOUR_PUBLIC_KEY",
  serviceId: "YOUR_SERVICE_ID",
  templateId: "YOUR_TEMPLATE_ID",
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches && !reduceMotion;
// Swipe rails (services, blog on small screens): prev/next step one card; ends disable their button
const railArrows = (rail, box) => {
  const prev = $("[data-rail-prev]", box), next = $("[data-rail-next]", box);
  const step = (d) => {
    const card = $$(":scope > :not([hidden])", rail)[0];
    rail.scrollBy({ left: d * (card.offsetWidth + parseFloat(getComputedStyle(rail).columnGap)), behavior: reduceMotion ? "auto" : "smooth" });
  };
  prev.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  const sync = () => {
    prev.disabled = rail.scrollLeft < 4;
    next.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 4;
  };
  rail.addEventListener("scroll", sync, { passive: true });
  sync();
  return sync;
};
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

// Header: always visible; frosts over once the page scrolls
const header = $("[data-header]");
const menu = $("#mobile-menu");
if (header) {
  const onScroll = () => header.toggleAttribute("data-scrolled", scrollY > 24);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

// Nav: a pill glides to the hovered link (the current page has its own CSS highlight)
const navLinks = $("[data-navlinks]");
if (navLinks) {
  const set = (a) => {
    navLinks.style.setProperty("--px", a.offsetLeft + "px");
    navLinks.style.setProperty("--pw", a.offsetWidth + "px");
    navLinks.style.setProperty("--po", 1);
  };
  $$(".nav-link", navLinks).forEach((a) => a.addEventListener("pointerenter", () => set(a)));
  navLinks.addEventListener("pointerleave", () => navLinks.style.setProperty("--po", 0));
}

// Mobile menu (full screen)
const menuBtn = $("[data-menu-toggle]");
if (menuBtn && menu) {
  const setOpen = (open) => {
    menu.classList.toggle("open", open);
    menu.inert = !open;
    root.style.overflow = open ? "hidden" : "";
    open ? lenis?.stop() : lenis?.start();
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  menuBtn.addEventListener("click", () => setOpen(!menu.classList.contains("open")));
  menu.addEventListener("click", (e) => e.target.closest("a") && setOpen(false));
  matchMedia("(min-width: 1024px)").addEventListener("change", (e) => e.matches && setOpen(false));
  addEventListener("keydown", (e) => e.key === "Escape" && menu.classList.contains("open") && setOpen(false));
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
  { rootMargin: "0px 0px -12% 0px" }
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

// Hero orbit: services circle the QJ hub on a tilted plane; the pointer tilts it, hovering a service slows it
const orbit = $("[data-orbit]");
if (orbit) {
  const nodes = $$(".orbit-node", orbit), plane = $("[data-orbit-plane]", orbit);
  const beams = nodes.map((n) => {
    const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l.style.setProperty("--c", n.style.getPropertyValue("--c"));
    $("[data-orbit-beams]", orbit).append(l);
    return l;
  });
  const t0 = performance.now() + introDelay + 250;
  let ang = 0, speed = 1, hold = -1, mx = 0, my = 0, tx = 0, ty = 0, last = 0, on = false, running = false;
  nodes.forEach((n, i) => {
    ["mouseenter", "focus"].forEach((e) => n.addEventListener(e, () => { hold = i; reduceMotion && frame(t0); }));
    ["mouseleave", "blur"].forEach((e) => n.addEventListener(e, () => { hold = -1; reduceMotion && frame(t0); }));
  });
  if (finePointer) $(".hero")?.addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
  function frame(now) {
    const dt = Math.min(now - (last || now), 50) / 1000;
    last = now;
    speed += ((hold < 0 ? 1 : 0.06) - speed) * 0.08;
    ang += (dt * speed * Math.PI * 2) / 55;
    tx += (mx - tx) * 0.05; ty += (my - ty) * 0.05;
    const p = reduceMotion ? 1 : Math.min(Math.max((now - t0) / 1300, 0), 1), k = 1 - (1 - p) ** 4; // nodes burst out of the hub
    const w = orbit.offsetWidth, R = 0.41 * w * k, ratio = (w < 480 ? 0.6 : 0.38) + ty * 0.14, deg = -12 + tx * 12, rot = (deg * Math.PI) / 180;
    plane.setAttribute("transform", `rotate(${deg}) scale(1 ${ratio / 0.38})`);
    nodes.forEach((n, i) => {
      const t = ang + (i * Math.PI * 2) / nodes.length, d = Math.sin(t); // d: -1 back .. 1 front
      const x = Math.cos(t) * R, y = d * R * ratio;
      const X = x * Math.cos(rot) - y * Math.sin(rot), Y = x * Math.sin(rot) + y * Math.cos(rot);
      const dim = hold < 0 || hold === i ? 1 : 0.45;
      n.style.transform = `translate(${X}px, ${Y}px) scale(${0.88 + 0.12 * d})`;
      n.style.opacity = k * dim * (0.7 + (0.3 * (d + 1)) / 2);
      n.style.zIndex = d > 0 ? 60 : 40;
      beams[i].setAttribute("x2", (X / w) * 100);
      beams[i].setAttribute("y2", (Y / w) * 100);
      beams[i].style.opacity = k * dim * (0.3 + (0.4 * (d + 1)) / 2);
      beams[i].classList.toggle("on", hold === i);
    });
  }
  const loop = (now) => { frame(now); if ((running = on)) requestAnimationFrame(loop); };
  if (reduceMotion) { frame(t0); addEventListener("resize", () => frame(t0)); }
  else new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !running) { running = true; last = 0; requestAnimationFrame(loop); } }).observe(orbit);
}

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
    items.forEach((b, k) => b.setAttribute("aria-current", k === i));
    panes.forEach((p, k) => p.classList.toggle("on", k === i));
    card.dataset.num = String(i + 1).padStart(2, "0");
  };
  const span = () => svc.offsetHeight - innerHeight;
  const onScroll = () => {
    if (!lg.matches) return;
    const p = Math.min(Math.max(-svc.getBoundingClientRect().top / span(), 0), 0.9999);
    const f = p * panes.length;
    const seg = f - Math.floor(f), roll = Math.min(Math.max((seg - 0.72) / 0.28, 0), 1);
    svc.style.setProperty("--seg", seg.toFixed(3));
    // photo reel: holds on each service, rolls to the next over the last stretch of its scroll segment
    svc.style.setProperty("--sp", Math.min(Math.floor(f) + roll * roll * (3 - 2 * roll), panes.length - 1).toFixed(4));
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
  // below desktop the panes are a swipe rail: track position for the meter + active card
  const rail = $(".svc-panes", svc), count = $("[data-svc-count]", svc);
  rail.addEventListener("scroll", () => {
    if (lg.matches) return;
    const p = rail.scrollLeft / (rail.scrollWidth - rail.clientWidth || 1);
    const i = Math.round(p * (panes.length - 1));
    svc.style.setProperty("--mp", p.toFixed(3));
    activate(i);
    count.textContent = String(i + 1).padStart(2, "0");
  }, { passive: true });
  railArrows(rail, $(".svc-meter", svc));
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

// Industries deck: the chosen card expands; a CSS timer bar advances to the next one
const indRoot = $("[data-industries]");
const indCards = $$(".ind-card", indRoot || document);
function selectIndustry(i) {
  indCards.forEach((c, k) => {
    c.classList.toggle("on", k === i);
    $(".ind-tab", c).setAttribute("aria-expanded", k === i);
  });
}
if (indRoot) {
  $$(".ind-tab", indRoot).forEach((b) => b.addEventListener("click", () => selectIndustry(+b.dataset.ind)));
  $$("[data-goto-ind]").forEach((a) => a.addEventListener("click", () => selectIndustry(+a.dataset.gotoInd)));
  indRoot.addEventListener("animationend", (e) => e.animationName === "ind-timer" && selectIndustry((indCards.indexOf(e.target.closest(".ind-card")) + 1) % indCards.length));
  new IntersectionObserver(([e]) => indRoot.classList.toggle("live", e.isIntersecting), { threshold: 0.3 }).observe(indRoot);
}

// Stack: the lit layer spotlights its tools in both marquees; cycles on its own until someone points at it
const stack = $("#stack"), layerBtns = $$("[data-layer]");
if (stack && layerBtns.length) {
  const cap = $("[data-layer-cap]");
  let k = 0, held = false, seen = false;
  const pick = (i) => {
    k = i;
    const b = layerBtns[i];
    layerBtns.forEach((x) => x.setAttribute("aria-pressed", x === b));
    stack.dataset.focus = b.dataset.layer;
    cap.style.setProperty("--c", `var(--l-${b.dataset.layer})`);
    $("b", cap).textContent = b.dataset.tools;
    $("span", cap).textContent = b.dataset.text;
    cap.animate?.([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: reduceMotion ? 0 : 450, easing: "cubic-bezier(.16,1,.3,1)" });
  };
  layerBtns.forEach((b, i) => ["mouseenter", "focus", "click"].forEach((e) => b.addEventListener(e, () => { held = true; if (k !== i) pick(i); })));
  $(".stack-mid", stack).addEventListener("mouseleave", () => (held = false));
  new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.4 }).observe(stack);
  pick(0);
  if (!reduceMotion) setInterval(() => seen && !held && pick((k + 1) % layerBtns.length), 2800);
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
  // side panel ready check fills as the required blanks become valid
  const progress = (sent) => {
    form.classList.toggle("sent", !!sent);
    const done = sent ? Object.keys(rules) : Object.keys(rules).filter((n) => rules[n](form.elements[n].value));
    form.dataset.done = done.length;
    $("[data-filled]", form).textContent = done.length;
    $("[data-say]", form).textContent = sent ? "Sent. Talk soon." : ["Three quick things and we're set", "Good start, two to go", "Almost there, one more", "Ready to send"][done.length];
    $$("[data-need]", form).forEach((li) => li.classList.toggle("done", done.includes(li.dataset.need)));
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
      progress(true);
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
  // per-category count badge in each filter pill
  $$(".filter").forEach((f) => {
    const k = cards.filter((c) => f.dataset.filter === "all" || c.dataset.cat === f.dataset.filter).length;
    f.insertAdjacentHTML("beforeend", `<span class="n" aria-hidden="true">${k}</span>`);
  });
  // phones: articles are a swipe rail; meter tracks position across the visible cards
  const rail = $(".bl-rail", blog), meter = $("[data-bl-meter]", blog);
  const pad = (n) => String(n).padStart(2, "0");
  const syncArrows = railArrows(rail, meter);
  const syncRail = () => {
    const shown = cards.filter((c) => !c.hidden), n = shown.length;
    const p = rail.scrollLeft / (rail.scrollWidth - rail.clientWidth || 1);
    const i = Math.round(p * (n - 1));
    meter.style.setProperty("--n", n);
    meter.style.setProperty("--mp", p.toFixed(3));
    $("[data-svc-count]", meter).textContent = pad(i + 1);
    $("[data-total]", meter).textContent = pad(n);
    meter.hidden = n < 2;
    shown.forEach((c, k) => c.classList.toggle("on", k === i));
  };
  rail.addEventListener("scroll", syncRail, { passive: true });
  syncRail();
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
      rail.scrollLeft = 0;
      syncRail();
      syncArrows();
      f.scrollIntoView({ block: "nearest", inline: "center", behavior: reduceMotion ? "auto" : "smooth" });
    })
  );
}

// Back-to-top: shows after one screen, ring = scroll progress
const toTop = $("[data-to-top]");
if (toTop) {
  const sync = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    toTop.style.setProperty("--p", max > 0 ? (scrollY / max).toFixed(3) : 0);
    toTop.classList.toggle("show", scrollY > innerHeight * 0.9);
  };
  addEventListener("scroll", sync, { passive: true });
  sync();
}

$$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

// Clean URLs: anchor links still scroll to their section, but the #fragment is dropped from the
// address bar. "load" runs after the #svc-* landing handler above has read location.hash.
const dropHash = () => location.hash && history.replaceState(history.state, "", location.pathname + location.search);
addEventListener("hashchange", dropHash);
addEventListener("load", () => setTimeout(dropHash, 50));

// Progressive enhancement only: without this file the menu still reads and the slip is a plain WhatsApp form.
// No innerHTML anywhere: every dynamic string goes through textContent.
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const data = JSON.parse(document.getElementById("site-data").textContent);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const money = (n) => `${data.currency} ${Number(n).toLocaleString("en-US")}`;

  // Entrances
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -10% 0px" });
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  // The looping clip stays still for people who ask for less motion
  if (reduced) document.querySelectorAll("video").forEach((v) => { v.removeAttribute("autoplay"); v.pause(); });

  // Pinned hero: the card shrinks toward the bottom-left as the room scrolls away
  const hero = document.querySelector("[data-hero]");
  const card = document.querySelector("[data-card]");
  if (hero && card && !reduced) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const range = hero.offsetHeight - innerHeight;
      const p = Math.min(1, Math.max(0, scrollY / (range || 1)));
      card.style.transform = `scale(${1 - 0.22 * p}) translateY(${-4 * p}%)`;
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  // Open now, worked out in the café's own time zone. Closing times before the opening time run past midnight.
  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const mins = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const clock = (m) => {
    m %= 1440;
    if (m === 0) return "midnight";
    const h = Math.floor(m / 60), mm = m % 60;
    if (h === 12 && !mm) return "noon";
    return `${h % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
  };
  function now() {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: data.tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    return { day: DAYS.indexOf(get("weekday").toLowerCase().slice(0, 3)), min: Number(get("hour")) * 60 + Number(get("minute")) };
  }
  function openState() {
    const { day, min } = now();
    const y = data.hours[DAYS[(day + 6) % 7]], t = data.hours[DAYS[day]];
    if (y && mins(y[1]) <= mins(y[0]) && min < mins(y[1])) return { open: true, closes: mins(y[1]) };
    if (t) {
      const o = mins(t[0]), c = mins(t[1]) <= o ? mins(t[1]) + 1440 : mins(t[1]);
      if (min >= o && min < c) return { open: true, closes: c };
      if (min < o) return { open: false, opens: `today at ${clock(o)}` };
    }
    for (let i = 1; i <= 7; i++) {
      const h = data.hours[DAYS[(day + i) % 7]];
      if (h) return { open: false, opens: `${i === 1 ? "tomorrow" : "on " + DAYS[(day + i) % 7]} at ${clock(mins(h[0]))}` };
    }
    return { open: false, opens: "soon" };
  }
  let state = openState();
  function status() {
    state = openState();
    const head = state.open ? "Open now" : "Closed now";
    const rest = state.open ? `, taking orders until ${clock(state.closes)}.` : `. Orders sent now are made when we open ${state.opens}.`;
    document.querySelectorAll("[data-status]").forEach((el) => {
      const strong = document.createElement("strong");
      strong.textContent = head;
      el.replaceChildren(strong, document.createTextNode(rest));
    });
  }
  status();
  setInterval(status, 60_000);

  // The order slip: steppers on the menu sheet fill it, and it is sent as a WhatsApp message.
  const slip = document.querySelector("[data-slip]");
  if (!slip) return;
  const cart = new Map();
  const lines = slip.querySelector("[data-lines]");
  const empty = slip.querySelector("[data-empty]");
  const totalEl = slip.querySelector("[data-total]");
  const note = slip.querySelector("[data-note]");
  const err = slip.querySelector("[data-error]");
  const barCount = slip.querySelector("[data-bar-count]");
  const barTotal = slip.querySelector("[data-bar-total]");
  const toggle = slip.querySelector("[data-slip-toggle]");
  const D = data.delivery;
  const field = (k) => slip.querySelector(`[data-field="${k}"]`);
  const how = () => slip.querySelector("[data-how]:checked").value;

  function sums() {
    let items = 0, sub = 0;
    for (const [id, q] of cart) { items += q; sub += data.menu[id].price * q; }
    const fee = how() === "delivery" && sub < D.freeFrom ? D.fee : 0;
    return { items, sub, fee, total: sub + fee };
  }

  function render(changed) {
    const s = sums();
    lines.replaceChildren(...[...cart].map(([id, q]) => {
      const li = document.createElement("li");
      if (id === changed) li.className = "new";
      const a = document.createElement("span"), b = document.createElement("span");
      a.textContent = `${q} × ${data.menu[id].name}`;
      b.textContent = money(data.menu[id].price * q);
      li.append(a, b);
      return li;
    }));
    if (s.fee) {
      const li = document.createElement("li");
      const a = document.createElement("span"), b = document.createElement("span");
      a.textContent = "Delivery"; b.textContent = money(s.fee);
      li.append(a, b); lines.append(li);
    }
    empty.hidden = s.items > 0;
    totalEl.textContent = money(s.total);
    barCount.textContent = s.items ? `${s.items} item${s.items > 1 ? "s" : ""}, view order` : "Your order is empty";
    barTotal.textContent = s.items ? money(s.total) : "";
    slip.classList.toggle("has-items", s.items > 0);
    slip.classList.toggle("delivery", how() === "delivery");
    const short = how() === "delivery" && s.sub < D.minimum;
    note.classList.toggle("warn", short && s.items > 0);
    note.textContent = how() === "delivery"
      ? (short ? `Delivery starts at ${money(D.minimum)}; add ${money(D.minimum - s.sub)} more.` : `Delivery to ${D.areas} in ${D.minutes} minutes. ${s.fee ? `Free from ${money(D.freeFrom)}.` : "Delivery is free on this order."}`)
      : `Pickup from the counter. ${state.open ? "Ready in about 10 minutes." : `We open ${state.opens}.`}`;
    document.querySelectorAll("[data-item]").forEach((li) => {
      const q = cart.get(li.dataset.item) || 0;
      li.classList.toggle("has", q > 0);
      const out = li.querySelector("[data-qty]");
      out.textContent = String(q);
      if (li.dataset.item === changed && !reduced) { out.classList.remove("bump"); void out.offsetWidth; out.classList.add("bump"); }
    });
    err.textContent = "";
  }

  document.addEventListener("click", (e) => {
    const plus = e.target.closest("[data-plus]"), minus = e.target.closest("[data-minus]");
    if (!plus && !minus) return;
    const id = (plus || minus).dataset[plus ? "plus" : "minus"];
    if (!Object.hasOwn(data.menu, id)) return;
    const q = Math.max(0, Math.min(20, (cart.get(id) || 0) + (plus ? 1 : -1)));
    if (q) cart.set(id, q); else cart.delete(id);
    render(id);
  });
  slip.querySelectorAll("[data-how]").forEach((r) => r.addEventListener("change", () => render()));
  toggle.addEventListener("click", () => {
    const open = slip.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  slip.addEventListener("submit", (e) => {
    e.preventDefault();
    const s = sums();
    const fail = (msg, el) => { err.textContent = msg; el?.focus(); };
    if (!s.items) return fail("Add something from the menu first.");
    if (!field("name").value.trim()) return fail("Enter your name first.", field("name"));
    if (how() === "delivery" && s.sub < D.minimum) return fail(`Delivery starts at ${money(D.minimum)}.`);
    if (how() === "delivery" && !field("address").value.trim()) return fail("Enter the delivery address.", field("address"));
    const msg = [`Hi ${data.name}, new order from ${field("name").value.trim()}:`, ""];
    for (const [id, q] of cart) msg.push(`${q} × ${data.menu[id].name}, ${money(data.menu[id].price * q)}`);
    if (s.fee) msg.push(`Delivery, ${money(s.fee)}`);
    msg.push(`Total: ${money(s.total)}`, "");
    msg.push(how() === "delivery" ? `Delivery to: ${field("address").value.trim()}` : "Pickup from the counter");
    if (field("note").value.trim()) msg.push(`Note: ${field("note").value.trim()}`);
    window.open(`https://wa.me/${data.whatsapp}?text=${encodeURIComponent(msg.join("\n"))}`, "_blank", "noopener");
  });

  render();
})();

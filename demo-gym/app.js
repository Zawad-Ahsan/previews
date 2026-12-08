// Progressive enhancement only: the page is complete without this file.
// No innerHTML anywhere: every dynamic string goes through textContent.
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const data = JSON.parse(document.getElementById("site-data").textContent);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Entrances
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -10% 0px" });
  document.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));

  // Live thing: open now / closes in, worked out in the gym's own time zone
  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const mins = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const clock = (m) => {
    if (m >= 1440 || m === 0) return "midnight";
    const h = Math.floor(m / 60), mm = m % 60;
    if (h === 12 && !mm) return "noon";
    return `${h % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
  };
  const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

  function nowInGym() {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: data.tz, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    return { day: DAYS.indexOf(get("weekday").toLowerCase().slice(0, 3)), min: Number(get("hour")) * 60 + Number(get("minute")) };
  }

  function status() {
    const { day, min } = nowInGym();
    const today = data.hours[DAYS[day]];
    let head, rest = "";
    if (today && min >= mins(today[0]) && min < mins(today[1])) {
      head = "Open now";
      rest = `, closes in ${dur(mins(today[1]) - min)}.`;
    } else {
      head = "Closed now";
      for (let i = 0; i < 7; i++) {
        const d = (day + i) % 7, h = data.hours[DAYS[d]];
        if (!h || (i === 0 && min >= mins(h[0]))) continue;
        rest = `, opens ${i === 0 ? "today" : i === 1 ? "tomorrow" : "on " + DAYS[d]} at ${clock(mins(h[0]))}.`;
        break;
      }
    }
    const L = data.ladies, lf = mins(L.from), lt = mins(L.to);
    let ladies = "";
    if (L.days.includes(DAYS[day])) {
      if (min >= lf && min < lt) ladies = ` Ladies' hours now, until ${clock(lt)}.`;
      else if (min < lf) ladies = ` Ladies' hours today from ${clock(lf)} to ${clock(lt)}.`;
    }
    document.querySelectorAll("[data-status]").forEach((el) => {
      const strong = document.createElement("strong");
      strong.textContent = head;
      el.replaceChildren(strong, document.createTextNode(rest + ladies));
    });
  }
  status();
  setInterval(status, 60_000);

  // Billing period toggle
  const periodButtons = document.querySelectorAll(".periods button");
  periodButtons.forEach((btn) => btn.addEventListener("click", () => {
    const months = btn.dataset.months;
    periodButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    document.querySelectorAll(".price").forEach((el) => {
      const price = JSON.parse(el.dataset.prices)[months];
      el.textContent = `${data.currency} ${Number(price).toLocaleString("en-US")}`;
      const per = el.parentElement.querySelector("[data-per]");
      per.textContent = months === "1" ? "a month" : `for ${months} months, ${data.currency} ${Math.round(price / months)} a month`;
    });
  }));

  // Crossfading pictures: hero on its own, gallery on its own or by tap
  function rotator(container, every, onChange) {
    const imgs = [...container.querySelectorAll("img")];
    let i = 0, timer = null;
    const show = (n) => { imgs[i].classList.remove("on"); i = n % imgs.length; imgs[i].classList.add("on"); onChange?.(imgs[i]); };
    const start = () => { if (!reduced && !timer && imgs.length > 1) timer = setInterval(() => show(i + 1), every); };
    const stop = () => { clearInterval(timer); timer = null; };
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    start();
    return { next: () => { stop(); show(i + 1); start(); } };
  }
  const hero = document.querySelector("[data-rotate]");
  if (hero) rotator(hero, 6000);
  const frame = document.querySelector("[data-gallery]");
  const caption = document.querySelector("[data-caption]");
  if (frame) {
    const g = rotator(frame, 3000, (img) => { caption.textContent = img.dataset.caption; });
    frame.addEventListener("click", g.next);
  }

  // Coupon: builds a WhatsApp message from the answers. Nothing is sent to this site.
  const form = document.querySelector("[data-coupon]");
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = (k) => form.querySelector(`[data-field="${k}"]`).value.trim();
    const err = form.querySelector("[data-error]");
    if (!val("name")) { err.textContent = "Enter your name first."; form.querySelector('[data-field="name"]').focus(); return; }
    err.textContent = "";
    const lines = [`Hi ${data.name}, I'm ${val("name")} and I'd like to book my free session.`];
    if (val("goal")) lines.push(`Goal: ${val("goal")}`);
    if (val("day")) lines.push(`Day: ${val("day")}`);
    if (val("time")) lines.push(`Time: ${val("time")}`);
    window.open(`https://wa.me/${data.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  });
  form?.querySelector('[data-field="name"]').addEventListener("input", () => { form.querySelector("[data-error]").textContent = ""; });
})();

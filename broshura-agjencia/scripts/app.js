/* Fills agency details from brochure.config.js, builds the QR code,
   and scales the A4 pages to fit small screens. No dependencies besides qrcode.min.js. */
(function () {
  var cfg = window.BROCHURE_CONFIG || {};

  var PLACEHOLDERS = {
    agencyName: "[EMRI I AGJENCISË]",
    tagline: "Agjenci digjitale",
    phone: "[TELEFONI / WHATSAPP]",
    email: "[EMAIL-I]",
    website: "[FAQJA E INTERNETIT]",
    instagram: "[INSTAGRAM]",
    facebook: "[FACEBOOK]",
    city: "[QYTETI]",
  };

  // 1. Text fields: <span data-field="agencyName"></span>
  document.querySelectorAll("[data-field]").forEach(function (el) {
    var key = el.getAttribute("data-field");
    var value = (cfg[key] || "").trim();
    if (key === "website" && value) value = value.replace(/^https?:\/\//, "").replace(/\/$/, "");
    el.textContent = value || PLACEHOLDERS[key] || "[ ]";
    var isPlaceholder = !value && key !== "tagline";
    el.classList.toggle("ph", isPlaceholder);
  });

  // 2. Links (phone, email, website…) only when real values exist
  document.querySelectorAll("[data-href]").forEach(function (el) {
    var key = el.getAttribute("data-href");
    var v = (cfg[key] || "").trim();
    if (!v) return;
    if (key === "phone") el.href = "tel:" + v.replace(/[^\d+]/g, "");
    if (key === "email") el.href = "mailto:" + v;
    if (key === "website") el.href = v;
  });

  // 3. Call to action wording
  var cta = cfg.freeConsultation ? "Kërkoni një konsultë falas" : "Kërkoni një ofertë";
  document.querySelectorAll("[data-cta]").forEach(function (el) { el.textContent = cta; });

  // 4. QR code → only for a valid URL
  var qr = document.getElementById("qr");
  if (qr) {
    var url = (cfg.website || "").trim();
    if (/^https?:\/\/[^\s.]+\.[^\s]+$/.test(url) && window.QRCode) {
      qr.innerHTML = "";
      new window.QRCode(qr, { text: url, width: 256, height: 256, colorDark: "#111317", colorLight: "#ffffff", correctLevel: window.QRCode.CorrectLevel.M });
      qr.classList.add("has-code");
    }
  }

  // 5. Optional portfolio example
  if (cfg.showPortfolio7ven === false) {
    document.querySelectorAll("[data-portfolio]").forEach(function (el) { el.remove(); });
    document.querySelectorAll("[data-portfolio-fallback]").forEach(function (el) { el.hidden = false; });
  }

  // 6. Fit A4 pages to the screen width (screen only; print uses real size)
  var PAGE_PX = 794; // 210mm at 96dpi
  function fit() {
    var avail = Math.min(window.innerWidth, document.documentElement.clientWidth) - 24;
    var z = Math.min(1, avail / PAGE_PX);
    document.documentElement.style.setProperty("--page-zoom", z.toFixed(4));
  }
  fit();
  window.addEventListener("resize", fit);

  // 7. Highlight the current page in the navigation
  var links = document.querySelectorAll(".nav a[href^='#p']");
  if ("IntersectionObserver" in window && links.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll(".page").forEach(function (p) { io.observe(p); });
  }
})();

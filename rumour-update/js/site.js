(function () {
  var R = window.RUMOUR || { products: {}, groups: {}, photos: {}, desc: {} };
  var SYMBOL = { aed: "AED ", gbp: "£", usd: "$" };
  var root = /\/blog\//.test(location.pathname) ? "../" : "";

  // ---------- currency ----------
  var cur = "aed";
  try { cur = localStorage.getItem("rumour-currency") || "aed"; } catch (e) {}
  function fmt(obj) { return SYMBOL[cur] + Number(obj[cur]).toLocaleString("en-GB"); }
  function paintPrices() {
    document.querySelectorAll("[data-price]").forEach(function (el) {
      var p = JSON.parse(el.getAttribute("data-price"));
      el.textContent = (el.textContent.indexOf("From") === 0 ? "From " : "") + fmt(p);
    });
    if (window.__pdpUpdate) window.__pdpUpdate();
  }
  function setCurrency(c) {
    cur = c;
    try { localStorage.setItem("rumour-currency", c); } catch (e) {}
    document.querySelectorAll(".currency").forEach(function (s) { s.value = c; });
    paintPrices();
    if (window.Snipcart && Snipcart.api) { try { Snipcart.api.session.setCurrency(c); } catch (e) {} }
  }
  document.querySelectorAll(".currency").forEach(function (s) {
    s.value = cur;
    s.addEventListener("change", function () { setCurrency(s.value); });
  });

  // ---------- mobile menu ----------
  var nav = document.querySelector(".topnav"), tog = document.querySelector(".menu-toggle");
  if (tog) tog.addEventListener("click", function () {
    var open = nav.classList.toggle("open"); tog.setAttribute("aria-expanded", open);
  });

  // ---------- product page ----------
  var pdp = document.querySelector(".pdp");
  if (pdp) {
    var slug = pdp.getAttribute("data-product"), prod = R.products[slug];
    var state = { length: Object.keys(prod.options)[0], group: null, shade: null, qty: 1, photo: 0 };
    var btn = document.getElementById("addBtn"), main = document.getElementById("mainImg");
    var thumbs = document.getElementById("thumbs"), qty = document.getElementById("qty");

    function priceFor(g) { return prod.options[state.length][g]; }
    function fromPrice() {
      var o = prod.options[state.length], best = null;
      Object.keys(o).forEach(function (g) { if (!best || o[g].aed < best.aed) best = o[g]; });
      return best;
    }
    function packText() {
      var w = prod.weights && prod.weights[state.length];
      return w ? prod.pack.replace(/\d+g/, w) : prod.pack;
    }
    function update() {
      var ps = document.getElementById("packSpec"); if (ps) ps.textContent = packText();
      pdp.querySelectorAll(".gp").forEach(function (em) { em.textContent = fmt(priceFor(em.dataset.group)); });
      if (!state.shade) {
        document.getElementById("price").textContent = "From " + fmt(fromPrice());
        document.getElementById("shadeLabel").textContent = "tap a shade to see its price";
        document.getElementById("shadeName").style.display = "none";
        var anyPhoto = Object.keys(R.photos)[0];
        if (anyPhoto) main.style.backgroundImage = "url(" + root + R.photos[anyPhoto][0] + ")";
        thumbs.innerHTML = "";
        btn.disabled = true; btn.textContent = "Choose a shade";
        return;
      }
      document.getElementById("shadeName").style.display = "";
      btn.disabled = false; btn.textContent = "Pre-order now";
      var p = priceFor(state.group);
      document.getElementById("price").textContent = fmt(p);
      var desc = R.desc[state.shade] ? " (" + R.desc[state.shade] + ")" : "";
      document.getElementById("shadeLabel").textContent = state.shade + desc + " · " + R.groups[state.group];
      document.getElementById("shadeName").textContent = state.shade;
      // photos
      var photos = R.photos[state.shade] || [];
      var sw = pdp.querySelector('.swatch[data-shade="' + CSS.escape(state.shade) + '"][data-group="' + state.group + '"]');
      main.style.backgroundImage = photos.length ? "url(" + root + photos[state.photo] + ")" : sw.style.backgroundImage;
      thumbs.innerHTML = "";
      if (photos.length > 1) photos.forEach(function (ph, i) {
        var b = document.createElement("button"); b.type = "button";
        b.style.backgroundImage = "url(" + root + ph + ")"; if (i === state.photo) b.className = "on";
        b.setAttribute("aria-label", state.shade + " photo " + (i + 1));
        b.onclick = function () { state.photo = i; update(); }; thumbs.appendChild(b);
      });
      // snipcart button
      var id = slug + "-" + state.length + "-" + state.group;
      btn.setAttribute("data-item-id", id);
      btn.setAttribute("data-item-name", prod.name + " " + state.length + '" ' + packText().split(" ")[0] + ' (' + R.groups[state.group] + ")");
      btn.setAttribute("data-item-price", JSON.stringify(p));
      btn.setAttribute("data-item-description", packText() + ". Pre-order, delivery usually 1 to 2 weeks.");
      btn.setAttribute("data-item-custom1-value", state.shade);
      btn.setAttribute("data-item-quantity", state.qty);
      btn.setAttribute("data-item-image", photos.length ? location.origin + "/" + photos[0] : location.origin + "/images/logo.png");
      btn.setAttribute("data-item-url", "/products.json");
    }
    window.__pdpUpdate = update;
    pdp.querySelectorAll(".opt").forEach(function (o) {
      o.addEventListener("click", function () {
        pdp.querySelectorAll(".opt").forEach(function (x) { x.classList.remove("on"); });
        o.classList.add("on"); state.length = o.dataset.length; update();
      });
    });
    pdp.querySelectorAll(".swatch").forEach(function (s) {
      s.addEventListener("click", function () {
        pdp.querySelectorAll(".swatch").forEach(function (x) { x.classList.remove("on"); });
        s.classList.add("on"); state.group = s.dataset.group; state.shade = s.dataset.shade; state.photo = 0; update();
      });
    });
    function setQty(n) { state.qty = Math.max(1, Math.min(20, n || 1)); qty.value = state.qty; update(); }
    document.getElementById("qMinus").onclick = function () { setQty(state.qty - 1); };
    document.getElementById("qPlus").onclick = function () { setQty(state.qty + 1); };
    qty.addEventListener("change", function () { setQty(parseInt(qty.value, 10)); });
    update();
    // open a shade straight from a link like genius-weft.html#shade=Chatter
    var hm = location.hash.match(/shade=([^&]+)/);
    if (hm) { var want = decodeURIComponent(hm[1]);
      pdp.querySelectorAll(".swatch").forEach(function (s) { if (s.dataset.shade === want) s.click(); }); }
  }
  paintPrices();

  // ---------- Snipcart ----------
  var key = window.SNIPCART_KEY || "";
  if (key && key.indexOf("PASTE_") !== 0) {
    var d = document.createElement("div");
    d.id = "snipcart"; d.hidden = true;
    d.setAttribute("data-api-key", key);
    d.setAttribute("data-currency", cur);
    d.setAttribute("data-config-modal-style", "side");
    document.body.appendChild(d);
    document.addEventListener("snipcart.ready", function () { setCurrency(cur); });
    var s = document.createElement("script");
    s.async = true; s.src = "https://cdn.snipcart.com/themes/v3.7.1/default/snipcart.js";
    document.body.appendChild(s);
  } else {
    // Preview mode: no Snipcart key yet, so show a friendly message instead of a broken basket
    document.addEventListener("click", function (ev) {
      var t = ev.target.closest(".snipcart-add-item, .snipcart-checkout");
      if (!t) return;
      ev.preventDefault();
      var msg = t.classList.contains("snipcart-add-item")
        ? "Added: " + t.getAttribute("data-item-name") + ", " + t.getAttribute("data-item-custom1-value") + " × " + t.getAttribute("data-item-quantity") + "\n\n(Preview only: checkout switches on once the Snipcart key is added.)"
        : "The basket switches on once the Snipcart key is added.";
      toast(msg);
    });
  }
  function toast(m) {
    var t = document.createElement("div");
    t.textContent = m;
    t.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#2B1B33;color:#fff;padding:16px 22px;border-radius:16px;font-size:.88rem;z-index:999;max-width:90vw;white-space:pre-line;box-shadow:0 20px 40px -10px rgba(0,0,0,.4)";
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 4200);
  }
})();

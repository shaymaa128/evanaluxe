// extras.js — separate file. Does not change script.js or any old function.
// It is loaded at the end of index.html and collection.html:
//   <script src="extras.js"></script>

(function () {
  // ---------- 1) First "Add to cart" popup (once per visit) ----------
  // Shows the 2 option pictures (images/options1.webp and images/options2.webp).
  // It closes when the customer clicks OK or the X in the top right corner.
  var SEEN_KEY = "evana_price_note_seen";
  var PICTURES = [
    { src: "images/options1.webp", alt: "Option 1" },
    { src: "images/options2.webp", alt: "Option 2" }
  ];

  // For testing: open any page with ?resetpopup in the address to see the popup again
  try {
    if (location.search.indexOf("resetpopup") !== -1) sessionStorage.removeItem(SEEN_KEY);
  } catch (e) {}

  function alreadySeen() {
    try { return sessionStorage.getItem(SEEN_KEY) === "1"; } catch (e) { return false; }
  }
  function markSeen() {
    try { sessionStorage.setItem(SEEN_KEY, "1"); } catch (e) {}
  }

  function showOptionsPopup() {
    var overlay = document.createElement("div");
    overlay.id = "evanaOptionsPopup";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(59,42,32,.55);z-index:99999;" +
      "display:flex;align-items:center;justify-content:center;padding:16px;";

    var box = document.createElement("div");
    box.style.cssText =
      "position:relative;background:#fffdf9;width:100%;max-width:560px;max-height:92vh;overflow:auto;" +
      "padding:46px 16px 18px;border-radius:12px;text-align:center;direction:ltr;" +
      "box-shadow:0 10px 30px rgba(0,0,0,.4);box-sizing:border-box;";

    // X in the top right corner
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.textContent = "×";
    close.style.cssText =
      "position:absolute;top:8px;right:10px;width:34px;height:34px;padding:0 0 3px;" +
      "background:transparent;border:1px solid #dcc7b0;border-radius:50%;color:#8b5a2b;" +
      "font-size:24px;line-height:1;cursor:pointer;";

    // the 2 option pictures, side by side
    var row = document.createElement("div");
    row.style.cssText = "display:flex;gap:10px;justify-content:center;align-items:flex-start;";
    PICTURES.forEach(function (p) {
      var img = document.createElement("img");
      img.src = p.src;
      img.alt = p.alt;
      img.style.cssText =
        "flex:1 1 0;min-width:0;width:50%;max-height:56vh;object-fit:contain;" +
        "background:#f6eee4;border:1px solid #dcc7b0;border-radius:8px;display:block;";
      row.appendChild(img);
    });

    var ok = document.createElement("button");
    ok.type = "button";
    ok.textContent = "OK";
    ok.style.cssText =
      "margin-top:16px;background:#8b5a2b;color:#fff;border:0;padding:10px 40px;" +
      "border-radius:6px;font-size:1rem;cursor:pointer;";

    function closePopup() { overlay.remove(); }
    // Closes ONLY with OK or X (clicking outside does nothing)
    ok.addEventListener("click", closePopup);
    close.addEventListener("click", closePopup);

    box.append(close, row, ok);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    ok.focus();
  }

  // Runs alongside your existing add-to-cart code (does not replace it)
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".add-button, .add-to-cart, [data-add-to-cart]");
    if (btn && !alreadySeen()) {
      markSeen();
      showOptionsPopup();
    }
  }, true);

  // ---------- 2) "Discover collection" -> collection.html ----------
  // Matches a link/button by its text OR its aria-label (your hero picture link
  // has aria-label="Discover New collection" and no text).
  document.addEventListener("click", function (e) {
    var el = e.target.closest("a, button");
    if (!el) return;
    var label = ((el.getAttribute("aria-label") || "") + " " + (el.textContent || "")).toLowerCase();
    if (label.indexOf("discover") !== -1 && label.indexOf("collection") !== -1) {
      e.preventDefault();
      window.location.href = "collection.html";
    }
  }, true);
})();

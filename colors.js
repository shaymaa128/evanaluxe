/* EVANA LUXE — color circles on product cards (shop pages and collection page).
   Usage: EvanaColors.mount(card, product.colors, addButton, insertBeforeElement)
   - tapping a circle slides the product pictures to the picture assigned to that color
   - swiping to a picture that has a color selects that circle
   - the chosen color goes to the cart through addButton.dataset.color / colorImage */
(function () {
    "use strict";

    var CSS =
        ".color-picker{margin:10px 0 12px;text-align:center}" +
        ".color-title{margin:0 0 8px;color:var(--brown,#8b5a2b);font-size:11px;letter-spacing:2px;text-transform:uppercase}" +
        ".color-name{font-weight:bold;letter-spacing:1px}" +
        ".color-dots{display:flex;flex-wrap:wrap;justify-content:center;gap:9px}" +
        ".color-dot{width:28px;height:28px;padding:0;border-radius:50%;border:1px solid rgba(59,42,32,.4);" +
        "box-shadow:inset 0 0 0 2px #fff;cursor:pointer;transition:transform .15s ease,box-shadow .15s ease}" +
        ".color-dot:hover{transform:scale(1.1)}" +
        ".color-dot.on{transform:scale(1.12);box-shadow:inset 0 0 0 2px #fff,0 0 0 2px var(--brown,#8b5a2b)}" +
        ".color-dot:focus-visible{outline:2px solid var(--brown,#8b5a2b);outline-offset:3px}";

    function addCss() {
        if (document.getElementById("evana-colors-css")) return;
        var style = document.createElement("style");
        style.id = "evana-colors-css";
        style.textContent = CSS;
        document.head.appendChild(style);
    }

    function mount(card, colors, addButton, beforeEl, onSelect) {
        var list = (Array.isArray(colors) ? colors : []).filter(function (c) { return c && c.hex; });
        if (!card || !list.length) return null;
        addCss();

        var box = document.createElement("div");
        box.className = "color-picker";
        var title = document.createElement("p");
        title.className = "color-title";
        var nameEl = document.createElement("span");
        nameEl.className = "color-name";
        title.append("Color: ", nameEl);
        var row = document.createElement("div");
        row.className = "color-dots";
        row.setAttribute("role", "group");
        row.setAttribute("aria-label", "Choose a color");
        box.append(title, row);

        var dots = [];
        var current = -1;

        function trackOf() { return card.querySelector(".swipe-track"); }
        function slideTo(index, instant) {
            var track = trackOf();
            if (!track || typeof index !== "number") return;
            track.scrollTo({ left: index * track.clientWidth, behavior: instant ? "auto" : "smooth" });
        }

        function select(i, slide) {
            current = i;
            dots.forEach(function (d, n) {
                d.classList.toggle("on", n === i);
                d.setAttribute("aria-pressed", String(n === i));
            });
            var c = list[i];
            nameEl.textContent = c.name || "";
            if (addButton) {
                addButton.dataset.color = c.name || c.hex;
                if (typeof c.image === "number") addButton.dataset.colorImage = String(c.image);
                else delete addButton.dataset.colorImage;
            }
            if (slide) slideTo(c.image, false);
            if (typeof onSelect === "function") onSelect(c, i);
        }

        list.forEach(function (c, i) {
            var dot = document.createElement("button");
            dot.type = "button";
            dot.className = "color-dot";
            dot.style.backgroundColor = c.hex;
            dot.title = c.name || c.hex;
            dot.setAttribute("aria-label", c.name || c.hex);
            dot.addEventListener("click", function (event) {
                event.preventDefault();
                event.stopPropagation();
                select(i, true);
            });
            dots.push(dot);
            row.appendChild(dot);
        });

        if (beforeEl && beforeEl.parentNode) beforeEl.parentNode.insertBefore(box, beforeEl);
        else card.appendChild(box);

        select(0, false);

        // the swipe gallery is built by script.js a moment after the card appears
        var bound = false;
        function bind() {
            var track = trackOf();
            if (!track || bound) return;
            bound = true;
            if (typeof list[current].image === "number" && list[current].image > 0) slideTo(list[current].image, true);
            var timer = 0;
            track.addEventListener("scroll", function () {
                clearTimeout(timer);
                timer = setTimeout(function () {
                    var index = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
                    if (list[current].image === index) return;
                    for (var i = 0; i < list.length; i++) {
                        if (list[i].image === index) { select(i, false); return; }
                    }
                }, 140);
            }, { passive: true });
        }
        [0, 300, 1200, 3000].forEach(function (ms) { setTimeout(bind, ms); });

        // choose the circle that has this color name (used when the customer picks an option)
        box.selectByName = function (name) {
            var want = String(name || "").trim().toLowerCase();
            for (var i = 0; i < list.length; i++) {
                if (String(list[i].name || "").trim().toLowerCase() === want) {
                    if (i !== current) select(i, true);
                    return true;
                }
            }
            return false;
        };

        return box;
    }

    window.EvanaColors = { mount: mount };
})();

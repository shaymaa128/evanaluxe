/* EVANA LUXE — color editor used by admin.html and collection-manager.html.
   Each color = { name, hex, image }  (image = number of the picture that shows this color, 0 = first) */

const CSS = `
.cc-box{margin:14px 0 8px;padding:12px;border:1px dashed #b98d63;border-radius:10px;background:#fffdf9;color:#3b2a20;text-align:left}
.cc-box .cc-title{margin:0 0 4px;color:#8b5a2b;font-size:14px;font-weight:bold}
.cc-box .cc-hint{margin:0 0 10px;color:#7a6552;font-size:12px;line-height:1.5}
.cc-box .cc-row{margin:0 0 12px;padding:10px;border:1px solid #dcc7b0;border-radius:8px;background:#fff}
.cc-box .cc-top{display:flex;align-items:center;gap:8px}
.cc-box .cc-row input.cc-color,.cc-box .cc-row input.cc-name{box-sizing:border-box}
.cc-box .cc-row input.cc-color{flex:0 0 46px;width:46px;height:40px;padding:2px;margin:0;border:1px solid #dcc7b0;border-radius:6px;background:#fff;cursor:pointer}
.cc-box .cc-row input.cc-name{flex:1;min-width:0;width:auto;height:40px;margin:0;padding:8px 10px;border:1px solid #dcc7b0;border-radius:6px;background:#fff;color:#3b2a20;font-size:14px}
.cc-box .cc-row button.cc-x{flex:0 0 34px;width:34px;height:34px;margin:0;padding:0;border:0;border-radius:50%;background:#b3261e;color:#fff;font-size:18px;line-height:1;cursor:pointer}
.cc-box .cc-row button.cc-x:hover{background:#8e1e18}
.cc-box .cc-label{display:block;margin:10px 0 6px;color:#7a6552;font-size:12px}
.cc-box .cc-pics{display:flex;flex-wrap:wrap;gap:6px}
.cc-box .cc-pics button.cc-th{width:54px;height:54px;margin:0;padding:0;border:2px solid #dcc7b0;border-radius:6px;background:#f6eee4;overflow:hidden;cursor:pointer}
.cc-box .cc-pics button.cc-th:hover{background:#f6eee4;border-color:#b98d63}
.cc-box .cc-pics button.cc-th.on{border-color:#8b5a2b;box-shadow:0 0 0 2px #8b5a2b}
.cc-box .cc-pics button.cc-th img{display:block;width:100%;height:100%;margin:0;object-fit:cover;border-radius:0;background:none}
.cc-box button.cc-add{width:auto;margin:0;padding:9px 16px;border:1px solid #8b5a2b;border-radius:6px;background:#fff;color:#8b5a2b;font-size:14px;font-weight:bold;cursor:pointer}
.cc-box button.cc-add:hover{background:#f6eee4;color:#8b5a2b}
`;

function addCss() {
  if (document.getElementById("cc-css")) return;
  const s = document.createElement("style");
  s.id = "cc-css";
  s.textContent = CSS;
  document.head.appendChild(s);
}

const urlCache = new WeakMap();
/* picture (File or text address) -> address the browser can show */
export function urlOf(f) {
  if (typeof f === "string") return f;
  let u = urlCache.get(f);
  if (!u) { u = URL.createObjectURL(f); urlCache.set(f, u); }
  return u;
}

/* colors ready to save: valid hex, picture number inside the real picture count */
export function cleanColors(list, count) {
  return (Array.isArray(list) ? list : []).map((c) => ({
    name: String((c && c.name) || "").trim(),
    hex: /^#[0-9a-f]{6}$/i.test((c && c.hex) || "") ? c.hex.toLowerCase() : "#000000",
    image: Number.isInteger(c && c.image) && c.image >= 0 && c.image < count ? c.image : 0
  }));
}

/* call when picture number i was removed, so the other colors still point at the right picture */
export function dropPhoto(list, i) {
  (Array.isArray(list) ? list : []).forEach((c) => {
    if (c.image === i) c.image = 0;
    else if (c.image > i) c.image -= 1;
  });
}

/* model.colors is edited in place. getUrls() returns the current pictures in order. */
export function colorEditor(model, getUrls) {
  addCss();
  if (!Array.isArray(model.colors)) model.colors = [];

  const box = document.createElement("div");
  box.className = "cc-box";
  const title = document.createElement("p");
  title.className = "cc-title";
  title.textContent = "Colors (optional)";
  const hint = document.createElement("p");
  hint.className = "cc-hint";
  hint.textContent = "Add a circle for each color, then tap the picture that shows that color. On the website, tapping the circle slides to that picture.";
  const rows = document.createElement("div");
  const add = document.createElement("button");
  add.type = "button";
  add.className = "cc-add";
  add.textContent = "+ Add color";
  box.append(title, hint, rows, add);

  function render() {
    rows.replaceChildren();
    const urls = getUrls();
    model.colors.forEach((c, idx) => {
      if (!Number.isInteger(c.image) || c.image < 0 || c.image >= Math.max(1, urls.length)) c.image = 0;
      if (!c.hex) c.hex = "#000000";

      const row = document.createElement("div");
      row.className = "cc-row";
      const top = document.createElement("div");
      top.className = "cc-top";

      const hex = document.createElement("input");
      hex.type = "color";
      hex.className = "cc-color";
      hex.value = c.hex;
      hex.setAttribute("aria-label", "Pick the color");
      hex.addEventListener("input", () => { c.hex = hex.value; });

      const name = document.createElement("input");
      name.type = "text";
      name.className = "cc-name";
      name.placeholder = "Color name (e.g. Black)";
      name.value = c.name || "";
      name.addEventListener("input", () => { c.name = name.value; });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "cc-x";
      del.textContent = "×";
      del.setAttribute("aria-label", "Remove this color");
      del.addEventListener("click", () => { model.colors.splice(idx, 1); render(); });

      top.append(hex, name, del);
      row.append(top);

      if (urls.length) {
        const label = document.createElement("span");
        label.className = "cc-label";
        label.textContent = "Picture with this color:";
        const pics = document.createElement("div");
        pics.className = "cc-pics";
        urls.forEach((u, i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "cc-th" + (c.image === i ? " on" : "");
          b.title = "Picture " + (i + 1);
          b.setAttribute("aria-label", "Picture " + (i + 1));
          const im = document.createElement("img");
          im.src = u;
          im.alt = "";
          im.draggable = false;
          b.append(im);
          b.addEventListener("click", () => { c.image = i; render(); });
          pics.append(b);
        });
        row.append(label, pics);
      }
      rows.append(row);
    });
  }

  add.addEventListener("click", () => {
    const urls = getUrls();
    const used = new Set(model.colors.map((c) => c.image));
    let image = 0;
    for (let i = 0; i < urls.length; i++) { if (!used.has(i)) { image = i; break; } }
    model.colors.push({ name: "", hex: "#000000", image });
    render();
  });

  render();
  return { el: box, refresh: render };
}

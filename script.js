/* EVANA LUXE — shared header, navigation, search, cart and checkout for EVERY page. */
(() => {
    "use strict";

    /* Lazy loading: every picture created by the site loads only when it is near the screen */
    const nativeCreate = document.createElement.bind(document);
    document.createElement = (tag, options) => {
        const el = nativeCreate(tag, options);
        if (String(tag).toLowerCase() === "img") { el.loading = "lazy"; el.decoding = "async"; }
        return el;
    };

    /* Broken pictures: if a picture file is missing (for example the .jpg was replaced by a .webp, or the other way round),
       the same name with another ending is tried automatically. */
    document.addEventListener("error", (event) => {
        const img = event.target;
        if (!(img instanceof HTMLImageElement) || img.closest(".cat-card") || img.hasAttribute("onerror")) return;
        const src = img.getAttribute("src") || "";
        if (!src || src.startsWith("data:") || src.startsWith("blob:")) return;
        const match = /^(.*?)((?:\.(?:webp|jpe?g|png))+)(\?.*)?$/i.exec(src);
        if (!match) return;
        const endings = [".webp", ".jpg.webp", ".jpg", ".jpg.jpg", ".jpeg", ".jpg.jpeg", ".png", ".jpg.png"];
        const tried = (img.dataset.altTried || match[2].toLowerCase()).split("|");
        const next = endings.find((e) => !tried.includes(e));
        if (!next) return;
        img.dataset.altTried = tried.concat(next).join("|");
        img.src = match[1] + next + (match[3] || "");
    }, true);

    const CART_KEY = "evanaLuxeCart";
    const CUSTOMER_KEY = "evanaLuxeCustomer";
    const ORDERS_KEY = "evanaLuxeOrders";
    const WHATSAPP_NUMBER = "96171102868";
    const DELIVERY_FEE = 5;   // fixed delivery fee in $
    /* Opens the Whish Money app after the customer taps OK (phones only):
       iPhone  -> the Whish page in the App Store (it shows "Open" when Whish is installed)
       Android -> opens the Whish app directly, or the Google Play page if it is not installed */
    const WHISH_APP_STORE = "https://apps.apple.com/lb/app/whish-money/id1284243483";
    const WHISH_PLAY_STORE = "https://play.google.com/store/apps/details?id=money.whish.android";
    function whishUrl() {
        const ua = navigator.userAgent || "";
        const iOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        if (iOS) return WHISH_APP_STORE;
        if (/Android/i.test(ua)) {
            return "intent://#Intent;package=money.whish.android;S.browser_fallback_url=" +
                encodeURIComponent(WHISH_PLAY_STORE) + ";end";
        }
        return "";   // computer: the customer opens Whish on their phone
    }
    const JSPDF_URL = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    /* Address of your Cloudflare Worker that forwards each order receipt (PDF) to your Telegram.
       Paste the address Cloudflare gives you after deploying (looks like https://evana-orders.YOURNAME.workers.dev).
       Leave it empty ("") to switch the Telegram sending off. The bot token is NOT here - it stays secret inside the Worker. */
    const TELEGRAM_WORKER_URL = "https://wild-dream-52b3.shaymaaak3.workers.dev";

    /* Pages the search looks through when the word is not on the current page.
       Add any new page file name here. */
    const SEARCH_PAGES = [
        "index.html", "about.html", "showroom.html", "products.html"
    ];

    const money = (value) => new Intl.NumberFormat("en-US", {
        style: "currency", currency: "USD"
    }).format(value);

    const $ = (id) => document.getElementById(id);
    const currentPage = () => location.pathname.split("/").pop() || "index.html";

    /* ---------- cart storage ---------- */
    let cart = new Map();
    try {
        cart = new Map(JSON.parse(localStorage.getItem(CART_KEY) || "[]"));
    } catch (error) {
        cart = new Map();
    }

    function saveCart() {
        try {
            localStorage.setItem(CART_KEY, JSON.stringify([...cart.entries()]));
        } catch (error) {
            console.warn("Could not save the cart:", error);
        }
    }

    function cartTotals() {
        const subtotal = [...cart.values()].reduce(
            (sum, item) => sum + item.price * item.quantity, 0
        );
        const delivery = cart.size > 0 ? DELIVERY_FEE : 0;
        return { subtotal, delivery, total: subtotal + delivery };
    }

    /* ---------- header + search + cart drawer + checkout form ---------- */
    /* Shown under "Showroom" when the mouse is over it (all categories, one under the other) */
    const SHOWROOM_MENU = [
        { label: "Accessories",               href: "products.html?cat=accessories" },
        { label: "18K Gold Dipped Accessories", href: "products.html?cat=brazilian" },
        { label: "Perfumes",                  href: "products.html?cat=perfumes" },
        { label: "Bags",                      href: "products.html?cat=bags" },
        { label: "Men's Collection",          href: "products.html?cat=mens" },
        { label: "Men's Clothes",             href: "products.html?cat=men-clothes" },
        { label: "Men's Shoes",               href: "products.html?cat=men-shoes" },
        { label: "Women's Clothes",           href: "products.html?cat=women-clothes" },
        { label: "Women's Shoes",             href: "products.html?cat=women-shoes" },
        { label: "Makeup and Creams", href: "products.html?cat=makeup" },
        { label: "Home Needs", href: "products.html?cat=home" },
        { label: "Ramadan Collection", href: "products.html?cat=ramadan" }
    ];
    const NAV_LINKS = [
        { label: "About",    href: "about.html" },
        { label: "Home",     href: "index.html" },
        { label: "Showroom", href: "showroom.html", children: SHOWROOM_MENU }
    ];

    function buildLayout() {
        const page = currentPage();

        if (!document.querySelector(".site-header")) {
            const header = document.createElement("header");
            header.className = "site-header";
            header.innerHTML = `
                
                <nav class="main-navigation" id="mainNavigation" aria-label="Main navigation">
                    ${NAV_LINKS.map((link) => {
                        const current = link.href === page ? ' aria-current="page"' : "";
                        const anchor = `<a href="${link.href}"${current}>${link.label}</a>`;
                        if (!link.children) return anchor;
                        return `<div class="nav-dropdown">${anchor}<div class="nav-submenu">` +
                            link.children.map((c) => `<a href="${c.href}">${c.label}</a>`).join("") +
                            `</div></div>`;
                    }).join("")}
                </nav>
                <div class="header-actions">
                    <button type="button" class="header-icon-button" id="searchToggle" aria-label="Search the website" aria-expanded="false" aria-controls="searchPanel">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>
                    </button>
                    <button type="button" class="header-icon-button header-wish-button" id="headerWishButton" aria-label="Open wishlist">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path></svg>
                        <span class="header-cart-count header-wish-count" id="headerWishCount" hidden>0</span>
                    </button>
                    <button type="button" class="header-icon-button header-cart-button" id="headerCartButton" aria-label="Open shopping cart">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 9H6"></path><circle cx="10" cy="20" r="1"></circle><circle cx="18" cy="20" r="1"></circle></svg>
                        <span class="header-cart-count" id="headerCartCount">0</span>
                    </button>
                    <button type="button" class="header-icon-button menu-toggle" id="menuToggle" aria-label="Open navigation menu" aria-expanded="false" aria-controls="mainNavigation">
                        <span></span><span></span><span></span>
                    </button>
                </div>
                <div class="search-panel" id="searchPanel" hidden>
                    <form id="searchForm" role="search">
                        <input type="search" id="searchInput" placeholder="Search any word on the website…" aria-label="Search the website" autocomplete="off">
                        <button type="submit" class="search-go">SEARCH</button>
                        <button type="button" class="search-step" id="searchPrev" aria-label="Previous result">↑</button>
                        <button type="button" class="search-step" id="searchNext" aria-label="Next result">↓</button>
                        <button type="button" class="search-step" id="searchClose" aria-label="Close search">×</button>
                    </form>
                    <p id="searchStatus" role="status"></p>
                </div>`;

            const announcement = document.querySelector(".announcement");
            if (announcement) announcement.after(header);
            else document.body.prepend(header);
        }

        document.body.insertAdjacentHTML("beforeend", `
    <div class="cart-backdrop" id="cartBackdrop" hidden></div>

    <aside class="cart-drawer" id="cartDrawer"
        aria-label="Shopping cart"
        aria-hidden="true" inert>

        <div class="cart-drawer-heading">
            <div>
                <p class="eyebrow">EVANA LUXE</p>
                <h2>Your Shopping Bag</h2>
            </div>
            <button type="button" class="close-cart"
                id="closeCartButton" aria-label="Close cart">×</button>
        </div>

        <div id="cartItems" class="cart-items">
            <p class="empty-cart">Your bag is empty.</p>
        </div>

        <div class="cart-summary">

            <p>
                <span>Subtotal</span>
                <strong id="cartSubtotal">$0.00</strong>
            </p>

            <p>
                <span>Delivery</span>
                <strong id="cartDelivery">$0.00</strong>
            </p>

            <p class="cart-total">
                <span>TOTAL</span>
                <strong id="cartTotal">$0.00</strong>
            </p>

            <button type="button" id="clearCartButton"
                class="clear-cart-button">
                CLEAR BAG ×
            </button>

            <button type="button" id="checkoutButton" hidden
                class="checkout-button">
                CHECKOUT &amp; SEND RECEIPT
            </button>

            <div class="payment-details">
                <strong>Payment method: Whish</strong>
                <p>Send your Whish payment to
                    <a href="https://wa.me/${WHATSAPP_NUMBER}"
                       target="_blank"
                       rel="noopener noreferrer">
                       +961 71 102 868
                    </a>.
                </p>
                <p>After you place your order, your receipt is saved with your order.</p>
                <p>Kindly wait 10-15 days to receive your order.</p>
            </div>

        </div>
    </aside>

    <div class="cart-backdrop" id="wishBackdrop" hidden></div>

    <aside class="cart-drawer wish-drawer" id="wishDrawer"
        aria-label="Wishlist"
        aria-hidden="true" inert>
        <div class="cart-drawer-heading">
            <div>
                <p class="eyebrow">EVANA LUXE</p>
                <h2>Your Wishlist</h2>
            </div>
            <button type="button" class="close-cart" id="closeWishButton" aria-label="Close wishlist">×</button>
        </div>
        <div id="wishItems" class="cart-items">
            <p class="empty-cart">Your wishlist is empty.</p>
        </div>
        <div class="cart-summary">
            <button type="button" id="clearWishButton" class="clear-cart-button" hidden>CLEAR WISHLIST ×</button>
        </div>
    </aside>

    <div class="item-page" id="itemPage" hidden>
        <div class="item-page-bar">
            <button type="button" class="item-back" id="itemBack">← BACK TO <span id="itemBackLabel">SHOP</span></button>
            <button type="button" class="item-close" id="itemClose" aria-label="Close">×</button>
        </div>
        <div class="item-page-body" id="itemPageBody"></div>
    </div>

    <div class="checkout-modal" id="checkoutModal" hidden>
        <div class="checkout-box" role="dialog" aria-modal="true" aria-labelledby="checkoutTitle">
            <button type="button" class="close-cart checkout-close" id="checkoutClose" aria-label="Close">×</button>
            <p class="eyebrow">EVANA LUXE</p>
            <h2 id="checkoutTitle">Delivery Details</h2>
            <p class="checkout-intro">Please enter your details so we can prepare your order.</p>

            <form id="checkoutForm" novalidate>

                <label for="customerName">Full name *</label>
                <input type="text" id="customerName" name="name" autocomplete="name" required>

                <label for="customerAddress">Detailed address (city, street, building, floor)</label>
                <input type="text" id="customerAddress" name="address" autocomplete="street-address" required>

                <label for="customerPhone">Phone number *</label>
                <input type="tel" id="customerPhone" name="phone" autocomplete="tel" inputmode="tel" required>

                <label for="customerEmail">Email (optional)</label>
                <input type="email" id="customerEmail" name="email" autocomplete="email" inputmode="email">

                <p class="checkout-error" id="checkoutError" role="alert"></p>

                <button type="submit" class="checkout-button" id="checkoutSubmit">PLACE ORDER</button>
                <p class="checkout-note">Name, address and phone are required. Your receipt with the items and total is saved with your order, then you will see how to pay on Whish.</p>
            </form>
        </div>
    </div>

    <div class="checkout-modal" id="whishModal" hidden>
        <div class="checkout-box whish-box" role="dialog" aria-modal="true" aria-labelledby="whishTitle">
            <img class="whish-logo" src="images/whish-logo.jpg" alt="Whish Money" onerror="this.style.display='none'">
            <p class="eyebrow">PAYMENT METHOD: WHISH</p>
            <h2 id="whishTitle">PLEASE GO TO WHISH</h2>
            <p class="whish-big">AND SEND THE TOTAL AMOUNT</p>
            <p class="whish-amount" id="whishAmount">$0.00</p>
            <p class="whish-big">TO THIS NUMBER</p>
            <p class="whish-number">+961 71 102 868</p>
            <p class="checkout-intro" id="whishStatus"></p>
            <button type="button" class="checkout-button" id="whishOk">OK</button>
            <button type="button" class="link-button" id="whishReceipt">Download my receipt (PDF)</button>
        </div>
    </div>
`);
    }

    /* ---------- menu + drawer open/close ---------- */
    function setMenu(open) {
        const navigation = $("mainNavigation");
        const menuToggle = $("menuToggle");
        if (!navigation || !menuToggle) return;
        navigation.classList.toggle("is-open", open);
        menuToggle.setAttribute("aria-expanded", String(open));
        menuToggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    }

    function setCartOpen(open) {
        const drawer = $("cartDrawer");
        const backdrop = $("cartBackdrop");
        if (!drawer || !backdrop) return;
        drawer.classList.toggle("is-open", open);
        drawer.setAttribute("aria-hidden", String(!open));
        drawer.inert = !open;
        backdrop.hidden = !open;
        document.body.classList.toggle("cart-open", open || wishIsOpen());
        if (open) {
            setWishOpen(false);
            setMenu(false);
            setSearchOpen(false);
            $("closeCartButton")?.focus();
        }
    }

    /* ---------- render the cart ---------- */
    function renderCart() {
        const box = $("cartItems");
        const count = [...cart.values()].reduce((n, item) => n + item.quantity, 0);
        const badge = $("headerCartCount");
        if (badge) badge.textContent = String(count);

        if (box) {
            box.replaceChildren();
            if (cart.size === 0) {
                const empty = document.createElement("p");
                empty.className = "empty-cart";
                empty.textContent = "Your bag is empty.";
                box.append(empty);
            }
            cart.forEach((item, key) => {
                const row = document.createElement("div");
                row.className = "cart-item";

                const thumb = document.createElement("div");
                thumb.className = "cart-item-thumb";
                if (item.image) {
                    const img = document.createElement("img");
                    img.src = item.image;
                    img.alt = item.name;
                    img.loading = "lazy";
                    img.decoding = "async";
                    img.addEventListener("error", () => img.remove());
                    thumb.append(img);
                }

                const info = document.createElement("div");
                const title = document.createElement("h3");
                title.textContent = item.name;
                const line = document.createElement("p");
                line.textContent = `${money(item.price)} x ${item.quantity} = ${money(item.price * item.quantity)}`;
                const extra = document.createElement("p");
                extra.className = "cart-item-extra";
                extra.textContent = [item.color ? `Color: ${item.color}` : "", item.size ? `Size: ${item.size}` : "", item.description || ""].filter(Boolean).join(" · ");
                const actions = document.createElement("div");
                actions.className = "cart-item-actions";
                const minus = document.createElement("button");
                minus.type = "button";
                minus.textContent = "−";
                minus.setAttribute("aria-label", "Decrease quantity");
                const qty = document.createElement("span");
                qty.textContent = String(item.quantity);
                const plus = document.createElement("button");
                plus.type = "button";
                plus.textContent = "+";
                plus.setAttribute("aria-label", "Increase quantity");
                minus.addEventListener("click", () => {
                    item.quantity -= 1;
                    if (item.quantity <= 0) cart.delete(key);
                    renderCart();
                });
                plus.addEventListener("click", () => { item.quantity += 1; renderCart(); });
                actions.append(minus, qty, plus);
                info.append(title, line, ...(extra.textContent ? [extra] : []), actions);

                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "remove-cart-item";
                remove.textContent = "Remove";
                remove.addEventListener("click", () => { cart.delete(key); renderCart(); });

                row.append(thumb, info, remove);
                box.append(row);
            });
        }

        const totals = cartTotals();
        if ($("cartSubtotal")) $("cartSubtotal").textContent = money(totals.subtotal);
        if ($("cartDelivery")) $("cartDelivery").textContent = money(totals.delivery);
        if ($("cartTotal")) $("cartTotal").textContent = money(totals.total);
        if ($("checkoutButton")) $("checkoutButton").hidden = cart.size === 0;
        if ($("clearCartButton")) $("clearCartButton").hidden = cart.size === 0;
        saveCart();
    }

    /* Picture for the cart: normal file paths are used as they are; pictures stored as
       text (from the cloud) are shrunk to a small thumbnail so the cart stays light. */
    function getProductImage(button) {
        const card = button.closest(".product-card, .saved-product-card, article");
        // picture of the chosen color (if the product has colors), otherwise the first picture
        const slides = card ? [...card.querySelectorAll(".swipe-slide img")] : [];
        const ci = button.dataset.colorImage;
        const chosen = (ci !== undefined && ci !== "" && slides[Number(ci)]) || null;
        const img = chosen || (card && card.querySelector("img"));
        const src = (chosen && (chosen.currentSrc || chosen.getAttribute("src"))) ||
            button.dataset.image || (img && (img.currentSrc || img.getAttribute("src"))) || "";
        if (!src) return "";
        if (!src.startsWith("data:")) return src;
        try {
            if (img && img.complete && img.naturalWidth) {
                const scale = Math.min(1, 140 / Math.max(img.naturalWidth, img.naturalHeight));
                const canvas = document.createElement("canvas");
                canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
                const ctx = canvas.getContext("2d");
                ctx.fillStyle = "#fff";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                return canvas.toDataURL("image/jpeg", 0.6);
            }
        } catch (error) { /* ignore: cart works without a picture */ }
        return "";
    }

    /* ---------- add to cart (with the chosen ring/option) ---------- */
    function addToCart(button) {
        const card = button.closest(".product-card, .saved-product-card, article");
        const baseName = button.dataset.name ||
            card?.querySelector("h3")?.textContent.trim();
        const select = card?.querySelector(".option-select");
        const choice = select ? select.value : "";
        const name = choice ? `${baseName} - ${choice}` : baseName;
        const price = Number.parseFloat(button.dataset.price);
        const size = button.dataset.size || "";
        const color = button.dataset.color || "";
        const description = button.dataset.description || "";

        if (button.dataset.needsSize === "1" && !size) {
            window.alert("Please choose a size first.");
            return;
        }

        if (!name || !Number.isFinite(price) || price < 0) {
            window.alert("This product has an invalid price. Please check its product details.");
            return;
        }

        const image = getProductImage(button);
        const key = `${name}|${size}|${color}`.toLowerCase();
        const existing = cart.get(key);

        if (existing) {
            existing.quantity += 1;
            if (!existing.image && image) existing.image = image;
        } else {
            cart.set(key, { name, price, quantity: 1, image, size, color, description });
        }
        renderCart();

        const originalText = button.dataset.originalText || button.textContent;
        button.dataset.originalText = originalText;
        button.textContent = "Added to Bag ✓";
        window.setTimeout(() => { button.textContent = originalText; }, 1200);
    }
    window.addToCart = addToCart;

    /* =====================================================
       CHECKOUT: customer details → PDF → WhatsApp
    ===================================================== */
    let jsPdfPromise = null;
    function loadJsPdf() {
        if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(true);
        if (!jsPdfPromise) {
            jsPdfPromise = new Promise((resolve) => {
                const script = document.createElement("script");
                script.src = JSPDF_URL;
                script.onload = () => resolve(Boolean(window.jspdf && window.jspdf.jsPDF));
                script.onerror = () => { jsPdfPromise = null; resolve(false); };
                document.head.append(script);
            });
        }
        return jsPdfPromise;
    }

    function readCustomer() {
        try {
            return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "{}");
        } catch (error) {
            return {};
        }
    }

    function showCheckoutStep() {
        const saved = readCustomer();
        $("checkoutError").textContent = "";
        $("customerName").value = saved.name || "";
        $("customerAddress").value = saved.address || "";
        $("customerPhone").value = saved.phone || "";
        $("customerEmail").value = saved.email || "";
        $("customerName").focus();
    }

    function openCheckoutForm() {
        if (cart.size === 0) {
            window.alert("Your shopping bag is empty. Add a product before ordering.");
            return;
        }
        $("checkoutModal").hidden = false;
        loadJsPdf();                       // load the PDF tool now so the receipt is instant
        showCheckoutStep();
    }

    function closeCheckoutForm() {
        const modal = $("checkoutModal");
        if (modal) modal.hidden = true;
    }

    /* small picture for the receipt (works for file pictures and cloud pictures) */
    function toThumb(src, size = 160) {
        return new Promise((resolve) => {
            if (!src) { resolve(""); return; }
            const img = new Image();
            img.onload = () => {
                try {
                    const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
                    const canvas = document.createElement("canvas");
                    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
                    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
                    const ctx = canvas.getContext("2d");
                    ctx.fillStyle = "#fff";
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL("image/jpeg", 0.7));
                } catch (error) { resolve(""); }
            };
            img.onerror = () => resolve("");
            img.src = src;
        });
    }

    function buildOrder(customer, items) {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, "0");
        const number = `EL-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-` +
            `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
        return {
            number,
            createdAt: now.getTime(),
            date: now.toLocaleString("en-GB"),
            customer,
            items,
            ...cartTotals()
        };
    }

    /* the phone only remembers the customer's details and a short order list (no photos) */
    function rememberOrder(order) {
        try {
            localStorage.setItem(CUSTOMER_KEY, JSON.stringify(order.customer));
            const orders = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
            orders.push({ number: order.number, date: order.date, total: order.total });
            localStorage.setItem(ORDERS_KEY, JSON.stringify(orders.slice(-30)));
        } catch (error) {
            console.warn("Could not save the order:", error);
        }
    }

    /* saved on YOUR server (Firebase Firestore, see orders.js) */
    async function saveOrderToServer(order) {
        try {
            const mod = await import("./orders.js");
            await mod.saveOrder(order);
            return true;
        } catch (error) {
            console.warn("Order could not be saved on the server:", error);
            return false;
        }
    }

    /* sends the receipt PDF to your Telegram through the Worker. It never stops the order if it fails. */
    async function notifyTelegram(order) {
        if (!TELEGRAM_WORKER_URL) return false;
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 8000);   // never keep the customer waiting
        try {
            const body = {
                number: order.number,
                date: order.date,
                customer: order.customer,
                items: order.items.map((it) => ({
                    name: it.name, quantity: it.quantity, price: it.price, color: it.color || "", size: it.size || ""
                })),
                subtotal: order.subtotal,
                delivery: order.delivery,
                total: order.total,
                pdfData: order.pdfData || ""
            };
            const response = await fetch(TELEGRAM_WORKER_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                signal: controller.signal
            });
            return response.ok;
        } catch (error) {
            console.warn("Receipt could not be sent to Telegram:", error);
            return false;
        } finally {
            window.clearTimeout(timer);
        }
    }

    function buildMessage(order) {
        const lines = [
            "EVANA LUXE — NEW ORDER",
            `Order no: ${order.number}`,
            `Date: ${order.date}`,
            "",
            "CUSTOMER",
            `Name: ${order.customer.name}`,
            `Address: ${order.customer.address}`,
            `Phone: ${order.customer.phone}`,
            ...(order.customer.email ? [`Email: ${order.customer.email}`] : []),
            "",
            "ORDER DETAILS"
        ];
        order.items.forEach((item, index) => {
            lines.push(
                `${index + 1}. ${item.name}`,
                ...(item.color ? [`   Color: ${item.color}`] : []),
                ...(item.size ? [`   Size: ${item.size}`] : []),
                ...(item.description ? [`   ${item.description}`] : []),
                `   ${item.quantity} x ${money(item.price)} = ${money(item.price * item.quantity)}`
            );
        });
        lines.push(
            "",
            `SUBTOTAL: ${money(order.subtotal)}`,
            `DELIVERY: ${money(order.delivery)}`,
            `TOTAL: ${money(order.total)}`,
            "",
            "PAYMENT METHOD: Whish application",
            "Whish payment number: +961 71 102 868"
        );
        return lines.join("\n");
    }

    function createPdf(order) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: "mm", format: "a4" });
        const W = 210, M = 15, BOTTOM = 270;
        let y = 20;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(22);
        doc.text("EVANA LUXE", M, y);
        doc.setFontSize(12);
        doc.text("ORDER RECEIPT", W - M, y, { align: "right" });
        y += 7;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(`Order no: ${order.number}`, W - M, y, { align: "right" });
        y += 5;
        doc.text(`Date: ${order.date}`, W - M, y, { align: "right" });
        y += 5;
        doc.setDrawColor(185, 141, 99);
        doc.line(M, y, W - M, y);
        y += 8;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text("CUSTOMER DETAILS", M, y);
        y += 6;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        [["Name", order.customer.name],
         ["Address", order.customer.address],
         ["Phone", order.customer.phone],
         ...(order.customer.email ? [["Email", order.customer.email]] : [])].forEach(([label, value]) => {
            const wrapped = doc.splitTextToSize(String(value), W - M * 2 - 25);
            doc.setFont("helvetica", "bold");
            doc.text(`${label}:`, M, y);
            doc.setFont("helvetica", "normal");
            doc.text(wrapped, M + 25, y);
            y += wrapped.length * 5 + 1;
        });
        y += 5;

        const drawTableHeader = () => {
            doc.setFillColor(240, 228, 212);
            doc.rect(M, y - 5, W - M * 2, 8, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);
            doc.text("#", M + 2, y);
            doc.text("ITEM", M + 28, y);
            doc.text("QTY", 135, y, { align: "right" });
            doc.text("PRICE", 163, y, { align: "right" });
            doc.text("TOTAL", W - M - 2, y, { align: "right" });
            y += 8;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
        };

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text("ORDER DETAILS", M, y);
        y += 8;
        drawTableHeader();

        order.items.forEach((item, index) => {
            const nameLines = doc.splitTextToSize(item.name, 80);
            const detail = [item.color ? `Color: ${item.color}` : "", item.size ? `Size: ${item.size}` : "", item.description || ""].filter(Boolean).join(" - ");
            const detailLines = detail ? doc.splitTextToSize(detail, 80).slice(0, 4) : [];
            const rowHeight = Math.max((nameLines.length + detailLines.length) * 5 + 4, 21);
            if (y + rowHeight > BOTTOM) {
                doc.addPage();
                y = 20;
                drawTableHeader();
            }
            doc.text(String(index + 1), M + 2, y + 5);
            if (item.thumb) {
                try { doc.addImage(item.thumb, "JPEG", M + 8, y - 3, 17, 17); } catch (error) { /* skip picture */ }
            }
            doc.text(nameLines, M + 28, y + 5);
            if (detailLines.length) {
                doc.setFontSize(8.5);
                doc.text(detailLines, M + 28, y + 5 + nameLines.length * 5);
                doc.setFontSize(10);
            }
            doc.text(String(item.quantity), 135, y + 5, { align: "right" });
            doc.text(money(item.price), 163, y + 5, { align: "right" });
            doc.text(money(item.price * item.quantity), W - M - 2, y + 5, { align: "right" });
            y += rowHeight;
            doc.setDrawColor(225, 212, 195);
            doc.line(M, y - 3, W - M, y - 3);
        });

        if (y + 40 > BOTTOM) { doc.addPage(); y = 20; }
        y += 4;
        const totalRow = (label, value, bold) => {
            doc.setFont("helvetica", bold ? "bold" : "normal");
            doc.setFontSize(bold ? 12 : 10);
            doc.text(label, 140, y, { align: "right" });
            doc.text(value, W - M - 2, y, { align: "right" });
            y += bold ? 8 : 6;
        };
        totalRow("Subtotal:", money(order.subtotal));
        totalRow("Delivery:", money(order.delivery));
        totalRow("TOTAL:", money(order.total), true);

        y += 6;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text("PAYMENT METHOD: Whish application", M, y);
        y += 5;
        doc.setFont("helvetica", "normal");
        doc.text("Whish payment number: +961 71 102 868", M, y);
        y += 10;
        doc.setFontSize(9);
        doc.text("Thank you for shopping with EVANA LUXE.", M, y);

        return {
            doc,
            blob: doc.output("blob"),
            filename: `EvanaLuxe-${order.number}.pdf`
        };
    }

    function downloadFile(file) {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    }

    /* backup only: used when the server could not be reached, so the order is never lost */
    async function sendOrderByWhatsApp(order) {
        const message = buildMessage(order);
        if (pendingPdf) downloadFile(new File([pendingPdf.blob], pendingPdf.filename, { type: "application/pdf" }));
        window.open(
            `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
            "_blank", "noopener,noreferrer"
        );
    }

    let pendingOrder = null;
    let pendingPdf = null;

    function downloadPendingReceipt() {
        if (!pendingPdf) { window.alert("The receipt is not available."); return; }
        downloadFile(new File([pendingPdf.blob], pendingPdf.filename, { type: "application/pdf" }));
    }

    async function submitCheckout(event) {
        event.preventDefault();
        const error = $("checkoutError");
        const name = $("customerName").value.trim();
        const address = $("customerAddress").value.trim();
        const phone = $("customerPhone").value.trim();
        const email = $("customerEmail").value.trim();

        if (name.split(/\s+/).filter(Boolean).length < 2) { error.textContent = "Please enter your full name (first and last name)."; return; }
        if (address.length < 8) { error.textContent = "Please enter your detailed address."; return; }
        if (phone.replace(/\D/g, "").length < 7) { error.textContent = "Please enter a valid phone number."; return; }
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { error.textContent = "The email is not valid. Fix it or leave it empty."; return; }
        if (cart.size === 0) { error.textContent = "Your bag is empty."; return; }

        error.textContent = "";
        const submit = $("checkoutSubmit");
        submit.disabled = true;
        submit.textContent = "PREPARING YOUR RECEIPT…";

        try {
            const items = await Promise.all([...cart.values()].map(async (item) => ({
                name: item.name, price: item.price, quantity: item.quantity, size: item.size || "", color: item.color || "", description: item.description || "", thumb: await toThumb(item.image)
            })));
            const customer = { name, address, phone };
            if (email) customer.email = email;
            const order = buildOrder(customer, items);

            await loadJsPdf();
            pendingPdf = null;
            if (window.jspdf && window.jspdf.jsPDF) {
                try { pendingPdf = createPdf(order); } catch (err) { console.error("PDF could not be created:", err); }
            }
            order.pdfData = pendingPdf ? pendingPdf.doc.output("datauristring").split(",")[1] : "";

            submit.textContent = "SAVING YOUR ORDER…";
            order.saved = await saveOrderToServer(order);
            if (TELEGRAM_WORKER_URL) {
                submit.textContent = "SENDING YOUR RECEIPT…";
                await notifyTelegram(order);   // finished before the Whish app opens, so the phone cannot cancel it
            }
            rememberOrder(order);
            pendingOrder = order;

            closeCheckoutForm();
            $("whishAmount").textContent = money(order.total);
            $("whishStatus").textContent = order.saved
                ? `Order ${order.number} received ✓` + (whishUrl() ? " — opening Whish… if it does not open, tap GO TO WHISH." : "")
                : `We could not save your order online. Tap ${whishUrl() ? "GO TO WHISH" : "OK"} and send it to us on WhatsApp.`;
            $("whishOk").textContent = whishUrl() ? "GO TO WHISH" : "OK";
            $("whishModal").hidden = false;
            $("whishOk").focus();

            if (order.saved && whishUrl()) {
                // The order is safely saved: empty the bag and open the Whish app by itself.
                // (Phones only allow this shortly after the tap, so the GO TO WHISH button stays as a backup.)
                pendingOrder = null;
                cart.clear();
                renderCart();
                setCartOpen(false);
                openWhishApp();
            }
        } catch (err) {
            console.error(err);
            error.textContent = "Something went wrong. Please try again.";
        } finally {
            submit.disabled = false;
            submit.textContent = "PLACE ORDER";
        }
    }

    // opens the Whish app on phones; the customer then sends the total amount manually
    function openWhishApp() {
        const link = whishUrl();
        if (link) window.location.href = link;
    }

    async function confirmWhish() {
        const order = pendingOrder;
        if (order) {
            pendingOrder = null;
            if (!order.saved) await sendOrderByWhatsApp(order);   // backup: the server could not save it
            cart.clear();
            renderCart();
            setCartOpen(false);
        }
        $("whishModal").hidden = true;
        openWhishApp();
    }

    /* =====================================================
       SEARCH: finds a word on this page, or jumps to the page that has it
    ===================================================== */
    const SKIP_SELECTOR =
        "script,style,noscript,select,option,textarea,input,button,mark,[hidden]," +
        ".site-header,.cart-drawer,.cart-backdrop,.checkout-modal";
    let marks = [];
    let currentMark = -1;

    function clearHighlights() {
        document.querySelectorAll("mark.search-hit").forEach((mark) => {
            const parent = mark.parentNode;
            parent.replaceChild(document.createTextNode(mark.textContent), mark);
            parent.normalize();
        });
        marks = [];
        currentMark = -1;
    }

    function highlight(term) {
        clearHighlights();
        const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                const parent = node.parentElement;
                if (!parent || parent.closest(SKIP_SELECTOR)) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);

        nodes.forEach((node) => {
            const text = node.nodeValue;
            pattern.lastIndex = 0;
            if (!pattern.test(text)) return;
            pattern.lastIndex = 0;

            const fragment = document.createDocumentFragment();
            let last = 0;
            let match;
            while ((match = pattern.exec(text))) {
                if (match.index > last) fragment.append(text.slice(last, match.index));
                const mark = document.createElement("mark");
                mark.className = "search-hit";
                mark.textContent = match[0];
                fragment.append(mark);
                marks.push(mark);
                last = match.index + match[0].length;
                if (match[0].length === 0) pattern.lastIndex++;
            }
            if (last < text.length) fragment.append(text.slice(last));
            node.parentNode.replaceChild(fragment, node);
        });
        return marks.length;
    }

    function showMark(index) {
        if (!marks.length) return;
        currentMark = (index + marks.length) % marks.length;
        marks.forEach((mark) => mark.classList.remove("current"));
        const mark = marks[currentMark];
        mark.classList.add("current");
        mark.scrollIntoView({ behavior: "smooth", block: "center" });
        $("searchStatus").textContent = `Result ${currentMark + 1} of ${marks.length} on this page`;
    }

    async function findOnOtherPages(term) {
        const lower = term.toLowerCase();
        const here = currentPage();
        for (const page of SEARCH_PAGES) {
            if (page === here) continue;
            try {
                const response = await fetch(page, { cache: "no-store" });
                if (!response.ok) continue;
                const doc = new DOMParser().parseFromString(await response.text(), "text/html");
                doc.querySelectorAll("script,style,noscript,select,option").forEach((n) => n.remove());
                if ((doc.body.textContent || "").toLowerCase().includes(lower)) return page;
            } catch (error) {
                /* page missing or the site was opened as a plain file: skip it */
            }
        }
        return null;
    }

    function setSearchOpen(open) {
        const panel = $("searchPanel");
        const toggle = $("searchToggle");
        if (!panel || !toggle) return;
        panel.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        if (open) {
            setMenu(false);
            $("searchInput").focus();
            $("searchInput").select();
        } else {
            clearHighlights();
            $("searchStatus").textContent = "";
        }
    }

    function searchHere(term) {
        const count = highlight(term);
        if (count > 0) showMark(0);
        return count;
    }

    async function runSearch(term) {
        const status = $("searchStatus");
        term = term.trim();
        if (!term) {
            status.textContent = "Type a word to search.";
            return;
        }
        status.textContent = "Searching…";

        if (searchHere(term) > 0) return;

        const page = await findOnOtherPages(term);
        if (page) {
            status.textContent = `Found on ${page}. Opening…`;
            window.location.href = `${page}?find=${encodeURIComponent(term)}`;
        } else {
            status.textContent = `No results for “${term}”.`;
        }
    }

    function applySearchFromUrl() {
        const term = new URLSearchParams(location.search).get("find");
        if (!term) return;
        setSearchOpen(true);
        $("searchInput").value = term;
        // products added from the admin page appear a moment after the page loads
        const attempt = (tries) => {
            if (searchHere(term) > 0) return;
            if (tries > 0) window.setTimeout(() => attempt(tries - 1), 600);
            else $("searchStatus").textContent = `No results for “${term}” on this page.`;
        };
        attempt(3);
    }
    /* =====================================================
       SWIPE GALLERY: a product with several pictures can be swiped
       (phones) or stepped with the arrows (computers)
    ===================================================== */
    let cloudPromise = null;
    function getCloud() {
        if (!cloudPromise) {
            cloudPromise = import("./cloud.js")
                .then((m) => (m.configured ? m : null))
                .catch((error) => { console.warn("Cloud not available:", error); return null; });
        }
        return cloudPromise;
    }

    /* FULL PICTURES: the lists show small copies (fast). When a customer opens an item, its full-quality
       pictures are fetched (one small request) and swapped in. */
    function upgradePhotos(card) {
        const id = card.dataset.docId, col = card.dataset.col;
        if (!id || !col || card.dataset.fullDone) return;
        card.dataset.fullDone = "1";
        getCloud().then((cloud) => {
            if (!cloud || !cloud.getFullPhotos) return null;
            return cloud.getFullPhotos(col, id).then((map) => ({ cloud, map }));
        }).then((res) => {
            if (!res || !res.map) return;
            card.querySelectorAll("img").forEach((img) => {
                const src = img.getAttribute("src") || "";
                if (src.indexOf("data:") !== 0) return;
                const full = res.map[res.cloud.photoKey(src)];
                if (!full) return;
                const loader = new Image();
                loader.onload = () => { img.src = full; };   // swapped only when it is ready, so the picture never flashes empty
                loader.src = full;
            });
        }).catch(() => { /* the small pictures stay: nothing breaks */ });
    }

    let galleryMapPromise = null;
    function loadGalleryMap() {
        if (!galleryMapPromise) {
            galleryMapPromise = getCloud().then(async (cloud) => {
                const map = new Map();
                if (!cloud) return map;
                try {
                    const list = await cloud.listProducts();
                    list.forEach((product) => {
                        const pics = Array.isArray(product.images) ? product.images : [];
                        if (pics.length > 1) map.set(product.image || pics[0], pics);
                    });
                } catch (error) { console.warn("Could not load product pictures:", error); }
                return map;
            });
        }
        return galleryMapPromise;
    }

    // Static products: <img src="images/a.jpg" data-images="images/a.jpg,images/b.jpg,images/c.jpg">
    function listFromAttribute(img) {
        const raw = img.dataset.images;
        if (!raw) return [];
        let list = [];
        try { list = raw.trim().startsWith("[") ? JSON.parse(raw) : raw.split(","); } catch (error) { list = []; }
        list = list.map((u) => String(u).trim()).filter(Boolean);
        const main = img.getAttribute("src");
        if (main && !list.includes(main)) list.unshift(main);
        return list;
    }

    function buildGallery(img, urls) {
        const frame = img.parentElement;
        if (!frame) return;
        frame.querySelectorAll(".zoom-icon").forEach((n) => n.remove());
        frame.classList.remove("zoomable", "is-zoomed");

        const gallery = document.createElement("div");
        gallery.className = "swipe-gallery";
        const track = document.createElement("div");
        track.className = "swipe-track";

        urls.forEach((url, i) => {
            const slide = document.createElement("div");
            slide.className = "swipe-slide";
            const pic = document.createElement("img");
            pic.src = url;
            pic.alt = `${img.alt || "Product"} (${i + 1} of ${urls.length})`;
            pic.draggable = false;
            if (i > 0) pic.loading = "lazy";
            slide.append(pic);
            track.append(slide);
        });

        const dots = document.createElement("div");
        dots.className = "swipe-dots";
        const dotEls = urls.map((_, i) => {
            const d = document.createElement("span");
            if (i === 0) d.className = "active";
            dots.append(d);
            return d;
        });
        track.addEventListener("scroll", () => {
            const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
            dotEls.forEach((d, n) => d.classList.toggle("active", n === i));
        }, { passive: true });

        const arrow = (text, label, cls, dir) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "swipe-arrow " + cls;
            b.textContent = text;
            b.setAttribute("aria-label", label);
            b.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                track.scrollBy({ left: dir * track.clientWidth, behavior: "smooth" });
            });
            return b;
        };

        gallery.append(track, arrow("‹", "Previous picture", "swipe-prev", -1),
            arrow("›", "Next picture", "swipe-next", 1), dots);
        img.replaceWith(gallery);
    }

    function lookupGallery(img) {
        const src = img.getAttribute("src") || "";
        if (!src.startsWith("data:")) return;       // only pictures stored in the cloud
        loadGalleryMap().then((map) => {
            const urls = map.get(src);
            if (urls && img.isConnected) buildGallery(img, urls);
        });
    }

    // true = the picture became a swipe gallery
    function setupGallery(img) {
        const urls = Array.isArray(img.evanaImages) ? img.evanaImages.slice() : listFromAttribute(img);
        if (urls.length > 1) { buildGallery(img, urls); return true; }
        if (!img.evanaImages) lookupGallery(img);
        return false;
    }

    /* =====================================================
       HEARTS + WISHLIST, and the ITEM PAGE
       - every product has a heart (top right corner); the heart saves it in the wishlist
       - the wishlist is kept on the phone until the customer removes the items or clears it
       - tapping a product opens it as its own page, with a back button to the category
    ===================================================== */
    const WISH_KEY = "evanaLuxeWishlist";
    let wishlist = [];
    function loadWish() {
        try {
            const list = JSON.parse(localStorage.getItem(WISH_KEY) || "[]");
            wishlist = Array.isArray(list) ? list.filter((w) => w && w.key) : [];
        } catch (error) {
            wishlist = [];
        }
    }
    function saveWish() {
        try { localStorage.setItem(WISH_KEY, JSON.stringify(wishlist)); }
        catch (error) { console.warn("Could not save the wishlist:", error); }
    }
    loadWish();

    const HEART_PATH = "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";
    const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + HEART_PATH + '"></path></svg>';
    const pageHref = () => (location.pathname.split("/").pop() || "index.html") + location.search;

    /* a product has no id on the page, so its identity = name + price + first picture */
    const hashText = (text) => {
        let h = 5381;
        for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
        return (h >>> 0).toString(36);
    };
    const keyCache = new WeakMap();
    function cardInfo(card) {
        const button = card.querySelector(".add-button");
        const h3 = card.querySelector("h3");
        const priceEl = card.querySelector(".price");
        const img = card.querySelector(".swipe-slide img, .product-image img, img");
        return {
            name: ((h3 && h3.textContent) || (button && button.dataset.name) || "").trim(),
            price: ((priceEl && priceEl.textContent) || "").replace(/\s+/g, " ").trim(),
            src: img ? (img.getAttribute("src") || "") : ""
        };
    }
    function cardKey(card) {
        if (keyCache.has(card)) return keyCache.get(card);
        const info = cardInfo(card);
        const key = "w" + hashText(info.name + "|" + info.price + "|" + info.src);
        keyCache.set(card, key);
        return key;
    }

    /* ---------- the heart on every product ---------- */
    function syncHeart(heart) {
        const on = wishlist.some((w) => w.key === cardKey(heart._card));
        heart.classList.toggle("is-on", on);
        heart.setAttribute("aria-pressed", String(on));
        heart.setAttribute("aria-label", on ? "Remove from wishlist" : "Save to wishlist");
    }
    function syncHearts() { document.querySelectorAll(".heart-btn").forEach(syncHeart); }

    function addHeart(frame) {
        if (!frame || frame.querySelector(":scope > .heart-btn")) return;
        const card = frame.closest(".product-card, .saved-product-card") || frame;
        const heart = document.createElement("button");
        heart.type = "button";
        heart.className = "heart-btn";
        heart.innerHTML = HEART_SVG;
        heart._card = card;
        heart.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            toggleWish(card);
        });
        frame.append(heart);
        syncHeart(heart);
    }

    function toggleWish(card) {
        const key = cardKey(card);
        const at = wishlist.findIndex((w) => w.key === key);
        if (at >= 0) {
            wishlist.splice(at, 1);
        } else {
            const info = cardInfo(card);
            const entry = { key, name: info.name, price: info.price, thumb: "", href: pageHref(), t: Date.now() };
            wishlist.push(entry);
            toThumb(info.src, 240).then((thumb) => {          // small picture for the wishlist list
                if (thumb) { entry.thumb = thumb; saveWish(); renderWish(); }
            });
        }
        saveWish();
        renderWish();
        syncHearts();
    }

    /* ---------- wishlist drawer (heart icon beside the cart) ---------- */
    function wishIsOpen() {
        const drawer = $("wishDrawer");
        return !!(drawer && drawer.classList.contains("is-open"));
    }
    function setWishOpen(open) {
        const drawer = $("wishDrawer");
        const backdrop = $("wishBackdrop");
        if (!drawer || !backdrop) return;
        if (open) setCartOpen(false);
        drawer.classList.toggle("is-open", open);
        drawer.setAttribute("aria-hidden", String(!open));
        drawer.inert = !open;
        backdrop.hidden = !open;
        const cart = $("cartDrawer");
        document.body.classList.toggle("cart-open", open || !!(cart && cart.classList.contains("is-open")));
        if (open) {
            setMenu(false);
            setSearchOpen(false);
            $("closeWishButton")?.focus();
        }
    }

    function renderWish() {
        const badge = $("headerWishCount");
        if (badge) { badge.textContent = String(wishlist.length); badge.hidden = wishlist.length === 0; }
        const box = $("wishItems");
        if (!box) return;
        box.replaceChildren();
        if (!wishlist.length) {
            const empty = document.createElement("p");
            empty.className = "empty-cart";
            empty.textContent = "Your wishlist is empty. Tap the heart on any item to save it here.";
            box.append(empty);
        }
        wishlist.forEach((w) => {
            const row = document.createElement("div");
            row.className = "cart-item";

            const thumb = document.createElement("div");
            thumb.className = "cart-item-thumb";
            if (w.thumb) {
                const img = document.createElement("img");
                img.src = w.thumb;
                img.alt = w.name;
                thumb.append(img);
            }

            const info = document.createElement("div");
            const title = document.createElement("h3");
            title.textContent = w.name;
            const price = document.createElement("p");
            price.textContent = w.price;
            const view = document.createElement("button");
            view.type = "button";
            view.className = "wish-view";
            view.textContent = "VIEW ITEM";
            view.addEventListener("click", () => viewWishItem(w));
            info.append(title, price, view);

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "remove-cart-item";
            remove.textContent = "Remove";
            remove.addEventListener("click", () => {
                wishlist = wishlist.filter((x) => x.key !== w.key);
                saveWish();
                renderWish();
                syncHearts();
            });

            row.append(thumb, info, remove);
            box.append(row);
        });
        const clear = $("clearWishButton");
        if (clear) clear.hidden = wishlist.length === 0;
    }

    function viewWishItem(w) {
        setWishOpen(false);
        if (w.href === pageHref()) {
            if (!openByKey(w.key, "push")) window.alert("This item could not be found on this page any more.");
            return;
        }
        window.location.href = w.href + "#item=" + encodeURIComponent(w.key);   // the other page opens it by itself
    }

    /* ---------- the item page ---------- */
    let openState = null;

    function findCard(key) {
        const cards = document.querySelectorAll(".product-card, .saved-product-card");
        for (const card of cards) {
            if (!card.classList.contains("is-detail") && cardKey(card) === key) return card;
        }
        return null;
    }
    /* the product may be on another page number of the list: walk through the page numbers */
    function findCardAcrossPages(key) {
        let card = findCard(key);
        if (card) return card;
        const pagers = [...document.querySelectorAll(".pager")].filter((nav) => !nav.hidden);
        for (const nav of pagers) {
            const buttons = () => [...nav.querySelectorAll(".pager-btn")];
            const first = buttons().find((b) => b.textContent.trim() === "1");
            if (first && !first.classList.contains("is-current")) first.click();
            for (let i = 0; i < 100; i++) {
                card = findCard(key);
                if (card) return card;
                const next = buttons().find((b) => /^Next/.test(b.textContent.trim()));
                if (!next || next.disabled) break;
                next.click();
            }
        }
        return findCard(key);
    }
    function openByKey(key, mode) {
        const card = findCardAcrossPages(key);
        if (!card) return false;
        openItem(card, mode);
        return true;
    }

    function backLabel() {
        const cat = new URLSearchParams(location.search).get("cat");
        const hit = cat && SHOWROOM_MENU.find((m) => m.href.endsWith("cat=" + cat));
        if (hit) return hit.label;
        if (currentPage() === "collection.html") return "Collection";
        const h1 = document.querySelector("main h1");
        if (h1 && h1.textContent.trim()) return h1.textContent.trim();
        return (document.title.split("|")[0] || "").trim() || "Shop";
    }

    /* mode: "push" = the customer tapped it, "hash" = opened from a link (wishlist), "none" = browser forward button */
    function openItem(card, mode) {
        const page = $("itemPage");
        if (openState || !page) return;
        const key = cardKey(card);
        $("itemBackLabel").textContent = backLabel();
        const header = document.querySelector(".site-header");
        page.style.top = (header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom)) : 0) + "px";

        const marker = document.createComment("evana-item");
        card.replaceWith(marker);              // the same card (with its pictures, colors, sizes, button) moves onto the item page
        $("itemPageBody").replaceChildren(card);
        card.classList.add("is-detail");
        page.hidden = false;
        page.scrollTop = 0;
        document.body.classList.add("item-open");
        openState = { card, marker, key, scrollY: window.scrollY };
        setMenu(false);
        upgradePhotos(card);

        if (mode === "hash") history.replaceState(null, "", location.pathname + location.search);
        if (mode !== "none") history.pushState({ evanaItem: key }, "", "#item=" + encodeURIComponent(key));
    }

    function closeItem() {
        if (!openState) return;
        const { card, marker, scrollY } = openState;
        openState = null;
        card.classList.remove("is-detail");
        if (marker.parentNode) marker.replaceWith(card); else card.remove();   // the list was redrawn meanwhile
        $("itemPage").hidden = true;
        $("itemPageBody").replaceChildren();
        document.body.classList.remove("item-open");
        window.scrollTo({ top: scrollY, behavior: "instant" });
    }
    function backFromItem() {
        if (!openState) return;
        if (history.state && history.state.evanaItem) history.back();   // popstate closes the page
        else closeItem();
    }

    function openFromHash() {
        const found = /[#&]item=([^&]+)/.exec(location.hash);
        if (!found) return;
        const key = decodeURIComponent(found[1]);
        let tries = 0;
        (function attempt() {
            if (openState) return;
            if (openByKey(key, "hash")) return;
            if (++tries < 40) { window.setTimeout(attempt, 500); return; }      // products can take a moment to load
            history.replaceState(null, "", location.pathname + location.search);
            window.alert("Sorry, this item was not found. It may have been removed.");
        })();
    }

    /* ---------- a title must show only once (e.g. "Bags" page with a "Bags" sub-heading) ---------- */
    function dedupeTitles() {
        const scope = document.querySelector("main") || document.body;
        scope.querySelectorAll("[data-dup-title]").forEach((h) => { h.hidden = false; h.removeAttribute("data-dup-title"); });
        const seen = new Set();
        scope.querySelectorAll("h1, h2, .subcategory-heading").forEach((h) => {
            if (h.closest(".site-header, .cart-drawer, .checkout-modal, .item-page, footer")) return;
            const text = h.textContent.replace(/\s+/g, " ").trim().toLowerCase();
            if (!text) return;
            if (seen.has(text)) { h.hidden = true; h.setAttribute("data-dup-title", "1"); }
            else seen.add(text);
        });
    }

    function injectItemCss() {
        if ($("evanaItemCss")) return;
        const css = [
            ".heart-btn{position:absolute;top:10px;right:10px;z-index:4;display:flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;background:rgba(255,253,249,.94);border:1px solid var(--caramel,#b98d63);border-radius:50%;color:var(--brown,#8b5a2b);cursor:pointer;transition:transform .15s ease,background .2s ease,color .2s ease,border-color .2s ease}",
            ".heart-btn svg{display:block;width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linejoin:round}",
            ".heart-btn:hover,.heart-btn:focus-visible{transform:scale(1.1);background:#fff;outline:none}",
            ".heart-btn.is-on{color:#c2253a;border-color:#c2253a;background:#fff}",
            ".heart-btn.is-on svg{fill:currentColor}",
            ".saved-product-card{position:relative}",
            ".product-card:not(.is-detail) .product-image,.product-card:not(.is-detail) .product-info h3,.product-card:not(.is-detail) .product-info .price{cursor:pointer}",
            ".header-wish-button .header-cart-count{background:#c2253a;color:#fff}",
            ".header-wish-count[hidden]{display:none}",
            ".wish-view{margin-top:6px;padding:0;background:none;border:0;color:var(--brown,#8b5a2b);font-size:12px;letter-spacing:1px;text-decoration:underline;cursor:pointer}",
            "body.item-open{overflow:hidden}",
            ".item-page{position:fixed;left:0;right:0;top:0;bottom:0;z-index:25;overflow-y:auto;overscroll-behavior:contain;background:var(--cream,#faf5ee)}",
            ".item-page[hidden]{display:none}",
            ".item-page-bar{position:sticky;top:0;z-index:5;padding:10px 5%;background:rgba(255,253,249,.97);border-bottom:1px solid var(--tan,#dcc7b0)}",
            ".item-back{padding:8px 0;background:none;border:0;color:var(--brown,#8b5a2b);font-size:12px;letter-spacing:2px;text-transform:uppercase;cursor:pointer}",
            ".item-back:hover{color:var(--mocha,#6b4428)}",
            ".item-page-bar{display:flex;align-items:center;justify-content:space-between;gap:12px}",
            ".item-close{flex:0 0 auto;width:40px;height:40px;padding:0 0 4px;background:#fff;border:1px solid var(--caramel,#b98d63);border-radius:50%;color:var(--brown,#8b5a2b);font-size:28px;line-height:1;cursor:pointer}",
            ".item-page-body{max-width:1040px;margin:0 auto;padding:22px 5% 70px}",
            ".product-card.is-detail{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:30px;align-items:start;padding:20px;transform:none!important;box-shadow:none!important}",
            ".product-card.is-detail .product-image{height:min(72vh,640px)}",
            ".product-card.is-detail:hover .product-image img{transform:none}",
            ".product-card.is-detail .product-info{padding:6px 4px}",
            ".product-card.is-detail .product-info h3{font-size:28px}",
            ".product-card.is-detail .price{font-size:20px}",
            ".product-card.is-detail .product-description{font-size:15px}",
            ".saved-product-card.is-detail{display:block;max-width:560px;margin:0 auto}",
            ".saved-product-card.is-detail > img,.saved-product-card.is-detail .zoom-frame > img,.saved-product-card.is-detail .swipe-gallery{height:min(65vh,560px)!important}",
            ".saved-product-card.is-detail .swipe-gallery img{height:100%!important}",
            "@media (max-width:760px){.product-card.is-detail{grid-template-columns:minmax(0,1fr);gap:16px;padding:12px}.product-card.is-detail .product-image{height:60vh}.product-card.is-detail .product-info h3{font-size:22px}.item-page-body{padding:14px 4% 60px}}"
        ].join("\n");
        const style = document.createElement("style");
        style.id = "evanaItemCss";
        style.textContent = css;
        document.head.append(style);
    }

    /* ---------- the picture of each product: swipe gallery + heart ---------- */
    function enhanceZoom(img) {
        if (img.dataset.zoomReady) return;
        img.dataset.zoomReady = "1";
        let frame = img.parentElement;
        const isGallery = setupGallery(img);
        if (!isGallery && !frame.classList.contains("product-image")) {
            frame = document.createElement("div");
            frame.className = "zoom-frame";
            img.replaceWith(frame);
            frame.append(img);
        }
        addHeart(frame);
    }

    function initZoom() {
        const selector = ".product-image > img, .saved-product-card > img";
        const scan = (root) => root.querySelectorAll(selector).forEach(enhanceZoom);
        scan(document);

        // Products added from the manager appear after the page loads
        // all new cards of one page change are handled together in ONE frame (faster page switches)
        let queued = [];
        let scheduled = false;
        const flush = () => {
            scheduled = false;
            const nodes = queued;
            queued = [];
            nodes.forEach((node) => {
                if (!node.isConnected) return;
                if (node.matches(selector)) enhanceZoom(node);
                scan(node);
            });
        };
        new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === 1) queued.push(node);
                });
            });
            if (queued.length && !scheduled) {
                scheduled = true;
                window.requestAnimationFrame(flush);
            }
        }).observe(document.body, { childList: true, subtree: true });
    }

    function initWishAndItems() {
        $("headerWishButton")?.addEventListener("click", () => setWishOpen(!wishIsOpen()));
        $("closeWishButton")?.addEventListener("click", () => setWishOpen(false));
        $("wishBackdrop")?.addEventListener("click", () => setWishOpen(false));
        $("clearWishButton")?.addEventListener("click", () => {
            if (!wishlist.length) return;
            if (!window.confirm("Clear your whole wishlist?")) return;
            wishlist = [];
            saveWish();
            renderWish();
            syncHearts();
        });
        window.addEventListener("storage", (event) => {
            if (event.key !== WISH_KEY) return;
            loadWish();
            renderWish();
            syncHearts();
        });

        // tapping a product (picture, name or price) opens its page
        document.addEventListener("click", (event) => {
            if (event.defaultPrevented) return;
            const card = event.target.closest(".product-card, .saved-product-card");
            if (!card || card.classList.contains("is-detail")) return;
            if (!event.target.closest(".product-image, .product-info h3, .product-info .price, .product-info .category, .product-description, .saved-product-card > img, .saved-product-card > h3, .saved-product-card > .sale-price, .zoom-frame, .swipe-gallery")) return;
            if (event.target.closest("button, a, select, input, label, .swipe-arrow, .swipe-dots, .color-picker, .size-picker")) return;
            openItem(card, "push");
        });
        $("itemBack")?.addEventListener("click", backFromItem);
        $("itemClose")?.addEventListener("click", backFromItem);
        window.addEventListener("popstate", () => {
            const state = history.state;
            if (openState && !(state && state.evanaItem === openState.key)) closeItem();
            else if (!openState && state && state.evanaItem) openByKey(state.evanaItem, "none");
        });

        // titles
        dedupeTitles();
        let timer = 0;
        new MutationObserver(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(dedupeTitles, 120);
        }).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    }

    /* =====================================================
       DESCRIPTIONS: under each item only the word "Description" and a small arrow are shown;
       the written text appears when the arrow is clicked. Items with no description show nothing.
    ===================================================== */
    function enhanceDescriptions() {
        document.querySelectorAll(".product-description").forEach((box) => {
            const hasText = box.textContent.trim().length > 0;
            let toggle = box.previousElementSibling;
            if (!toggle || !toggle.classList.contains("desc-toggle")) toggle = null;

            if (!hasText) {                       // nothing written: no word, no arrow
                if (toggle) toggle.remove();
                box.classList.remove("desc-collapsed");
                return;
            }
            if (toggle) return;                   // already prepared
            toggle = document.createElement("button");
            toggle.type = "button";
            toggle.className = "desc-toggle";
            toggle.setAttribute("aria-expanded", "false");
            toggle.innerHTML = '<span>Description</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>';
            toggle.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                const open = box.classList.toggle("desc-collapsed") === false;
                toggle.setAttribute("aria-expanded", String(open));
                toggle.classList.toggle("is-open", open);
            });
            box.classList.add("desc-collapsed");
            box.before(toggle);
        });
    }

    function initDescriptions() {
        const style = document.createElement("style");
        style.textContent =
            ".desc-collapsed{display:none!important}" +
            ".desc-toggle{display:inline-flex;align-items:center;gap:6px;margin:6px 0 8px;padding:2px 0;background:none;border:0;color:var(--brown,#8b5a2b);font-size:12px;letter-spacing:1.5px;text-transform:uppercase;cursor:pointer}" +
            ".desc-toggle svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s ease}" +
            ".desc-toggle.is-open svg{transform:rotate(180deg)}";
        document.head.append(style);
        let queued = false;
        const run = () => { queued = false; enhanceDescriptions(); };
        enhanceDescriptions();
        new MutationObserver(() => {
            if (!queued) { queued = true; window.requestAnimationFrame(run); }
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    /* =====================================================
       LOADING NOTICE: on category / product pages, "Loading…" is shown if the items take more than
       5 seconds to appear, and disappears as soon as they are there.
    ===================================================== */
    function initLoadingNotice() {
        const notice = document.createElement("div");
        notice.className = "loading-notice";
        notice.setAttribute("role", "status");
        notice.setAttribute("aria-live", "polite");
        notice.hidden = true;
        notice.innerHTML = '<span class="loading-spinner" aria-hidden="true"></span><span>Loading… please wait</span>';
        document.body.append(notice);
        const style = document.createElement("style");
        style.textContent =
            ".loading-notice{position:fixed;left:50%;bottom:22px;z-index:200;display:flex;align-items:center;gap:10px;padding:12px 22px;transform:translateX(-50%);background:var(--choc,#4a2f1d);color:#fff;border-radius:30px;font-size:14px;letter-spacing:1px;box-shadow:0 8px 24px rgba(0,0,0,.25)}" +
            ".loading-notice[hidden]{display:none}" +
            ".loading-spinner{width:16px;height:16px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;animation:evana-spin .8s linear infinite}" +
            "@keyframes evana-spin{to{transform:rotate(360deg)}}";
        document.head.append(style);

        /* shown only on pages that have a product list, and only while that list is still empty */
        const busy = () => {
            for (const grid of document.querySelectorAll(".product-grid")) {
                if (grid.offsetParent !== null && !grid.querySelector(".product-card, .saved-product-card")) return true;
            }
            return false;
        };

        const SHOW_AFTER_MS = 5000;       // wait this long before showing the message (change 5000 to 0 to show it at once)
        const GIVE_UP_MS = 30000;         // an empty category stops showing it after this long
        const timer = window.setInterval(() => {
            const t = performance.now();
            notice.hidden = !(t > SHOW_AFTER_MS && t < GIVE_UP_MS && busy());
            if (t >= GIVE_UP_MS) window.clearInterval(timer);
        }, 500);
    }

    /* ---------- start ---------- */
    function init() {
        buildLayout();
        document.querySelectorAll(".diamond-cart-button, #doneButton").forEach((b) => b.remove());   // no VIEW MY BAG button on any page

        $("menuToggle")?.addEventListener("click", () => {
            setMenu($("menuToggle").getAttribute("aria-expanded") !== "true");
        });
        $("mainNavigation")?.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => setMenu(false));
        });
        $("closeCartButton")?.addEventListener("click", () => setCartOpen(false));
        $("cartBackdrop")?.addEventListener("click", () => setCartOpen(false));
        $("checkoutButton")?.addEventListener("click", openCheckoutForm);
        $("checkoutClose")?.addEventListener("click", closeCheckoutForm);
        $("checkoutForm")?.addEventListener("submit", submitCheckout);
        $("whishOk")?.addEventListener("click", confirmWhish);
        $("whishReceipt")?.addEventListener("click", downloadPendingReceipt);
        $("clearCartButton")?.addEventListener("click", () => {
            if (cart.size === 0) return;
            cart.clear();
            renderCart();
        });

        $("searchToggle")?.addEventListener("click", () => {
            setSearchOpen($("searchPanel").hidden);
        });
        $("searchClose")?.addEventListener("click", () => setSearchOpen(false));
        $("searchPrev")?.addEventListener("click", () => showMark(currentMark - 1));
        $("searchNext")?.addEventListener("click", () => showMark(currentMark + 1));
        $("searchForm")?.addEventListener("submit", (event) => {
            event.preventDefault();
            runSearch($("searchInput").value);
        });

        document.addEventListener("click", (event) => {
            if (event.target.closest("#headerCartButton, #doneButton, [data-open-cart]")) {
                setCartOpen(true);
                return;
            }
            const addButton = event.target.closest(".add-button, .add-to-cart");
            if (addButton) addToCart(addButton);
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                const layerOpen = wishIsOpen() || !!$("cartDrawer")?.classList.contains("is-open") || !!($("checkoutModal") && !$("checkoutModal").hidden);
                closeCheckoutForm();
                setCartOpen(false);
                setWishOpen(false);
                setMenu(false);
                setSearchOpen(false);
                if (!layerOpen) backFromItem();
            }
        });

        window.addEventListener("storage", (event) => {
            if (event.key !== CART_KEY) return;
            try {
                cart = new Map(JSON.parse(event.newValue || "[]"));
            } catch (error) {
                cart = new Map();
            }
            renderCart();
        });

        document.querySelectorAll("img").forEach((img) => {
            if (img.closest(".site-header")) return;
            if (!img.hasAttribute("loading")) img.loading = "lazy";
            if (!img.hasAttribute("decoding")) img.decoding = "async";
        });
        injectItemCss();
        renderCart();
        renderWish();
        initZoom();
        initWishAndItems();
        applySearchFromUrl();
        openFromHash();
        initDescriptions();
        initLoadingNotice();
        registerCache();
    }

    /* Caching: sw.js keeps pictures, CSS and JS on the phone so the next visits open almost instantly */
    function registerCache() {
        if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
        const go = () => navigator.serviceWorker.register("sw.js").catch(() => { /* the site works without it */ });
        if (document.readyState === "complete") go(); else window.addEventListener("load", go);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();

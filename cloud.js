// EVANA LUXE — cloud layer (Firebase sign-in + Firestore + Cloudinary pictures).
// Loaded on demand by script.js, products.html and admin.html.
import { firebaseConfig, ADMIN_EMAIL } from "./firebase-config.js";

const V = "10.12.2";
export const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);

let fb = null;       // firebase modules + instances
let productsCache = null;
let readyPromise = null;
let litePromise = null;

// Light start for visitors: only the small Firestore "lite" library (no sign-in library, no waiting for sign-in).
// Admin pages call init() first (sign-in), and then they use the full version automatically.
async function reader() {
  if (!configured) throw new Error("The cloud is not set up");
  if (readyPromise) return readyPromise;
  if (!litePromise) {
    litePromise = (async () => {
      const base = `https://www.gstatic.com/firebasejs/${V}/`;
      const [app, store] = await Promise.all([
        import(base + "firebase-app.js"),
        import(base + "firebase-firestore-lite.js")
      ]);
      const a = app.initializeApp(firebaseConfig);
      return { store, db: store.getFirestore(a) };
    })();
    litePromise.catch(() => { litePromise = null; });
  }
  return litePromise;
}

async function init() {
  if (!configured) return null;
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    const base = `https://www.gstatic.com/firebasejs/${V}/`;
    const [app, auth, store] = await Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-auth.js"),
      import(base + "firebase-firestore.js")
    ]);
    const a = app.initializeApp(firebaseConfig);
    fb = { auth, store, authInst: auth.getAuth(a), db: store.getFirestore(a) };
    try { await auth.setPersistence(fb.authInst, auth.browserLocalPersistence); } catch (e) { /* ignore */ }
    try { await auth.getRedirectResult(fb.authInst); } catch (e) { console.warn("Redirect sign-in:", e); }
    await new Promise((res) => {
      const off = auth.onAuthStateChanged(fb.authInst, () => { off(); res(); });
    });
    return fb;
  })();
  return readyPromise;
}

export async function ready() { return init(); }
export function currentUser() { return fb ? fb.authInst.currentUser : null; }
export function isAdminUser(u) {
  return !!(u && u.email && u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

export async function onUser(cb) {
  await init();
  return fb.auth.onAuthStateChanged(fb.authInst, cb);
}

export async function signIn() {
  if (!fb) await init();   // normally ready already, so the popup still counts as opened by the tap
  const provider = new fb.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    return (await fb.auth.signInWithPopup(fb.authInst, provider)).user;
  } catch (e) {
    const c = e && e.code;
    if (c === "auth/popup-blocked" || c === "auth/operation-not-supported-in-this-environment" || c === "auth/web-storage-unsupported") {
      await fb.auth.signInWithRedirect(fb.authInst, provider);
      return null;
    }
    throw e;
  }
}
export async function signOut() { await init(); return fb.auth.signOut(fb.authInst); }

/* ---- customer profile ---- */
export async function getProfile() {
  await init();
  const u = fb.authInst.currentUser;
  if (!u) return null;
  const snap = await fb.store.getDoc(fb.store.doc(fb.db, "users", u.uid));
  return snap.exists() ? snap.data() : null;
}
export async function saveProfile(p) {
  await init();
  const u = fb.authInst.currentUser;
  if (!u) throw new Error("Not signed in");
  await fb.store.setDoc(fb.store.doc(fb.db, "users", u.uid), {
    name: p.name, address: p.address, phone: p.phone,
    email: u.email || "", updatedAt: Date.now()
  }, { merge: true });
}

/* ---- products ---- */
export async function listProducts() {
  if (!productsCache) {
    productsCache = (async () => {
      const f = await reader();
      const snap = await f.store.getDocs(f.store.collection(f.db, "products"));
      return snap.docs.map((d) => ({ ...d.data(), id: d.id }))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    })();
    productsCache.catch(() => { productsCache = null; });
  }
  return (await productsCache).slice();
}
export async function listProductsFor(names) {   // only the products of one category = much less to download
  const f = await reader();
  const q = f.store.query(f.store.collection(f.db, "products"), f.store.where("category", "in", names));
  const snap = await f.store.getDocs(q);
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
export async function firstProductImage(category, subcategory) {   // one picture only (used by the category slider)
  const f = await reader();
  const parts = [f.store.where("category", "==", category)];
  if (subcategory) parts.push(f.store.where("subcategory", "==", subcategory));
  const snap = await f.store.getDocs(f.store.query(f.store.collection(f.db, "products"), ...parts, f.store.limit(1)));
  const d = snap.docs[0] && snap.docs[0].data();
  return d ? (d.image || (Array.isArray(d.images) && d.images[0]) || "") : "";
}
export async function saveProduct(id, data) {
  await init();
  productsCache = null;
  const ref = id ? fb.store.doc(fb.db, "products", String(id))
                 : fb.store.doc(fb.store.collection(fb.db, "products"));
  await fb.store.setDoc(ref, data, { merge: true });
  return ref.id;
}
export async function deleteProduct(id) {
  await init();
  productsCache = null;
  await fb.store.deleteDoc(fb.store.doc(fb.db, "products", String(id)));
}
export async function saveMany(items) {          // items: [{id, data}]
  await init();
  productsCache = null;
  for (let i = 0; i < items.length; i += 400) {
    const batch = fb.store.writeBatch(fb.db);
    items.slice(i, i + 400).forEach((it) =>
      batch.set(fb.store.doc(fb.db, "products", String(it.id)), it.data, { merge: true }));
    await batch.commit();
  }
}
export async function deleteMany(ids) {
  await init();
  productsCache = null;
  for (let i = 0; i < ids.length; i += 400) {
    const batch = fb.store.writeBatch(fb.db);
    ids.slice(i, i + 400).forEach((id) => batch.delete(fb.store.doc(fb.db, "products", String(id))));
    await batch.commit();
  }
}

/* ---- pictures: shrunk and stored inside the product itself (no extra service, free) ---- */
async function shrink(file, max, quality) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}
export async function uploadImage(file) {
  // keep each picture well under Firestore's 1 MB-per-product limit
  let url = "";
  for (const [max, q] of [[900, 0.8], [800, 0.7], [700, 0.6], [600, 0.5]]) {
    url = await shrink(file, max, q);
    if (url.length < 350000) return url;
  }
  if (url.length > 900000) throw new Error("Picture is too large, please choose a smaller one.");
  return url;
}

/* ---- several pictures per product / collection item (each one shrunk) ---- */
export const MAX_IMAGES_CHARS = 900000;   // Firestore allows about 1 MB per document
export async function uploadImages(files) {
  const out = [];
  for (const f of files) {
    let url = "";
    for (const [max, q] of [[800, 0.72], [700, 0.62], [600, 0.52], [500, 0.45]]) {
      url = await shrink(f, max, q);
      if (url.length < 150000) break;
    }
    out.push(url);
  }
  return out;
}
export function imagesSize(list) {
  return (list || []).reduce((n, u) => n + String(u).length, 0);
}

/* ---- new collection page items (cloud, so you can edit from your phone) ---- */
export async function listCollection() {
  const f = await reader();
  const snap = await f.store.getDocs(f.store.collection(f.db, "collection"));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
export async function listCollectionFirst(n) {   // only the first few items: the page shows them while the rest downloads
  const f = await reader();
  const q = f.store.query(f.store.collection(f.db, "collection"), f.store.orderBy("createdAt", "asc"), f.store.limit(n));
  const snap = await f.store.getDocs(q);
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}
export async function saveCollectionItem(id, data) {
  await init();
  const ref = id ? fb.store.doc(fb.db, "collection", String(id))
                 : fb.store.doc(fb.store.collection(fb.db, "collection"));
  await fb.store.setDoc(ref, data, { merge: true });
  return ref.id;
}
export async function deleteCollectionMany(ids) {
  await init();
  for (let i = 0; i < ids.length; i += 400) {
    const batch = fb.store.writeBatch(fb.db);
    ids.slice(i, i + 400).forEach((id) => batch.delete(fb.store.doc(fb.db, "collection", String(id))));
    await batch.commit();
  }
}

/* ---- customer orders (saved on your server; only the owner Gmail can read them) ---- */
export async function saveOrder(order) {
  await init();
  const data = JSON.parse(JSON.stringify(order));
  delete data.saved;
  // Firestore allows about 1 MB per order: drop the PDF, then the small photos, only if needed
  if (JSON.stringify(data).length > 900000) data.pdfData = "";
  if (JSON.stringify(data).length > 900000) (data.items || []).forEach((it) => { it.thumb = ""; });
  data.createdAt = data.createdAt || Date.now();
  data.status = "new";
  const ref = fb.store.doc(fb.db, "orders", String(data.number));
  await fb.store.setDoc(ref, data);
  return ref.id;
}
export async function listOrders() {
  await init();
  const snap = await fb.store.getDocs(fb.store.collection(fb.db, "orders"));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
export async function deleteOrder(id) {
  await init();
  await fb.store.deleteDoc(fb.store.doc(fb.db, "orders", String(id)));
}

window.EvanaCloud = {
  configured, ready, currentUser, onUser, signIn, signOut, isAdminUser,
  getProfile, saveProfile, listProducts, saveProduct, deleteProduct,
  saveMany, deleteMany, uploadImage, uploadImages, imagesSize, MAX_IMAGES_CHARS,
  listCollection, listCollectionFirst, saveCollectionItem, deleteCollectionMany, saveOrder, listOrders, deleteOrder, ADMIN_EMAIL
};
window.dispatchEvent(new Event("evanacloud-ready"));

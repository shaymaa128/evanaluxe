// EVANA LUXE — cloud layer (Firebase sign-in + Firestore). Pictures: small copy in the item, full copy in a side document.
// Loaded on demand by script.js, products.html and admin.html.
import { firebaseConfig, ADMIN_EMAIL } from "./firebase-config.js";

const V = "10.12.2";
export const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);

let fb = null;       // firebase modules + instances
let productsCache = null;
let readyPromise = null;
let litePromise = null;
const PH = "ph_";                       // full-size photos of an item are kept in a small side document: "ph_" + the item id
const fullCache = new Map();
const isData = (u) => typeof u === "string" && u.indexOf("data:") === 0;
const notPhotoDoc = (d) => d.id.indexOf(PH) !== 0;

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
      const snap = await f.store.getDocs(f.store.query(f.store.collection(f.db, "products"), f.store.where("category", ">", "")));   // items only, not the big photo documents
      return snap.docs.filter(notPhotoDoc).map((d) => ({ ...d.data(), id: d.id }))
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
  return snap.docs.filter(notPhotoDoc).map((d) => ({ ...d.data(), id: d.id }))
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
  if (data && data.images) await savePhotosFor("products", ref.id, data.images);
  await fb.store.setDoc(ref, data, { merge: true });
  return ref.id;
}
export async function deleteProduct(id) {
  await init();
  productsCache = null;
  await fb.store.deleteDoc(fb.store.doc(fb.db, "products", String(id)));
  try { await fb.store.deleteDoc(fb.store.doc(fb.db, "products", PH + String(id))); } catch (e) { /* no side document */ }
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
  for (let i = 0; i < ids.length; i += 200) {
    const batch = fb.store.writeBatch(fb.db);
    ids.slice(i, i + 200).forEach((id) => {
      batch.delete(fb.store.doc(fb.db, "products", String(id)));
      batch.delete(fb.store.doc(fb.db, "products", PH + String(id)));
    });
    await batch.commit();
  }
}

/* ---- pictures: TWO copies of every photo (both WebP) ----------------------------------------------------
   1) a SMALL copy (about 400 px, ~15 KB) saved inside the product. Lists, categories, the collection page,
      the cart and the receipt all use it, so pages open fast.
   2) a FULL copy (up to 1000 px) saved in a side document ("ph_" + the product id). It is downloaded only
      when a customer opens an item, and the small picture is swapped for the full one.
   Any picture type (JPG, PNG, WebP...) is converted automatically when it is uploaded. A browser that cannot
   make WebP (some old Safari versions) makes a JPEG instead, so an upload never fails because of the format. */
let webpOK = null;
function canMakeWebp() {
  if (webpOK === null) {
    try {
      const t = document.createElement("canvas");
      t.width = t.height = 1;
      webpOK = t.toDataURL("image/webp").indexOf("data:image/webp") === 0;
    } catch (e) { webpOK = false; }
  }
  return webpOK;
}
export function pictureFormat() { return canMakeWebp() ? "WebP" : "JPEG"; }

// each try = [longest side in pixels, quality]; the first one that fits the limit (characters of text) is used
const THUMB_WEBP = [[400, 0.62], [360, 0.54], [320, 0.46], [280, 0.4]];
const THUMB_JPEG = [[400, 0.6], [340, 0.5], [300, 0.42], [260, 0.36]];
const THUMB_LIMIT = 26000;
const FULL_WEBP = [[1000, 0.78], [900, 0.7], [800, 0.62], [700, 0.54], [600, 0.46]];
const FULL_JPEG = [[900, 0.7], [800, 0.6], [700, 0.5], [600, 0.42]];
const FULL_LIMIT = 120000;
const SLIM_MAX = 40000;     // a picture longer than this (as text) is an old, heavy one
const photoDocLimit = 950000;   // Firestore allows about 1 MB per document

function drawEncode(bmp, max, quality) {
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  return canMakeWebp() ? c.toDataURL("image/webp", quality) : c.toDataURL("image/jpeg", quality);
}
function encodeSteps(bmp, steps, limit) {
  let url = "";
  for (const [max, q] of steps) { url = drawEncode(bmp, max, q); if (url.length < limit) break; }
  return url;
}
async function makePair(source, name) {
  let bmp;
  try { bmp = await createImageBitmap(source); }
  catch (e) { throw new Error("\"" + (name || "A picture") + "\" could not be opened. Please choose a JPG, PNG or WebP picture."); }
  try {
    const web = canMakeWebp();
    return { thumb: encodeSteps(bmp, web ? THUMB_WEBP : THUMB_JPEG, THUMB_LIMIT), full: encodeSteps(bmp, web ? FULL_WEBP : FULL_JPEG, FULL_LIMIT) };
  } finally { if (bmp.close) bmp.close(); }
}

// short fingerprint of a picture, so a small copy can find its full copy
export function photoKey(u) {
  const s = String(u);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return "k" + (h >>> 0).toString(36) + s.length.toString(36);
}

const pendingFull = new Map();   // small copy -> full copy, between the upload and the save
export async function uploadImage(file) {
  const { thumb, full } = await makePair(file, file && file.name);
  pendingFull.set(thumb, full);
  return thumb;
}
export const MAX_IMAGES_CHARS = 900000;
export async function uploadImages(files) {
  const out = [];
  for (const f of files) out.push(await uploadImage(f));
  return out;
}
export function imagesSize(list) {
  return (list || []).reduce((n, u) => n + String(u).length, 0);
}

// writes the full copies of an item's pictures (called by every save, so the pages never have to know)
async function savePhotosFor(col, docId, images) {
  if (!Array.isArray(images)) return;
  const map = {};
  const missing = [];
  images.forEach((u) => {
    if (!isData(u)) return;
    const full = pendingFull.get(u);
    if (full) map[photoKey(u)] = full; else missing.push(photoKey(u));
  });
  if (missing.length) {                         // pictures kept from an earlier save: take their full copy from the old side document
    try {
      const snap = await fb.store.getDoc(fb.store.doc(fb.db, col, PH + String(docId)));
      const old = snap.exists() ? (snap.data().map || {}) : {};
      missing.forEach((k) => { if (old[k]) map[k] = old[k]; });
    } catch (e) { /* no old copy: the small picture is used */ }
  }
  fullCache.delete(col + "/" + docId);
  if (!Object.keys(map).length) return;
  if (Object.values(map).reduce((n, u) => n + u.length, 0) > photoDocLimit) throw new Error("Too many large photos for one item. Remove a few.");
  await fb.store.setDoc(fb.store.doc(fb.db, col, PH + String(docId)), { map, isPhotos: true, updatedAt: Date.now() });
}

// used by the website when a customer opens an item: { fingerprint: full picture } or null
export function getFullPhotos(col, id) {
  const key = col + "/" + id;
  if (!fullCache.has(key)) {
    const p = (async () => {
      const f = await reader();
      const snap = await f.store.getDoc(f.store.doc(f.db, col, PH + String(id)));
      return snap.exists() ? (snap.data().map || null) : null;
    })();
    p.catch(() => fullCache.delete(key));
    fullCache.set(key, p);
  }
  return fullCache.get(key);
}

// moving an item to another list: the full copies go with it
export async function copyFullPhotos(fromCol, fromId, toCol, toId) {
  await init();
  const snap = await fb.store.getDoc(fb.store.doc(fb.db, fromCol, PH + String(fromId)));
  if (!snap.exists()) return;
  fullCache.delete(toCol + "/" + toId);
  await fb.store.setDoc(fb.store.doc(fb.db, toCol, PH + String(toId)), snap.data());
}

/* ---- one time: make the OLD (heavy) pictures light --------------------------------------------------------
   Every shop product and collection item whose pictures are still the old heavy ones gets a small copy
   (used in the lists) and its full copy is moved to the side document. Safe to run again. */
export async function optimizeOldPhotos(onProgress) {
  await init();
  const jobs = [];
  for (const col of ["products", "collection"]) {
    const snap = await fb.store.getDocs(fb.store.collection(fb.db, col));
    snap.docs.filter(notPhotoDoc).forEach((d) => {
      const data = d.data();
      const pics = (Array.isArray(data.images) && data.images.length) ? data.images : (data.image ? [data.image] : []);
      if (pics.some((u) => isData(u) && u.length > SLIM_MAX)) jobs.push({ col, id: d.id, pics, name: data.name || d.id });
    });
  }
  let done = 0;
  for (const job of jobs) {
    if (onProgress) onProgress(done, jobs.length, job.name);
    const keep = [];     // [thumb, old picture, re-encoded full picture]
    const thumbs = [];
    for (const u of job.pics) {
      if (!isData(u) || u.length <= SLIM_MAX) { thumbs.push(u); continue; }   // a normal file or an already small picture
      const blob = await (await fetch(u)).blob();
      const { thumb, full } = await makePair(blob, job.name);
      keep.push([thumb, u, full]);
      thumbs.push(thumb);
    }
    // the old picture is kept as it is when it is a good size; if the item would be too big for one document, the smaller re-encoded copies are used
    const map = {};
    keep.forEach(([t, u, f]) => { map[photoKey(t)] = u.length <= FULL_LIMIT + 15000 ? u : f; });
    if (Object.values(map).reduce((n, u) => n + u.length, 0) > photoDocLimit) keep.forEach(([t, , f]) => { map[photoKey(t)] = f; });
    // the full copies are saved FIRST, so nothing is lost if this stops half way
    await fb.store.setDoc(fb.store.doc(fb.db, job.col, PH + job.id), { map, isPhotos: true, updatedAt: Date.now() }, { merge: true });
    await fb.store.setDoc(fb.store.doc(fb.db, job.col, job.id), { image: thumbs[0], images: thumbs }, { merge: true });
    fullCache.delete(job.col + "/" + job.id);
    done++;
  }
  productsCache = null;
  if (onProgress) onProgress(done, jobs.length, "");
  return jobs.length;
}

/* ---- new collection page items (cloud, so you can edit from your phone) ---- */
export async function listCollection() {
  const f = await reader();
  const snap = await f.store.getDocs(f.store.query(f.store.collection(f.db, "collection"), f.store.where("category", ">", "")));   // items only, not the big photo documents
  return snap.docs.filter(notPhotoDoc).map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
export async function listCollectionFirst(n) {   // only the first few items: the page shows them while the rest downloads
  const f = await reader();
  const q = f.store.query(f.store.collection(f.db, "collection"), f.store.orderBy("createdAt", "asc"), f.store.limit(n));
  const snap = await f.store.getDocs(q);
  return snap.docs.filter(notPhotoDoc).map((d) => ({ ...d.data(), id: d.id }));
}
export async function listCollectionSection(name) {   // one section only (used by collection.html?show=christmas)
  const f = await reader();
  const q = f.store.query(f.store.collection(f.db, "collection"), f.store.where("category", "==", name));
  const snap = await f.store.getDocs(q);
  return snap.docs.filter(notPhotoDoc).map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
export async function listCollectionExcept(name) {   // everything except one section (the New Collection page skips Christmas)
  const f = await reader();
  const q = f.store.query(f.store.collection(f.db, "collection"), f.store.where("category", "!=", name));
  const snap = await f.store.getDocs(q);
  return snap.docs.filter(notPhotoDoc).map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
export async function listCollectionSectionFirst(name, n) {   // a few items of one section, shown while the rest downloads
  const f = await reader();
  const q = f.store.query(f.store.collection(f.db, "collection"), f.store.where("category", "==", name), f.store.limit(n));
  const snap = await f.store.getDocs(q);
  return snap.docs.filter(notPhotoDoc).map((d) => ({ ...d.data(), id: d.id }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
export async function saveCollectionItem(id, data) {
  await init();
  const ref = id ? fb.store.doc(fb.db, "collection", String(id))
                 : fb.store.doc(fb.store.collection(fb.db, "collection"));
  if (data && data.images) await savePhotosFor("collection", ref.id, data.images);
  await fb.store.setDoc(ref, data, { merge: true });
  return ref.id;
}
export async function deleteCollectionMany(ids) {
  await init();
  for (let i = 0; i < ids.length; i += 200) {
    const batch = fb.store.writeBatch(fb.db);
    ids.slice(i, i + 200).forEach((id) => {
      batch.delete(fb.store.doc(fb.db, "collection", String(id)));
      batch.delete(fb.store.doc(fb.db, "collection", PH + String(id)));
    });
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
  saveMany, deleteMany, uploadImage, uploadImages, imagesSize, MAX_IMAGES_CHARS, pictureFormat, photoKey, getFullPhotos, copyFullPhotos, optimizeOldPhotos,
  listCollection, listCollectionFirst, listCollectionSection, listCollectionExcept, listCollectionSectionFirst, saveCollectionItem, deleteCollectionMany, saveOrder, listOrders, deleteOrder, ADMIN_EMAIL
};
window.dispatchEvent(new Event("evanacloud-ready"));

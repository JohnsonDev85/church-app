import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword, deleteUser, setPersistence, inMemoryPersistence }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, getDoc, collection, addDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp, writeBatch }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const firebaseConfig = {
  apiKey: "AIzaSyClN3pWg3SgTprqPa85iNctP0uivu_N1_8",
  authDomain: "church-app-e2aca.firebaseapp.com",
  projectId: "church-app-e2aca",
  storageBucket: "church-app-e2aca.firebasestorage.app",
  messagingSenderId: "1089566385137",
  appId: "1:1089566385137:web:ee5b1ed58afe00730fda50"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
const creatorAuth = getAuth(initializeApp(firebaseConfig, "creator"));
const supabase = createClient("https://palijbpajunqctnbzxkr.supabase.co",
  "sb_publishable_BtWQ6fefNoytmC-gTeFCYQ_uJnUXXhE", { auth: { persistSession: false } });

const $ = (id) => document.getElementById(id);
const say = (id, text) => $(id).textContent = text;
const col = (name) => collection(db, "churches", churchId, name);
const userKey = (name) => name.toLowerCase().replace(/[^a-z0-9._-]/g, "")
  .replace(/\.+/g, ".").replace(/^\.|\.$/g, "");
const toEmail = (name) => userKey(name) + "@church.app";

let churchId = null, stops = [], stopChurch = null, registering = false, registerMode = false;
let choirs = [], songs = [], openId = null, blobUrl = null;

function show(id) {
  ["loginBox", "lockBox", "appBox"].forEach((x) => $(x).classList.toggle("hidden", x !== id));
}
function stopData() {
  stops.forEach((stop) => stop());
  stops = [];
  choirs = [];
  songs = [];
  openId = null;
  ["choirList", "songList", "songChoir", "userList"].forEach((id) => $(id).innerHTML = "");
  $("audio").pause();
  $("player").classList.add("hidden");
}
function addItem(listId, text) {
  const li = document.createElement("li");
  li.textContent = text;
  $(listId).appendChild(li);
  return li;
}
const listen = (name, draw) => stops.push(onSnapshot(col(name), draw, (e) => console.error(e)));

// KURASA
function openPage(page) {
  const admin = page === "Sifa na Muziki";
  const sections = {
    choirSection: page === "Choirs" || admin,
    playlistSection: false,
    registerSection: page === "Sajili Kwaya",
    uploadSection: page === "Upload",
    userSection: page === "Users"
  };
  Object.entries(sections).forEach(([id, on]) => $(id).classList.toggle("hidden", !on));
  document.querySelectorAll(".nav").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  say("pageTitle", page);
  say("heading", page);
  $("sidebar").classList.remove("open");
}

function openChoir(id) {
  openId = id;
  $("songSearch").value = "";
  $("choirSection").classList.add("hidden");
  $("playlistSection").classList.remove("hidden");
  drawSongs();
}

// CHANGE NA DELETE
function actionButton(li, type, label, action) {
  const btn = document.createElement("button");
  btn.className = type;
  btn.setAttribute("aria-label", label);
  btn.onclick = (e) => { e.stopPropagation(); action(); };
  li.appendChild(btn);
}
const canEdit = () => !document.querySelector('[data-role="music"]').classList.contains("hidden");
const failed = (e) => alert("Imeshindikana: " + e.code);

function rename(ref, field, current) {
  const value = prompt("Jina jipya:", current)?.trim();
  if (value) updateDoc(ref, { [field]: value }).catch(failed);
}

function drawChoirs() {
  const selected = $("songChoir").value;
  $("choirList").innerHTML = "";
  $("songChoir").innerHTML = "";
  $("songChoir").add(new Option("Chagua kwaya", ""));
  choirs.forEach((c) => {
    const count = songs.filter((s) => s.choirId === c.id).length;
    const li = addItem("choirList", c.name + " (" + count + ")");
    li.onclick = () => openChoir(c.id);
    $("songChoir").add(new Option(c.name, c.id));
    if (!canEdit()) return;
    const ref = doc(col("choirs"), c.id);
    actionButton(li, "edit", "Change", () => rename(ref, "name", c.name));
    actionButton(li, "remove", "Delete", () => {
      if (count) return alert("Futa kwanza nyimbo za kwaya hii.");
      if (confirm("Delete kwaya " + c.name + "?")) deleteDoc(ref).catch(failed);
    });
  });
  if (!choirs.length) addItem("choirList", "Bado hakuna kwaya.");
  $("songChoir").value = selected;
}

function drawSongs() {
  const choir = choirs.find((c) => c.id === openId);
  if (!choir) return;
  say("playlistName", choir.name);
  $("songList").innerHTML = "";
  songs.filter((s) => s.choirId === openId).forEach((song) => {
    const li = addItem("songList", song.title);
    li.dataset.url = song.url;
    li.classList.toggle("playing", song.url === $("audio").dataset.url);
    li.onclick = () => play(li);
    if (!canEdit()) return;
    const ref = doc(col("songs"), song.id);
    actionButton(li, "edit", "Change", () => rename(ref, "title", song.title));
    actionButton(li, "remove", "Delete", () => {
      if (!confirm("Delete wimbo " + song.title + "?")) return;
      deleteDoc(ref).catch(failed);
      caches.open("church-songs").then((c) => c.delete(song.url));
    });
  });
  filterSongs();
}

// LOGIN NA KUSAJILI KANISA
$("switchBtn").addEventListener("click", () => {
  registerMode = !registerMode;
  $("churchName").classList.toggle("hidden", !registerMode);
  say("formTitle", registerMode ? "Sajili kanisa lako" : "Login into your account");
  say("loginBtn", registerMode ? "Sajili" : "Login");
  say("switchBtn", registerMode ? "Nina akaunti tayari" : "Sajili kanisa jipya");
  say("message", "");
});

$("loginBtn").addEventListener("click", async () => {
  const username = $("email").value.trim();
  const password = $("password").value;
  const name = $("churchName").value.trim();
  if (!userKey(username) || !password || (registerMode && !name)) return say("message", "Jaza sehemu zote.");
  $("loginBtn").disabled = true;
  say("message", "");
  try {
    if (registerMode) await register(name, username, password);
    else await signInWithEmailAndPassword(auth, toEmail(username), password);
  } catch (error) {
    say("message", error.code === "auth/invalid-credential" ? "Username au password si sahihi."
      : error.code === "auth/email-already-in-use" ? "Username imeshatumika, chagua nyingine."
      : error.code === "auth/weak-password" ? "Password iwe na herufi 6 au zaidi."
      : "Imeshindikana: " + error.code);
  }
  $("loginBtn").disabled = false;
});

async function register(name, username, password) {
  registering = true;
  let user = null;
  try {
    user = (await createUserWithEmailAndPassword(auth, toEmail(username), password)).user;
    const batch = writeBatch(db);
    batch.set(doc(db, "churches", user.uid), { name, active: false, createdAt: serverTimestamp() });
    batch.set(doc(db, "churches", user.uid, "users", user.uid), { username, role: "admin" });
    batch.set(doc(db, "userChurches", user.uid), { churchId: user.uid });
    await batch.commit();
    registering = false;
    await enter(user);
  } catch (error) {
    if (user) await deleteUser(user);
    registering = false;
    throw error;
  }
}

onAuthStateChanged(auth, (user) => {
  if (stopChurch) stopChurch();
  stopChurch = null;
  stopData();
  if (!user) return show("loginBox");
  if (!registering) enter(user);
});

async function enter(user) {
  try {
    const link = await getDoc(doc(db, "userChurches", user.uid));
    if (!link.exists()) {
      say("message", "Akaunti hii haijasajiliwa.");
      return signOut(auth);
    }
    churchId = link.data().churchId;
    const me = (await getDoc(doc(col("users"), user.uid))).data();
    $("password").value = "";

    stopChurch = onSnapshot(doc(db, "churches", churchId), (snap) => {
      const church = snap.data();
      stopData();
      say("lockName", church.name);
      say("brand", church.name);
      say("userInfo", me.username);
      if (!church.active) return show("lockBox");
      show("appBox");
      startData(me);
    });
  } catch (error) {
    console.error(error);
    say("message", "Imeshindikana: " + error.code);
  }
}

function startData(me) {
  document.querySelectorAll("[data-role]").forEach((el) =>
    el.classList.toggle("hidden", el.dataset.role !== me.role));
  openPage("Dashboard");
  listen("choirs", (list) => {
    choirs = list.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name));
    drawChoirs();
    drawSongs();
  });
  listen("songs", (list) => {
    songs = list.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.title.localeCompare(b.title));
    drawChoirs();
    drawSongs();
  });
  if (me.role === "admin") {
    listen("users", (list) => {
      $("userList").innerHTML = "";
      list.forEach((d) => addItem("userList", d.data().username + " (" + d.data().role + ")"));
    });
  }
}

// SAJILI KWAYA
$("addChoirBtn").addEventListener("click", async () => {
  const name = $("choirName").value.trim();
  if (!name) return say("choirMsg", "Andika jina la kwaya.");
  try {
    await addDoc(col("choirs"), { name, createdAt: serverTimestamp() });
    $("choirName").value = "";
    say("choirMsg", "Kwaya imesajiliwa.");
  } catch (error) {
    say("choirMsg", "Imeshindikana: " + error.code);
  }
});

// UPLOAD
$("uploadBtn").addEventListener("click", async () => {
  const choirId = $("songChoir").value;
  const files = [...$("songFile").files];
  if (!choirId || !files.length) return say("songMsg", "Chagua kwaya na nyimbo.");
  $("uploadBtn").disabled = true;
  const missed = [];
  for (const [i, file] of files.entries()) {
    say("songMsg", "Inapakia " + (i + 1) + " kati ya " + files.length + "...");
    const title = file.name.replace(/\.[^/.]+$/, "");
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error("Kubwa kuliko MB 20");
      const path = churchId + "/" + choirId + "/" + Date.now() + "." + file.name.split(".").pop().toLowerCase();
      const { error } = await supabase.storage.from("songs").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const url = supabase.storage.from("songs").getPublicUrl(path).data.publicUrl;
      await addDoc(col("songs"), { title, choirId, url, path, createdAt: serverTimestamp() });
    } catch (error) {
      console.error(error);
      missed.push(title);
    }
  }
  $("songFile").value = "";
  say("songMsg", missed.length ? "Zimeshindikana: " + missed.join(", ") : "Nyimbo " + files.length + " zimepakiwa.");
  $("uploadBtn").disabled = false;
});

// AKAUNTI ZA IDARA
$("addUserBtn").addEventListener("click", async () => {
  const username = $("newUsername").value.trim();
  const password = $("newPassword").value;
  if (!userKey(username) || password.length < 6) return say("userMsg", "Andika username na password (herufi 6+).");
  let created = null;
  try {
    await setPersistence(creatorAuth, inMemoryPersistence);
    created = (await createUserWithEmailAndPassword(creatorAuth, toEmail(username), password)).user;
    const batch = writeBatch(db);
    batch.set(doc(col("users"), created.uid), { username, role: "music" });
    batch.set(doc(db, "userChurches", created.uid), { churchId });
    await batch.commit();
    $("newUsername").value = $("newPassword").value = "";
    say("userMsg", "Akaunti imetengenezwa.");
  } catch (error) {
    if (created) await deleteUser(created);
    say("userMsg", error.code === "auth/email-already-in-use" ? "Username imeshatumika." : "Imeshindikana: " + error.code);
  }
  await signOut(creatorAuth);
});

// SEARCH NA PLAYER
function filterSongs() {
  const word = $("songSearch").value.trim().toLowerCase();
  $("songList").querySelectorAll("li").forEach((li) =>
    li.classList.toggle("hidden", !li.textContent.toLowerCase().includes(word)));
}
async function play(li) {
  const url = li.dataset.url;
  $("audio").dataset.url = url;
  say("nowPlaying", li.textContent);
  $("player").classList.remove("hidden");
  $("songList").querySelectorAll("li").forEach((x) => x.classList.toggle("playing", x === li));
  const saved = await (await caches.open("church-songs")).match(url);
  const blob = saved ? await saved.blob() : null;
  if ($("audio").dataset.url !== url) return;
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = blob ? URL.createObjectURL(blob) : null;
  $("audio").src = blobUrl || url;
  $("audio").play().catch((e) => console.error(e));
}
function step(direction) {
  const items = [...$("songList").querySelectorAll("li:not(.hidden)")];
  const current = items.findIndex((li) => li.dataset.url === $("audio").dataset.url);
  if (current >= 0 && items[current + direction]) play(items[current + direction]);
}
$("songSearch").addEventListener("input", filterSongs);
$("prevBtn").addEventListener("click", () => step(-1));
$("nextBtn").addEventListener("click", () => step(1));
$("audio").addEventListener("ended", () => step(1));

// PAKUA NYIMBO ZA OFFLINE
async function markSaved() {
  const cache = await caches.open("church-songs");
  for (const li of $("songList").querySelectorAll("li")) {
    li.classList.toggle("saved", !!(await cache.match(li.dataset.url)));
  }
}
new MutationObserver(() => { say("saveMsg", ""); markSaved(); })
  .observe($("songList"), { childList: true });

$("saveBtn").addEventListener("click", async () => {
  const items = [...$("songList").querySelectorAll("li")];
  const cache = await caches.open("church-songs");
  if (navigator.storage?.persist) navigator.storage.persist();
  $("saveBtn").disabled = true;
  let missed = 0;
  for (const [i, li] of items.entries()) {
    say("saveMsg", "Inapakua " + (i + 1) + " kati ya " + items.length + "...");
    try {
      if (!(await cache.match(li.dataset.url))) await cache.add(li.dataset.url);
      li.classList.add("saved");
    } catch (error) {
      console.error(error);
      missed++;
    }
  }
  say("saveMsg", missed ? "Nyimbo " + missed + " zimeshindikana. Jaribu tena." : "Ziko tayari bila internet.");
  $("saveBtn").disabled = false;
});

// MENU
document.querySelectorAll(".nav[data-page]").forEach((b) => b.addEventListener("click", () => openPage(b.dataset.page)));
$("backBtn").addEventListener("click", () => openPage($("pageTitle").textContent));
$("deptBtn").addEventListener("click", () => $("deptMenu").classList.toggle("hidden"));
$("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
document.querySelector(".content").addEventListener("click", () => $("sidebar").classList.remove("open"));
$("logoutBtn").addEventListener("click", () => signOut(auth));
$("lockOut").addEventListener("click", () => signOut(auth));

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

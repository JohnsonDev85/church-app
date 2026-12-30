import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword, deleteUser, setPersistence, inMemoryPersistence }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager,doc, getDoc, getDocFromCache, setDoc, collection, addDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp, writeBatch }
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
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const creatorAuth = getAuth(initializeApp(firebaseConfig, "creator"));
const supabase = createClient("https://palijbpajunqctnbzxkr.supabase.co",
  "sb_publishable_BtWQ6fefNoytmC-gTeFCYQ_uJnUXXhE", { auth: { persistSession: false } });

// Wimbo ukicheza, zuia refresh
window.addEventListener("keydown", (e) => {
  const refresh = e.key === "F5" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r");
  if (refresh && !audio.paused) e.preventDefault();
});
window.addEventListener("beforeunload", (e) => {
  if (audio.paused) return;
  e.preventDefault();
  e.returnValue = "";
});
const $ = (id) => document.getElementById(id);
const say = (id, text) => $(id).textContent = text;
const col = (name) => collection(db, "churches", churchId, name);
const audio = $("audio");
const userKey = (n) => n.toLowerCase().replace(/[^a-z0-9._-]/g, "").replace(/\.+/g, ".").replace(/^\.|\.$/g, "");
const toEmail = (n) => userKey(n) + "@church.app";
const failed = (e) => alert("Imeshindikana: " + e.code);

let churchId = null, stops = [], stopChurch = null, registering = false, registerMode = false;
let choirs = [], songs = [], serviceIds = [], openId = null;
let current = null, queue = [], playingChurch = null, blobUrl = null, lastSaved = 0;

const show = (id) => ["loginBox", "lockBox", "appBox"].forEach((x) => $(x).classList.toggle("hidden", x !== id));
const listen = (name, draw) => stops.push(onSnapshot(col(name), draw, (e) => console.error(e)));
function addItem(listId, text) {
  const li = document.createElement("li");
  li.textContent = text;
  $(listId).appendChild(li);
  return li;
}
function actionButton(li, type, label, action) {
  const btn = document.createElement("button");
  btn.className = type;
  btn.setAttribute("aria-label", label);
  btn.onclick = (e) => { e.stopPropagation(); action(); };
  li.appendChild(btn);
}
const canEdit = () => !document.querySelector('[data-role="music"]').classList.contains("hidden");

// Haigusi player, ili wimbo uendelee
function stopData() {
  stops.forEach((stop) => stop());
  stops = [];
  choirs = []; songs = []; serviceIds = []; openId = null;
  ["choirList", "songList", "serviceList", "songChoir", "userList"].forEach((id) => $(id).innerHTML = "");
}
function resetPlayer() {
  audio.pause();
  audio.removeAttribute("src");
  current = playingChurch = null;
  $("player").classList.add("hidden");
}

// PLAYER
function highlight() {
  document.querySelectorAll("#songList li, #serviceList li").forEach((li) =>
    li.classList.toggle("playing", li.dataset.url === current?.url));
}
async function load(song, autoplay, time = 0) {
  current = song;
  playingChurch = churchId;
  say("nowPlaying", song.title);
  $("player").classList.remove("hidden");
  highlight();
  const hit = await (await caches.open("church-songs")).match(song.url);
  const blob = hit ? await hit.blob() : null;
  if (current !== song) return;
  if (blobUrl) URL.revokeObjectURL(blobUrl);
  blobUrl = blob ? URL.createObjectURL(blob) : null;
  audio.src = blobUrl || song.url;
  if (time) audio.addEventListener("loadedmetadata", () => audio.currentTime = time, { once: true });
  if (autoplay) audio.play().catch((e) => console.error(e));
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title, artist: $("brand").textContent,
      artwork: [{ src: "icon-512.png", sizes: "512x512", type: "image/png" }]
    });
  }
}
function step(direction) {
  const next = queue[queue.findIndex((s) => s.url === current?.url) + direction];
  if (next) load(next, true);
}
$("prevBtn").onclick = () => step(-1);
$("nextBtn").onclick = () => step(1);

audio.ontimeupdate = () => {
  if (!current || Date.now() - lastSaved < 3000) return;
  lastSaved = Date.now();
  localStorage.setItem("lastSong", JSON.stringify({ churchId: playingChurch, song: current, time: audio.currentTime }));
};
if ("mediaSession" in navigator) {
  const media = navigator.mediaSession;
  media.setActionHandler("play", () => audio.play());
  media.setActionHandler("pause", () => audio.pause());
  media.setActionHandler("previoustrack", () => step(-1));
  media.setActionHandler("nexttrack", () => step(1));
}

// KURASA NA ORODHA
function openPage(page) {
  const sections = {
    choirSection: page === "Choirs" || page === "Sifa na Muziki",
    playlistSection: false,
    serviceSection: page === "Ibada",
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
function rename(ref, field, old) {
  const value = prompt("Jina jipya:", old)?.trim();
  if (value) updateDoc(ref, { [field]: value }).catch(failed);
}
const saveService = (ids) => setDoc(doc(col("service"), "current"), { songs: ids }).catch(failed);

function songItem(listId, song, list) {
  const li = addItem(listId, song.title);
  li.dataset.url = song.url;
  li.onclick = () => { queue = list; load(song, true); };
  return li;
}
function drawChoirs() {
  const selected = $("songChoir").value;
  $("choirList").innerHTML = "";
  $("songChoir").innerHTML = "";
  $("songChoir").add(new Option("Chagua kwaya", ""));
  choirs.forEach((c) => {
    const count = songs.filter((s) => s.choirId === c.id).length;
    const li = addItem("choirList", c.name + " (" + count + ")");
    li.onclick = () => {
      openId = c.id;
      $("songSearch").value = "";
      $("choirSection").classList.add("hidden");
      $("playlistSection").classList.remove("hidden");
      drawSongs();
    };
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
  const list = songs.filter((s) => s.choirId === openId);
  list.forEach((song) => {
    const li = songItem("songList", song, list);
    if (!canEdit()) return;
    const ref = doc(col("songs"), song.id);
    actionButton(li, "addsvc", "Ongeza kwenye Ibada", () => {
      if (serviceIds.includes(song.id)) return alert("Tayari upo kwenye Ibada.");
      saveService([...serviceIds, song.id]);
      say("saveMsg", "Umeongezwa kwenye Ibada.");
    });
    actionButton(li, "edit", "Change", () => rename(ref, "title", song.title));
    actionButton(li, "remove", "Delete", () => {
      if (!confirm("Delete wimbo " + song.title + "?")) return;
      deleteDoc(ref).catch(failed);
      caches.open("church-songs").then((c) => c.delete(song.url));
    });
  });
  highlight();
  filterSongs();
}
function drawService() {
  $("serviceList").innerHTML = "";
  const list = serviceIds.map((id) => songs.find((s) => s.id === id)).filter(Boolean);
  list.forEach((song, i) => {
    const li = songItem("serviceList", song, list);
    if (!canEdit()) return;
    const ids = list.map((s) => s.id);
    if (i) actionButton(li, "up", "Sogeza juu", () => {
      [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
      saveService(ids);
    });
    actionButton(li, "drop", "Ondoa", () => saveService(ids.filter((id) => id !== song.id)));
  });
  highlight();
}
function filterSongs() {
  const word = $("songSearch").value.trim().toLowerCase();
  $("songList").querySelectorAll("li").forEach((li) =>
    li.classList.toggle("hidden", !li.textContent.toLowerCase().includes(word)));
}
$("songSearch").oninput = filterSongs;

// LOGIN NA KUSAJILI
$("switchBtn").onclick = () => {
  registerMode = !registerMode;
  $("churchName").classList.toggle("hidden", !registerMode);
  say("formTitle", registerMode ? "Sajili kanisa lako" : "Login into your account");
  say("loginBtn", registerMode ? "Sajili" : "Login");
  say("switchBtn", registerMode ? "Nina akaunti tayari" : "Sajili kanisa jipya");
  say("message", "");
};
$("loginBtn").onclick = async () => {
  const username = $("email").value.trim(), password = $("password").value, name = $("churchName").value.trim();
  if (!userKey(username) || !password || (registerMode && !name)) return say("message", "Jaza sehemu zote.");
  $("loginBtn").disabled = true;
    say("message", "Login...");
  try {
    if (registerMode) await register(name, username, password);
    else await signInWithEmailAndPassword(auth, toEmail(username), password);
  } catch (error) {
    say("message", error.code === "auth/invalid-credential" ? "Username au password si sahihi."
      : error.code === "auth/email-already-in-use" ? "Username imeshatumika."
      : error.code === "auth/weak-password" ? "Password iwe na herufi 6 au zaidi."
      : "Imeshindikana: " + error.code);
  }
  $("loginBtn").disabled = false;
};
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
// Soma kwanza kwenye simu; ikikosekana, nenda mtandaoni
const fastDoc = (ref) => getDocFromCache(ref).catch(() => getDoc(ref));
async function enter(user) {
  try {
    const link = await fastDoc(doc(db, "userChurches", user.uid));
    if (!link.exists()) {
      say("message", "Akaunti hii haijasajiliwa.");
      return signOut(auth);
    }
    churchId = link.data().churchId;
    if (playingChurch && playingChurch !== churchId) resetPlayer();
    const me = (await fastDoc(doc(col("users"), user.uid))).data();
    $("password").value = "";
    say("message", "");
    stopChurch = onSnapshot(doc(db, "churches", churchId), (snap) => {
      const church = snap.data();
      say("lockName", church.name);
      say("brand", church.name);
      say("userInfo", me.username);
      if (!church.active) {
        stopData();
        resetPlayer();
        return show("lockBox");
      }
      show("appBox");
      if (!stops.length) startData(me);
    });
  } catch (error) {
    console.error(error);
    say("message", "Imeshindikana: " + error.code);
  }
}
function startData(me) {
  document.querySelectorAll("[data-role]").forEach((el) => el.classList.toggle("hidden", el.dataset.role !== me.role));
  openPage("Dashboard");
  const redraw = () => { drawChoirs(); drawSongs(); drawService(); syncSongs(); };
  listen("choirs", (list) => {
    choirs = list.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name));
    redraw();
  });
  listen("songs", (list) => {
    songs = list.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.title.localeCompare(b.title));
    redraw();
  });
      // Wimbo uliofutwa uondoke pia kwenye player
    if (!list.metadata.fromCache) {
      queue = queue.filter((q) => songs.some((s) => s.url === q.url));
      if (current && !songs.some((s) => s.url === current.url)) {
        resetPlayer();
        localStorage.removeItem("lastSong");
      }
    }
  listen("service", (list) => {
    serviceIds = list.docs.find((d) => d.id === "current")?.data().songs || [];
    drawService();
  });
  if (me.role === "admin") listen("users", (list) => {
    $("userList").innerHTML = "";
    list.forEach((d) => addItem("userList", d.data().username + " (" + d.data().role + ")"));
  });
  // Rudisha wimbo wa mwisho kama app ilifungwa
  const last = JSON.parse(localStorage.getItem("lastSong") || "null");
  if (!current && last?.churchId === churchId) {
    queue = [last.song];
    load(last.song, false, last.time);
  }
}

// KWAYA, UPLOAD, AKAUNTI
$("addChoirBtn").onclick = () => {
  const name = $("choirName").value.trim();
  if (!name) return say("choirMsg", "Andika jina la kwaya.");
  addDoc(col("choirs"), { name, createdAt: serverTimestamp() }).catch(failed);
  $("choirName").value = "";
  say("choirMsg", "Kwaya imesajiliwa.");
};
$("uploadBtn").onclick = async () => {
  const choirId = $("songChoir").value, files = [...$("songFile").files];
  if (!choirId || !files.length) return say("songMsg", "Chagua kwaya na nyimbo.");
  $("uploadBtn").disabled = true;
  const missed = [];
  for (const [i, file] of files.entries()) {
    say("songMsg", "Inapakia " + (i + 1) + " kati ya " + files.length + "...");
    const title = file.name.replace(/\.[^/.]+$/, "");
    try {
           if (file.size > 30 * 1024 * 1024) throw new Error("Kubwa kuliko MB 30");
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
};
$("addUserBtn").onclick = async () => {
  const username = $("newUsername").value.trim(), password = $("newPassword").value;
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
};

// OFFLINE: nyimbo zinajipakua zenyewe
async function markSaved() {
  const cache = await caches.open("church-songs");
  for (const li of document.querySelectorAll("#songList li, #serviceList li")) {
    li.classList.toggle("saved", !!(await cache.match(li.dataset.url)));
  }
}
new MutationObserver(markSaved).observe($("songList"), { childList: true });
new MutationObserver(markSaved).observe($("serviceList"), { childList: true });

let syncing = false, syncAgain = false;
async function syncSongs() {
  if (!canEdit() || !songs.length) return;
  if (syncing) return syncAgain = true;
  syncing = true;
  navigator.storage?.persist?.();
  const cache = await caches.open("church-songs");
  const list = [...songs];
  let missed = 0;
  for (const [i, song] of list.entries()) {
    if (await cache.match(song.url)) continue;
    say("offlineStatus", "Inapakua wimbo " + (i + 1) + " kati ya " + list.length + "...");
    try {
      await cache.add(song.url);
    } catch (error) {
      console.error(error);
      missed++;
    }
  }
  say("offlineStatus", missed ? "Nyimbo " + missed + " bado hazijapakuliwa" : "✓ Nyimbo zote ziko tayari offline");
  markSaved();
  syncing = false;
  if (syncAgain) {
    syncAgain = false;
    syncSongs();
  }
}
window.addEventListener("online", syncSongs);
// MENU
document.querySelectorAll(".nav[data-page]").forEach((b) => b.onclick = () => openPage(b.dataset.page));
$("backBtn").onclick = () => openPage($("pageTitle").textContent);
$("deptBtn").onclick = () => $("deptMenu").classList.toggle("hidden");
$("menuBtn").onclick = () => $("sidebar").classList.toggle("open");
document.querySelector(".content").addEventListener("click", () => $("sidebar").classList.remove("open"));
$("logoutBtn").onclick = () => signOut(auth);
$("lockOut").onclick = () => signOut(auth);

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

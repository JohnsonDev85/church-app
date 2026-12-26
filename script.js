import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword, deleteUser, setPersistence, inMemoryPersistence }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, addDoc, onSnapshot, serverTimestamp, writeBatch }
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
const db = getFirestore(app);
const creatorAuth = getAuth(initializeApp(firebaseConfig, "creator"));
const supabase = createClient("https://palijbpajunqctnbzxkr.supabase.co",
  "sb_publishable_BtWQ6fefNoytmC-gTeFCYQ_uJnUXXhE", { auth: { persistSession: false } });

const $ = (id) => document.getElementById(id);
const say = (id, text) => $(id).textContent = text;
const toEmail = (name) => name + "@church.app";
const col = (name) => collection(db, "churches", churchId, name);
let churchId = null, stops = [], stopChurch = null, registering = false, registerMode = false;

function show(id) {
  ["loginBox", "lockBox", "appBox"].forEach((x) => $(x).classList.toggle("hidden", x !== id));
}
function stopData() {
  stops.forEach((stop) => stop());
  stops = [];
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
  const username = $("email").value.trim().toLowerCase();
  const password = $("password").value;
  const name = $("churchName").value.trim();
  if (!/^[a-z0-9._-]+$/.test(username) || password.length < 6 || (registerMode && !name)) {
    return say("message", "Jaza sehemu zote. Username bila nafasi, password herufi 6+.");
  }
  $("loginBtn").disabled = true;
  say("message", "");
  try {
    if (registerMode) await register(name, username, password);
    else await signInWithEmailAndPassword(auth, toEmail(username), password);
  } catch (error) {
    say("message", error.code === "auth/invalid-credential" ? "Username au password si sahihi."
      : error.code === "auth/email-already-in-use" ? "Username imeshatumika, chagua nyingine."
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
  document.querySelector('[data-page="Dashboard"]').click();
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
      say("userInfo", me.username + " (" + me.role + ")");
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
  document.querySelector('[data-page="Users"]').classList.toggle("hidden", me.role !== "admin");
  listen("choirs", (list) => {
    $("choirList").innerHTML = "";
    $("songChoir").innerHTML = "";
    $("songChoir").add(new Option("Chagua kwaya", ""));
    list.forEach((item) => {
      const c = item.data();
      addItem("choirList", c.name + (c.leader ? " (" + c.leader + ")" : ""));
      $("songChoir").add(new Option(c.name, item.id));
    });
  });
  listen("songs", (list) => {
    $("songList").innerHTML = "";
    list.docs.map((item) => item.data()).sort((a, b) => a.title.localeCompare(b.title))
      .forEach((song) => {
        const li = addItem("songList", song.title);
        li.dataset.url = song.url;
      });
    filterSongs();
  });
  if (me.role === "admin") {
    listen("users", (list) => {
      $("userList").innerHTML = "";
      list.forEach((item) => addItem("userList", item.data().username + " (" + item.data().role + ")"));
    });
  }
}

// KWAYA
$("addChoirBtn").addEventListener("click", async () => {
  const name = $("choirName").value.trim();
  const leader = $("choirLeader").value.trim();
  if (!name) return say("choirMsg", "Andika jina la kwaya.");
  try {
    await addDoc(col("choirs"), { name, leader, createdAt: serverTimestamp() });
    $("choirName").value = $("choirLeader").value = "";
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
  const failed = [];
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
      failed.push(title);
    }
  }
  $("songFile").value = "";
  say("songMsg", failed.length ? "Zimeshindikana: " + failed.join(", ") : "Nyimbo " + files.length + " zimepakiwa.");
  $("uploadBtn").disabled = false;
});

// AKAUNTI ZA IDARA
$("addUserBtn").addEventListener("click", async () => {
  const username = $("newUsername").value.trim().toLowerCase();
  const password = $("newPassword").value;
  if (!/^[a-z0-9._-]+$/.test(username) || password.length < 6) {
    return say("userMsg", "Username bila nafasi, password herufi 6+.");
  }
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
    say("userMsg", "Imeshindikana: " + error.code);
  }
  await signOut(creatorAuth);
});

// SEARCH NA PLAYER
function filterSongs() {
  const word = $("songSearch").value.trim().toLowerCase();
  $("songList").querySelectorAll("li").forEach((li) =>
    li.classList.toggle("hidden", !li.textContent.toLowerCase().includes(word)));
}
function play(li) {
  $("audio").src = $("audio").dataset.url = li.dataset.url;
  say("nowPlaying", li.textContent);
  $("player").classList.remove("hidden");
  $("songList").querySelectorAll("li").forEach((x) => x.classList.toggle("playing", x === li));
  $("audio").play().catch((e) => console.error(e));
}
function step(direction) {
  const songs = [...$("songList").querySelectorAll("li:not(.hidden)")];
  const current = songs.findIndex((li) => li.dataset.url === $("audio").dataset.url);
  if (songs[current + direction]) play(songs[current + direction]);
}
$("songSearch").addEventListener("input", filterSongs);
$("songList").addEventListener("click", (e) => e.target.closest("li") && play(e.target.closest("li")));
$("prevBtn").addEventListener("click", () => step(-1));
$("nextBtn").addEventListener("click", () => step(1));
$("audio").addEventListener("ended", () => step(1));

// MENU
$("deptBtn").addEventListener("click", () => $("deptMenu").classList.toggle("hidden"));
$("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
document.querySelector(".content").addEventListener("click", () => $("sidebar").classList.remove("open"));
$("logoutBtn").addEventListener("click", () => { $("sidebar").classList.remove("open"); signOut(auth); });
$("lockOut").addEventListener("click", () => signOut(auth));
document.querySelectorAll(".nav[data-page]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const page = btn.dataset.page;
    document.querySelectorAll(".nav").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    say("pageTitle", page);
    say("heading", page);
    $("songSection").classList.toggle("hidden", page !== "Sifa na Muziki");
    $("choirSection").classList.toggle("hidden", page !== "Sifa na Muziki");
    $("userSection").classList.toggle("hidden", page !== "Users");
    say("pageText", page === "Dashboard" ? "Karibu kwenye mfumo." : "");
    if (btn.id !== "deptBtn") $("sidebar").classList.remove("open");
  });
});

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, collection, doc, getDocs, addDoc, updateDoc, onSnapshot, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyClN3pWg3SgTprqPa85iNctP0uivu_N1_8",
  authDomain: "church-app-e2aca.firebaseapp.com",
  projectId: "church-app-e2aca",
  appId: "1:1089566385137:web:ee5b1ed58afe00730fda50"
}, "singer");
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache() });
const $ = (id) => document.getElementById(id);
const col = (name) => collection(db, "churches", churchId, name);
const words = { pending: "Linasubiri", yes: "Limekubaliwa", no: "Limekataliwa" };
let churchId = localStorage.getItem("singerChurch");
let me = null, stopSingers = null, stopMine = null;

const DAYS = ["Jumatatu", "Jumanne", "Jumatano", "Alhamisi", "Ijumaa", "Jumamosi", "Jumapili"];
const SHORT = ["J3", "J4", "J5", "Alh", "Ijm", "Jmos", "Jpili"];
const today = (new Date().getDay() + 6) % 7;
$("days").innerHTML = DAYS.map((d, i) =>
  `<label title="${d}"><input type="radio" name="day" value="${d}" ${i === today ? "checked" : ""}><span>${SHORT[i]}</span></label>`).join("");

const ready = () => $("loading").classList.add("hidden");
function toast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("on");
  setTimeout(() => $("toast").classList.remove("on"), 3500);
}
function fail(text) {
  ready();
  toast(text);
}
function el(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

async function loadChurches() {
  const list = await getDocs(collection(db, "churchDirectory"));
  $("church").innerHTML = "";
  $("church").add(new Option("Chagua kanisa", ""));
  list.docs.sort((a, b) => a.data().name.localeCompare(b.data().name))
    .forEach((d) => $("church").add(new Option(d.data().name, d.id)));
  $("info").textContent = "Karibu";
  $("churchBox").classList.remove("hidden");
  ready();
}

function start(uid) {
  if (stopSingers) stopSingers();
  if (stopMine) stopMine();
  stopMine = null;
  stopSingers = onSnapshot(col("singers"), (list) => {
    if (list.empty && list.metadata.fromCache) return;
    const found = list.docs.find((d) => d.data().uid === uid);
    me = found ? { id: found.id, name: found.data().name, uid } : null;

    // Jina limefutwa: sahau kanisa, anza upya
    if (!me && !list.metadata.fromCache && localStorage.getItem("singerChurch") === churchId) {
      localStorage.removeItem("singerChurch");
      return location.reload();
    }

    $("pickBox").classList.toggle("hidden", !!me);
    $("formBox").classList.toggle("hidden", !me);
    $("churchBox").classList.toggle("hidden", !!me || !$("church").options.length);
    $("info").textContent = me ? "Habari, " + me.name : "Chagua jina lako!";
    if (me) localStorage.setItem("singerChurch", churchId);
    $("pick").innerHTML = "";
    list.docs.filter((d) => !d.data().uid).forEach((d) => $("pick").add(new Option(d.data().name, d.id)));
    if (me && !stopMine) showMine(uid);
    ready();
  }, () => fail("Haipatikani kwa sasa. Wasiliana na kiongozi."));
}

function showMine(uid) {
  stopMine = onSnapshot(query(col("requests"), where("uid", "==", uid)), { includeMetadataChanges: true }, (list) => {
    const time = (d) => d.data().createdAt?.toMillis() || Date.now();
    $("mine").innerHTML = "";
    const own = list.docs.filter((d) => d.data().singerId === me?.id).sort((a, b) => time(b) - time(a));
    own.forEach((d) => {
      const r = d.data();
      const waiting = d.metadata.hasPendingWrites;
      const li = el("li", "");
      const row = el("div", "", "row");
      row.append(el("span", r.day + " · " + r.type),
        el("span", waiting ? "Halijatumwa bado" : words[r.status], "badge " + (waiting ? "offline" : r.status)));
      li.append(row, el("p", r.reason));
      if (r.comment) li.append(el("em", "Kiongozi: " + r.comment));
      $("mine").append(li);
    });
    if (!own.length) $("mine").append(el("li", "Bado hujatuma ombi lolote.", "empty"));
  });
}

$("church").onchange = () => {
  if (!$("church").value) return;
  churchId = $("church").value;
  start(auth.currentUser.uid);
};
$("pickBtn").onclick = () => {
  if (!$("pick").value) return toast("Jina lako halipo? Mwambie kiongozi.");
  updateDoc(doc(col("singers"), $("pick").value), { uid: auth.currentUser.uid })
    .catch(() => toast("Imeshindikana. Jaribu tena."));
};
$("sendBtn").onclick = () => {
  const reason = $("reason").value.trim();
  if (!reason || !me) return toast("Andika sababu kwanza.");
  addDoc(col("requests"), {
    singerId: me.id, name: me.name, uid: me.uid,
    day: document.querySelector("[name=day]:checked").value,
    type: document.querySelector("[name=type]:checked").value,
    reason, status: "pending", comment: "", createdAt: serverTimestamp()
  }).catch(() => toast("Ombi halikutumwa. Wasiliana na kiongozi."));
  $("reason").value = "";
  toast(navigator.onLine ? "Ombi limetumwa" : "Limehifadhiwa, litatumwa internet ikirudi");
};
$("change").onclick = () => {
  localStorage.removeItem("singerChurch");
  location.reload();
};
$("leader").onclick = () => location.href = "index.html";

onAuthStateChanged(auth, (user) => {
  if (!user) return signInAnonymously(auth).catch(() => fail("Washa internet mara ya kwanza."));
  if (churchId) start(user.uid);
  else loadChurches().catch(() => fail("Washa internet kisha jaribu tena."));
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

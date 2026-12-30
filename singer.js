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
let churchId = localStorage.getItem("singerChurch");
const col = (name) => collection(db, "churches", churchId, name);
const words = { pending: "⏳ Linasubiri", yes: "✅ Limekubaliwa", no: "❌ Limekataliwa" };
let me = null, stopSingers = null, stopMine = null;

async function loadChurches() {
  $("info").textContent = "Chagua kanisa lako.";
  $("churchBox").classList.remove("hidden");
  const list = await getDocs(collection(db, "churchDirectory"));
  $("church").innerHTML = "";
  $("church").add(new Option("Chagua kanisa", ""));
  list.docs.sort((a, b) => a.data().name.localeCompare(b.data().name))
    .forEach((d) => $("church").add(new Option(d.data().name, d.id)));
}
function start(uid) {
  if (stopSingers) stopSingers();
  if (stopMine) stopMine();
  stopMine = null;
  stopSingers = onSnapshot(col("singers"), (list) => {
    const found = list.docs.find((d) => d.data().uid === uid);
    me = found ? { id: found.id, name: found.data().name, uid } : null;
    $("pickBox").classList.toggle("hidden", !!me);
    $("formBox").classList.toggle("hidden", !me);
    $("info").textContent = me ? "Karibu, " + me.name : "Chagua jina lako (mara moja tu).";
    if (me) localStorage.setItem("singerChurch", churchId);
    $("pick").innerHTML = "";
    list.docs.filter((d) => !d.data().uid).forEach((d) => $("pick").add(new Option(d.data().name, d.id)));
    if (me && !stopMine) showMine(uid);
  }, () => $("info").textContent = "Haipatikani kwa sasa. Wasiliana na kiongozi.");
}
function showMine(uid) {
  stopMine = onSnapshot(query(col("requests"), where("uid", "==", uid)), { includeMetadataChanges: true }, (list) => {
    $("mine").innerHTML = "";
    list.docs.forEach((d) => {
      const r = d.data();
      const li = document.createElement("li");
      li.textContent = r.day + ", " + r.type + ": " + r.reason + " | " +
        (d.metadata.hasPendingWrites ? "📵 Halijatumwa bado" : words[r.status]) + (r.comment ? " (" + r.comment + ")" : "");
      $("mine").append(li);
    });
  });
}
$("church").onchange = () => {
  if (!$("church").value) return;
  churchId = $("church").value;
  start(auth.currentUser.uid);
};
$("pickBtn").onclick = () => {
  if (!$("pick").value) return;
  updateDoc(doc(col("singers"), $("pick").value), { uid: auth.currentUser.uid })
    .catch((e) => alert("Imeshindikana: " + e.code));
};
$("sendBtn").onclick = () => {
  const reason = $("reason").value.trim();
  if (!reason || !me) return alert("Andika sababu.");
  addDoc(col("requests"), {
    singerId: me.id, name: me.name, uid: me.uid, day: $("day").value, type: $("type").value,
    reason, status: "pending", comment: "", createdAt: serverTimestamp()
  }).catch((e) => alert("Imeshindikana: " + e.code));
  $("reason").value = "";
};
$("change").onclick = () => {
  localStorage.removeItem("singerChurch");
  location.reload();
};
$("leader").onclick = () => location.href = "index.html";

onAuthStateChanged(auth, (user) => {
  if (!user) return signInAnonymously(auth).catch(() => $("info").textContent = "Washa internet mara ya kwanza.");
  if (churchId) start(user.uid);
  else loadChurches().catch(() => $("info").textContent = "Washa internet kisha jaribu tena.");
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, collection, doc, addDoc, updateDoc, onSnapshot, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

// Jina "singer" linazuia kuingiliana na login ya kiongozi
const app = initializeApp({
  apiKey: "AIzaSyClN3pWg3SgTprqPa85iNctP0uivu_N1_8",
  authDomain: "church-app-e2aca.firebaseapp.com",
  projectId: "church-app-e2aca",
  appId: "1:1089566385137:web:ee5b1ed58afe00730fda50"
}, "singer");
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache() });
const $ = (id) => document.getElementById(id);
const churchId = new URLSearchParams(location.search).get("k") || localStorage.getItem("singerChurch");
const col = (name) => collection(db, "churches", churchId, name);
const words = { pending: "⏳ Linasubiri", yes: "✅ Limekubaliwa", no: "❌ Limekataliwa" };
let me = null, stopMine = null;

function start(uid) {
  onSnapshot(col("singers"), (list) => {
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
$("leader").onclick = () => {
  localStorage.removeItem("singerChurch");
  location.href = "index.html";
};

if (!churchId) $("info").textContent = "Fungua link uliyotumiwa na kiongozi.";
else onAuthStateChanged(auth, (user) => {
  if (user) start(user.uid);
  else signInAnonymously(auth).catch(() => $("info").textContent = "Washa internet mara ya kwanza.");
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

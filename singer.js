import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, getDocs, addDoc, updateDoc, onSnapshot, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyClN3pWg3SgTprqPa85iNctP0uivu_N1_8",
  authDomain: "church-app-e2aca.firebaseapp.com",
  projectId: "church-app-e2aca",
  storageBucket: "church-app-e2aca.firebasestorage.app",
  messagingSenderId: "1089566385137",
  appId: "1:1089566385137:web:ee5b1ed58afe00730fda50"
};

const app = getApps().find((a) => a.name === "singer") || initializeApp(firebaseConfig, "singer");
const auth = getAuth(app);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

const $ = (id) => document.getElementById(id);
let churchId = localStorage.getItem("singerChurch");
const col = (name) => collection(db, "churches", churchId, name);
const words = { pending: "⏳ Linasubiri", yes: "✅ Limekubaliwa", no: "❌ Limekataliwa" };
let me = null, stopSingers = null, stopMine = null;

function stopListeners() {
  if (stopSingers) { stopSingers(); stopSingers = null; }
  if (stopMine) { stopMine(); stopMine = null; }
}

async function loadChurches() {
  stopListeners();
  $("pickBox").classList.add("hidden");
  $("formBox").classList.add("hidden");
  $("info").textContent = "Chagua kanisa lako.";
  $("churchBox").classList.remove("hidden");

  try {
    const list = await getDocs(collection(db, "churchDirectory"));
    const sel = $("church");
    sel.innerHTML = "";
    sel.add(new Option("Chagua kanisa", ""));
    list.docs
      .sort((a, b) => (a.data().name || "").localeCompare(b.data().name || ""))
      .forEach((d) => sel.add(new Option(d.data().name || d.id, d.id)));
    if (!list.size) $("info").textContent = "Hakuna kanisa lililoorodheshwa bado.";
  } catch (e) {
    console.error("loadChurches:", e);
    $("info").textContent = "Imeshindwa kupakia makanisa. Jaribu tena.";
  }
}

function start(uid) {
  stopListeners();
  $("churchBox").classList.add("hidden");

  stopSingers = onSnapshot(col("singers"), (list) => {
    const found = list.docs.find((d) => d.data().uid === uid);
    me = found ? { id: found.id, name: found.data().name, uid } : null;

    $("pickBox").classList.toggle("hidden", !!me);
    $("formBox").classList.toggle("hidden", !me);
    $("info").textContent = me ? "Karibu, " + me.name : "Chagua jina lako (mara moja tu).";

    if (me) localStorage.setItem("singerChurch", churchId);

    $("pick").innerHTML = "";
    $("pick").add(new Option("Chagua jina lako", ""));
    list.docs
      .filter((d) => !d.data().uid)
      .sort((a, b) => (a.data().name || "").localeCompare(b.data().name || ""))
      .forEach((d) => $("pick").add(new Option(d.data().name, d.id)));

    if (me && !stopMine) showMine(uid);
  }, (e) => {
    console.error("start:", e);
    localStorage.removeItem("singerChurch");
    churchId = null;
    loadChurches();
  });
}

function showMine(uid) {
  if (stopMine) stopMine();
  stopMine = onSnapshot(
    query(col("requests"), where("uid", "==", uid)),
    { includeMetadataChanges: true },
    (list) => {
      $("mine").innerHTML = "";
      list.docs.forEach((d) => {
        const r = d.data();
        const li = document.createElement("li");
        const statusText = d.metadata.hasPendingWrites ? "📵 Halijatumwa bado" : (words[r.status] || r.status);
        li.textContent = r.day + ", " + r.type + ": " + r.reason + " | " + statusText + (r.comment ? " (" + r.comment + ")" : "");
        $("mine").append(li);
      });
    },
    (e) => console.error("showMine:", e)
  );
}

$("church").onchange = () => {
  if (!$("church").value) return;
  churchId = $("church").value;
  if (auth.currentUser) start(auth.currentUser.uid);
};

$("pickBtn").onclick = () => {
  const singerId = $("pick").value;
  if (!singerId || !auth.currentUser) return;
  updateDoc(doc(col("singers"), singerId), { uid: auth.currentUser.uid })
    .catch((e) => alert("Imeshindikana: " + e.code));
};

$("sendBtn").onclick = () => {
  const reason = $("reason").value.trim();
  if (!reason || !me || !auth.currentUser) return alert("Andika sababu.");
  addDoc(col("requests"), {
    singerId: me.id,
    name: me.name,
    uid: me.uid,
    day: $("day").value,
    type: $("type").value,
    reason,
    status: "pending",
    comment: "",
    createdAt: serverTimestamp()
  }).catch((e) => alert("Imeshindikana: " + e.code));
  $("reason").value = "";
};

$("change").onclick = () => {
  localStorage.removeItem("singerChurch");
  churchId = null;
  me = null;
  loadChurches();
};

$("leader").onclick = () => { location.href = "index.html"; };

onAuthStateChanged(auth, (user) => {
  if (!user) {
    signInAnonymously(auth).catch(() => $("info").textContent = "Washa internet mara ya kwanza.");
    return;
  }
  if (churchId) start(user.uid);
  else loadChurches();
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

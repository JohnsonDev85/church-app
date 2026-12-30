import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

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
const words = { pending: "⏳ Linasubiri", yes: "✅ Limekubaliwa", no: "❌ Limekataliwa" };

let churchId = localStorage.getItem("singerChurch");
let savedSingerId = churchId ? localStorage.getItem("singerId_" + churchId) : null;
let me = null;
let stopSingers = null;
let stopMine = null;

const col = (name) => collection(db, "churches", churchId, name);

function stopListeners() {
  if (stopSingers) { stopSingers(); stopSingers = null; }
  if (stopMine) { stopMine(); stopMine = null; }
}

function clearSingerSession() {
  if (churchId) localStorage.removeItem("singerId_" + churchId);
  localStorage.removeItem("singerChurch");
  churchId = null;
  savedSingerId = null;
  me = null;
  $("mine").innerHTML = "";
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
  savedSingerId = localStorage.getItem("singerId_" + churchId);

  stopSingers = onSnapshot(col("singers"), (list) => {
    const bySavedId = savedSingerId ? list.docs.find((d) => d.id === savedSingerId) : null;
    const byUid = list.docs.find((d) => d.data().uid === uid);

    // Kipaumbele ni singerId aliyehifadhiwa kwenye kifaa hiki kwa kanisa hili
    const found = (bySavedId && (!bySavedId.data().uid || bySavedId.data().uid === uid))
      ? bySavedId
      : byUid;

    me = found ? { id: found.id, name: found.data().name, uid: found.data().uid || uid } : null;

    if (me) {
      localStorage.setItem("singerChurch", churchId);
      localStorage.setItem("singerId_" + churchId, me.id);
    } else if (churchId) {
      localStorage.removeItem("singerId_" + churchId);
    }

    $("pickBox").classList.toggle("hidden", !!me);
    $("formBox").classList.toggle("hidden", !me);
    $("info").textContent = me ? "Karibu, " + me.name : "Chagua jina lako (mara moja tu).";

    const pick = $("pick");
    pick.innerHTML = "";
    pick.add(new Option("Chagua jina lako", ""));
    list.docs
      .filter((d) => !d.data().uid || d.data().uid === uid)
      .sort((a, b) => (a.data().name || "").localeCompare(b.data().name || ""))
      .forEach((d) => pick.add(new Option(d.data().name, d.id)));

    if (me) {
      showMine(uid, me.id);
    } else {
      if (stopMine) { stopMine(); stopMine = null; }
      $("mine").innerHTML = "";
    }
  }, (e) => {
    console.error("start:", e);
    clearSingerSession();
    loadChurches();
  });
}

function showMine(uid, singerId) {
  if (stopMine) stopMine();
  const q = query(
    col("requests"),
    where("uid", "==", uid),
    where("singerId", "==", singerId)
  );

  stopMine = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (list) => {
      $("mine").innerHTML = "";
      const docs = list.docs
        .filter((d) => d.data().singerId === singerId)
        .sort((a, b) => (b.data().createdAt?.toMillis() || 0) - (a.data().createdAt?.toMillis() || 0));

      docs.forEach((d) => {
        const r = d.data();
        const li = document.createElement("li");
        const statusText = d.metadata.hasPendingWrites ? "📵 Halijatumwa bado" : (words[r.status] || r.status);
        li.textContent = `${r.day}, ${r.type}: ${r.reason} | ${statusText}${r.comment ? " (" + r.comment + ")" : ""}`;
        $("mine").append(li);
      });

      if (!docs.length) {
        const li = document.createElement("li");
        li.textContent = "Huna maombi ya ruhusa bado.";
        $("mine").append(li);
      }
    },
    (e) => console.error("showMine:", e)
  );
}

$("church").onchange = () => {
  const val = $("church").value;
  if (!val) return;
  churchId = val;
  savedSingerId = localStorage.getItem("singerId_" + churchId);
  me = null;
  if (auth.currentUser) start(auth.currentUser.uid);
};

$("pickBtn").onclick = async () => {
  const singerId = $("pick").value;
  const user = auth.currentUser;
  if (!singerId || !user) return;

  try {
    const chosenDoc = doc(col("singers"), singerId);
    await updateDoc(chosenDoc, { uid: user.uid });
    localStorage.setItem("singerChurch", churchId);
    localStorage.setItem("singerId_" + churchId, singerId);
    start(user.uid);
  } catch (e) {
    alert("Imeshindikana: " + e.code);
  }
};

$("sendBtn").onclick = async () => {
  const reason = $("reason").value.trim();
  const user = auth.currentUser;
  if (!reason || !me || !user) return alert("Andika sababu.");

  try {
    await addDoc(col("requests"), {
      singerId: me.id,
      name: me.name,
      uid: user.uid,
      day: $("day").value,
      type: $("type").value,
      reason,
      status: "pending",
      comment: "",
      createdAt: serverTimestamp()
    });
    $("reason").value = "";
  } catch (e) {
    alert("Imeshindikana: " + e.code);
  }
};

$("change").onclick = () => {
  clearSingerSession();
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

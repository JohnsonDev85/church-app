import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, collection, addDoc, updateDoc,
  onSnapshot, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyClN3pWg3SgTprqPa85iNctP0uivu_N1_8",
  authDomain: "church-app-e2aca.firebaseapp.com",
  projectId: "church-app-e2aca",
  storageBucket: "church-app-e2aca.firebasestorage.app",
  messagingSenderId: "1089566385137",
  appId: "1:1089566385137:web:ee5b1ed58afe00730fda50"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);

const DAYS = ["Jumatatu", "Jumanne", "Jumatano", "Alhamisi", "Ijumaa", "Jumamosi", "Jumapili"];
const STATUS = {
  pending: { label: "Linasubiri", cls: "pending" },
  yes: { label: "Limekubaliwa", cls: "yes" },
  no: { label: "Limekataliwa", cls: "no" }
};

let churchId = null;
let singer = null;
let stopRequests = null;

function toast(msg) {
  const el = $("toast");
  if (!el) return alert(msg);
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("on"), 3200);
}

function show(sectionId) {
  ["loading", "churchBox", "pickBox", "formBox"].forEach((id) => {
    $(id)?.classList.toggle("hidden", id !== sectionId);
  });
}

function renderDays() {
  const box = $("days");
  if (!box) return;
  box.innerHTML = "";
  DAYS.forEach((day, i) => {
    const lbl = document.createElement("label");
    lbl.innerHTML = `<input type="radio" name="day" value="${day}" ${i === 0 ? "checked" : ""}><span>${day.slice(0, 3)}</span>`;
    box.append(lbl);
  });
}

async function loadChurches() {
  const sel = $("church");
  sel.innerHTML = `<option value="">-- Chagua kanisa --</option>`;
  const snap = await getDocs(collection(db, "churchDirectory"));
  snap.forEach((d) => {
    const opt = document.createElement("option");
    opt.value = d.id;
    opt.textContent = d.data().name || d.id;
    sel.append(opt);
  });
  show("churchBox");
}

async function loadSingers(cid) {
  const sel = $("pick");
  sel.innerHTML = `<option value="">-- Chagua jina lako --</option>`;
  const snap = await getDocs(collection(db, "churches", cid, "singers"));
  const docs = [...snap.docs].sort((a, b) =>
    String(a.data().name || "").localeCompare(String(b.data().name || ""))
  );
  docs.forEach((d) => {
    const opt = document.createElement("option");
    opt.value = d.id;
    opt.textContent = d.data().name || d.id;
    opt.dataset.claimed = d.data().uid ? "1" : "0";
    sel.append(opt);
  });
  show("pickBox");
}

function listenMyRequests(cid, uid) {
  if (stopRequests) stopRequests();
  const q = query(
    collection(db, "churches", cid, "requests"),
    where("uid", "==", uid)
  );
  stopRequests = onSnapshot(
    q,
    (snap) => {
      const list = $("mine");
      list.innerHTML = "";
      const docs = [...snap.docs].sort(
        (a, b) => (b.data().createdAt?.toMillis() || 0) - (a.data().createdAt?.toMillis() || 0)
      );
      if (!docs.length) {
        list.innerHTML = `<li class="empty">Hakuna maombi bado.</li>`;
        return;
      }
      docs.forEach((d) => {
        const r = d.data();
        const st = STATUS[r.status] || { label: r.status || "Offline", cls: "offline" };
        const li = document.createElement("li");
        li.innerHTML = `
          <div class="row">
            <span>${r.type || "Ombi"} · ${r.day || ""}</span>
            <span class="badge ${st.cls}">${st.label}</span>
          </div>
          <p>${r.reason || ""}</p>
          ${r.comment ? `<em>Maoni: ${r.comment}</em>` : ""}
        `;
        list.append(li);
      });
    },
    (err) => {
      console.error(err);
      toast("Imeshindikana kupakia maombi: " + (err.code || err.message));
    }
  );
}

renderDays();

$("leader")?.addEventListener("click", () => {
  if (history.length > 1) history.back();
  else window.location.href = "index.html";
});

$("church")?.addEventListener("change", async (e) => {
  churchId = e.target.value;
  if (!churchId) return;
  show("loading");
  try {
    await loadSingers(churchId);
  } catch (err) {
    console.error(err);
    toast("Imeshindikana kupakia waimbaji: " + (err.code || err.message));
    show("churchBox");
  }
});

$("pickBtn")?.addEventListener("click", async () => {
  const uid = auth.currentUser?.uid;
  if (!uid) return toast("Subiri kuingia...");
  const sel = $("pick");
  const id = sel.value;
  if (!id) return toast("Tafadhali chagua jina lako.");

  const opt = sel.options[sel.selectedIndex];
  const name = opt.textContent;
  const singerRef = doc(db, "churches", churchId, "singers", id);

  try {
    const snap = await getDoc(singerRef);
    if (!snap.exists()) return toast("Jina halipo.");
    const data = snap.data();
    if (!data.uid) {
      await updateDoc(singerRef, { uid });
    } else if (data.uid !== uid) {
      return toast("Jina hili tayari limeshachukuliwa na kifaa kingine.");
    }

    singer = { id, name };
    localStorage.setItem(`pw_singer_${churchId}`, JSON.stringify(singer));
    $("info").textContent = singer.name;
    show("formBox");
    listenMyRequests(churchId, uid);
  } catch (err) {
    console.error(err);
    toast("Imeshindikana kuthibitisha jina: " + (err.code || err.message));
  }
});

$("sendBtn")?.addEventListener("click", async () => {
  const uid = auth.currentUser?.uid;
  if (!churchId || !singer || !uid) return toast("Chagua kanisa na jina kwanza.");
  const day = document.querySelector('input[name="day"]:checked')?.value || "";
  const type = document.querySelector('input[name="type"]:checked')?.value || "Sitakuja";
  const reason = $("reason").value.trim();
  if (!reason) return toast("Andika sababu fupi.");

  try {
    await addDoc(collection(db, "churches", churchId, "requests"), {
      churchId,
      singerId: singer.id,
      name: singer.name,
      day,
      type,
      reason,
      status: "pending",
      comment: "",
      uid,
      createdAt: serverTimestamp()
    });
    $("reason").value = "";
    toast("Ombi limetumwa.");
  } catch (e) {
    console.error(e);
    toast("Imeshindikana kutuma: " + (e.code || e.message));
  }
});

onAuthStateChanged(auth, async (user) => {
  if (stopRequests) stopRequests();
  show("loading");

  if (!user) {
    try {
      await signInAnonymously(auth);
    } catch (e) {
      console.error(e);
      toast("Imeshindikana kuanza anonymous session: " + (e.code || e.message));
    }
    return;
  }

  try {
    const link = await getDoc(doc(db, "userChurches", user.uid));
    churchId = link.exists() ? link.data().churchId : null;

    if (!churchId) {
      await loadChurches();
      return;
    }

    const saved = localStorage.getItem(`pw_singer_${churchId}`);
    if (saved) {
      singer = JSON.parse(saved);
      $("info").textContent = singer.name;
      show("formBox");
      listenMyRequests(churchId, user.uid);
    } else {
      await loadSingers(churchId);
    }
  } catch (e) {
    console.error(e);
    toast("Tatizo la kupakia: " + (e.code || e.message));
    await loadChurches().catch(() => {});
  }
});

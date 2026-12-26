import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword, deleteUser, setPersistence, inMemoryPersistence }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, onSnapshot, serverTimestamp }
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
const supabase = createClient(
  "https://palijbpajunqctnbzxkr.supabase.co",
  "sb_publishable_BtWQ6fefNoytmC-gTeFCYQ_uJnUXXhE",
  { auth: { persistSession: false } }
);
const usersRef = collection(db, "churches", "church001", "users");
const choirsRef = collection(db, "churches", "church001", "choirs");
const songsRef = collection(db, "churches", "church001", "songs");
const $ = (id) => document.getElementById(id);
let stops = [];

const listen = (ref, draw) => stops.push(onSnapshot(ref, draw, (e) => console.error(e)));

function addItem(listId, text) {
  const li = document.createElement("li");
  li.textContent = text;
  $(listId).appendChild(li);
  return li;
}

// LOGIN
$("loginBtn").addEventListener("click", async () => {
  const username = $("email").value.trim().toLowerCase();
  const password = $("password").value;
  if (!username || !password) return $("message").textContent = "Jaza username na password.";
  const email = username.includes("@") ? username : username + "@church.app";
  $("loginBtn").disabled = true;
  $("message").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    $("message").textContent = error.code === "auth/invalid-credential"
      ? "Username au password si sahihi." : "Imeshindikana: " + error.code;
  }
  $("loginBtn").disabled = false;
});

onAuthStateChanged(auth, async (user) => {
  stops.forEach((stop) => stop());
  stops = [];
  ["choirList", "songList", "songChoir", "userList"].forEach((id) => $(id).innerHTML = "");
  document.querySelector('[data-page="Dashboard"]').click();

  if (!user) {
    $("audio").pause();
    $("player").classList.add("hidden");
    $("appBox").classList.add("hidden");
    $("loginBox").classList.remove("hidden");
    return;
  }

  try {
    const snap = await getDoc(doc(usersRef, user.uid));
    if (!snap.exists()) {
      $("message").textContent = "Akaunti hii haijasajiliwa.";
      return signOut(auth);
    }
    const data = snap.data();
    $("userInfo").textContent = data.username + " (" + data.role + ")";
    $("password").value = "";
    $("loginBox").classList.add("hidden");
    $("appBox").classList.remove("hidden");
    document.querySelector('[data-page="Users"]').classList.toggle("hidden", data.role !== "admin");

    listen(choirsRef, (list) => {
      const selected = $("songChoir").value;
      $("choirList").innerHTML = "";
      $("songChoir").innerHTML = "";
      $("songChoir").add(new Option("Chagua kwaya", ""));
      list.forEach((item) => {
        const c = item.data();
        addItem("choirList", c.name + (c.leader ? " (" + c.leader + ")" : ""));
        $("songChoir").add(new Option(c.name, item.id));
      });
      $("songChoir").value = selected;
    });

    listen(songsRef, (list) => {
      $("songList").innerHTML = "";
      list.docs.map((item) => item.data())
        .sort((a, b) => a.title.localeCompare(b.title))
        .forEach((song) => {
          const li = addItem("songList", song.title);
          li.dataset.url = song.url;
          li.classList.toggle("playing", song.url === $("audio").dataset.url);
        });
      filterSongs();
    });

    if (data.role === "admin") {
      listen(usersRef, (list) => {
        $("userList").innerHTML = "";
        list.forEach((item) => addItem("userList", item.data().username + " (" + item.data().role + ")"));
      });
    }
  } catch (error) {
    console.error(error);
    $("message").textContent = "Imeshindikana: " + error.code;
  }
});

// SAJILI KWAYA
$("addChoirBtn").addEventListener("click", async () => {
  const name = $("choirName").value.trim();
  const leader = $("choirLeader").value.trim();
  if (!name) return $("choirMsg").textContent = "Andika jina la kwaya.";
  $("addChoirBtn").disabled = true;
  try {
    await addDoc(choirsRef, { name, leader, createdAt: serverTimestamp() });
    $("choirName").value = "";
    $("choirLeader").value = "";
    $("choirMsg").textContent = "Kwaya imesajiliwa.";
  } catch (error) {
    $("choirMsg").textContent = "Imeshindikana: " + error.code;
  }
  $("addChoirBtn").disabled = false;
});

// UPLOAD WIMBO
$("uploadBtn").addEventListener("click", async () => {
  const choirId = $("songChoir").value;
  const files = [...$("songFile").files];
  if (!choirId || !files.length) return $("songMsg").textContent = "Chagua kwaya na nyimbo.";
  $("uploadBtn").disabled = true;
  const failed = [];

  for (const [i, file] of files.entries()) {
    $("songMsg").textContent = "Inapakia " + (i + 1) + " kati ya " + files.length + "...";
    const title = file.name.replace(/\.[^/.]+$/, "");
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error("Kubwa kuliko MB 20");
      const path = "church001/" + choirId + "/" + Date.now() + "." + file.name.split(".").pop().toLowerCase();
      const { error } = await supabase.storage.from("songs").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const url = supabase.storage.from("songs").getPublicUrl(path).data.publicUrl;
      await addDoc(songsRef, { title, choirId, url, path, createdAt: serverTimestamp() });
    } catch (error) {
      console.error(error);
      failed.push(title);
    }
  }

  $("songFile").value = "";
  $("songMsg").textContent = failed.length
    ? "Zimeshindikana: " + failed.join(", ") : "Nyimbo " + files.length + " zimepakiwa.";
  $("uploadBtn").disabled = false;
});

// SEARCH
function filterSongs() {
  const word = $("songSearch").value.trim().toLowerCase();
  $("songList").querySelectorAll("li").forEach((li) => {
    li.classList.toggle("hidden", !li.textContent.toLowerCase().includes(word));
  });
}
$("songSearch").addEventListener("input", filterSongs);

// PLAYER
function play(li) {
  $("audio").src = li.dataset.url;
  $("audio").dataset.url = li.dataset.url;
  $("nowPlaying").textContent = li.textContent;
  $("player").classList.remove("hidden");
  $("songList").querySelectorAll("li").forEach((x) => x.classList.toggle("playing", x === li));
  $("audio").play().catch((e) => console.error(e));
}
function step(direction) {
  const songs = [...$("songList").querySelectorAll("li:not(.hidden)")];
  const current = songs.findIndex((li) => li.dataset.url === $("audio").dataset.url);
  if (songs[current + direction]) play(songs[current + direction]);
}
$("songList").addEventListener("click", (e) => {
  const li = e.target.closest("li");
  if (li) play(li);
});
$("prevBtn").addEventListener("click", () => step(-1));
$("nextBtn").addEventListener("click", () => step(1));
$("audio").addEventListener("ended", () => step(1));

// AKAUNTI ZA IDARA
$("addUserBtn").addEventListener("click", async () => {
  const username = $("newUsername").value.trim().toLowerCase();
  const password = $("newPassword").value;
  if (!/^[a-z0-9._-]+$/.test(username) || password.length < 6) {
    return $("userMsg").textContent = "Username bila nafasi, password angalau herufi 6.";
  }
  let created = null;
  try {
    await setPersistence(creatorAuth, inMemoryPersistence);
    created = (await createUserWithEmailAndPassword(creatorAuth, username + "@church.app", password)).user;
    await setDoc(doc(usersRef, created.uid), { username, role: "music" });
    $("newUsername").value = "";
    $("newPassword").value = "";
    $("userMsg").textContent = "Akaunti imetengenezwa.";
  } catch (error) {
    if (created) await deleteUser(created);
    $("userMsg").textContent = "Imeshindikana: " + error.code;
  }
  await signOut(creatorAuth);
});

// MENU
$("deptBtn").addEventListener("click", () => $("deptMenu").classList.toggle("hidden"));
$("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
document.querySelector(".content").addEventListener("click", () => $("sidebar").classList.remove("open"));
$("logoutBtn").addEventListener("click", () => {
  $("sidebar").classList.remove("open");
  signOut(auth);
});

document.querySelectorAll(".nav[data-page]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const page = btn.dataset.page;
    const isMusic = page === "Sifa na Muziki";
    document.querySelectorAll(".nav").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    $("pageTitle").textContent = page;
    $("heading").textContent = page;
    $("songSection").classList.toggle("hidden", !isMusic);
    $("choirSection").classList.toggle("hidden", !isMusic);
    $("userSection").classList.toggle("hidden", page !== "Users");
    $("pageText").textContent = page === "Dashboard" ? "Karibu kwenye mfumo." : "";
    if (btn.id !== "deptBtn") $("sidebar").classList.remove("open");
  });
});

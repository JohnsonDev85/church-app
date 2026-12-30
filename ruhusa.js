import { getApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, addDoc, updateDoc, deleteDoc, deleteField, onSnapshot }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const db = getFirestore(getApp());
const $ = (id) => document.getElementById(id);
const col = (name) => collection(db, "churches", churchId, name);
const failed = (e) => alert("Imeshindikana: " + e.code);
const words = { pending: "Linasubiri", yes: "Limekubaliwa", no: "Limekataliwa" };
let churchId = null, stops = [];

function row(listId, text, buttons) {
  const li = document.createElement("li");
  const span = document.createElement("span");
  span.textContent = text;
  li.append(span);
  buttons.forEach(([label, style, action]) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.className = style;
    b.onclick = action;
    li.append(b);
  });
  $(listId).append(li);
}
function answer(ref, status) {
  const comment = prompt("Maoni (si lazima):", "");
  if (comment !== null) updateDoc(ref, { status, comment }).catch(failed);
}

onAuthStateChanged(getAuth(getApp()), async (user) => {
  stops.forEach((stop) => stop());
  stops = [];
  $("singerList").innerHTML = $("requestList").innerHTML = "";
  $("singerSection").classList.add("hidden");
  $("requestSection").classList.add("hidden");
  if (!user) return;
  const link = await getDoc(doc(db, "userChurches", user.uid));
  if (!link.exists()) return;
  churchId = link.data().churchId;
  const me = await getDoc(doc(col("users"), user.uid));
  const role = me.data()?.role;
if (role !== "admin" && role !== "music") return;

  // Kanisa lionekane kwenye dropdown ya waimbaji
  const church = await getDoc(doc(db, "churches", churchId));
  setDoc(doc(db, "churchDirectory", churchId), { name: church.data().name }).catch((e) => console.error(e));

  stops.push(onSnapshot(col("singers"), (list) => {
    $("singerList").innerHTML = "";
    [...list.docs].sort((a, b) => a.data().name.localeCompare(b.data().name)).forEach((d) => {
      const s = d.data();
      const buttons = [["Delete", "del", () => confirm("Delete " + s.name + "?") && deleteDoc(d.ref).catch(failed)]];
      if (s.uid) buttons.unshift(["Fungua simu", "ok", () => updateDoc(d.ref, { uid: deleteField() }).catch(failed)]);
      row("singerList", s.name + (s.uid ? " ✓" : ""), buttons);
    });
  }));

  stops.push(onSnapshot(col("requests"), (list) => {
    $("requestList").innerHTML = "";
    const time = (d) => d.data().createdAt?.toMillis() || 0;
    [...list.docs].sort((a, b) => time(b) - time(a)).forEach((d) => {
      const r = d.data();
      row("requestList", r.name + ": " + r.type + ", " + r.day + ". " + r.reason + " (" + words[r.status] + ")", [
        ["Kubali", "ok", () => answer(d.ref, "yes")],
        ["Kataa", "del", () => answer(d.ref, "no")],
        ["WhatsApp", "ok", () => window.open("https://wa.me/?text=" + encodeURIComponent(
          r.name + ", ombi lako la " + r.day + ": " + words[r.status] + ". " + (r.comment || "")))],
        ["Delete", "del", () => confirm("Delete ombi hili?") && deleteDoc(d.ref).catch(failed)]
      ]);
    });
    if (!list.size) row("requestList", "Hakuna maombi.", []);
  }));
});

document.querySelectorAll(".nav[data-page]").forEach((b) => b.addEventListener("click", () => {
  $("singerSection").classList.toggle("hidden", b.dataset.page !== "Waimbaji");
  $("requestSection").classList.toggle("hidden", b.dataset.page !== "Ruhusa");
}));
$("addSingerBtn").onclick = () => {
  const name = $("singerName").value.trim();
  if (!name) return;
  addDoc(col("singers"), { name }).catch(failed);
  $("singerName").value = "";
};

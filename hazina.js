import { getApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, deleteUser, signOut, setPersistence, inMemoryPersistence }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, updateDoc, onSnapshot, writeBatch }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const app = getApp();
const db = getFirestore(app);
const $ = id => document.getElementById(id);
const money = n => "TZS " + n.toLocaleString("en-US");
const content = document.querySelector(".content");
let churchId = null, stops = [], people = [], payments = [], tab = "Zinasubiri", thanks = null;

// Menu, ukurasa na mtindo
$("logoutBtn").insertAdjacentHTML("beforebegin",
  '<div data-role="treasurer" class="hidden"><button class="nav" id="hazinaBtn">Michango ya Ujenzi</button></div>');
content.insertAdjacentHTML("beforeend", '<section class="box hidden" id="hazinaSection"></section>');
document.head.insertAdjacentHTML("beforeend", `<style>
  .content.hazina > section:not(#hazinaSection){display:none!important}
  #hazinaSection button, #hazinaSection a{display:inline-block;margin:6px 6px 0 0;padding:10px 14px;border:0;border-radius:10px;background:#0d1b3d;color:#fff;font:600 14px Figtree,sans-serif;text-decoration:none}
  #hazinaSection .on{background:#e0ad2f;color:#111}
  #hazinaSection article{padding:14px 0;border-bottom:1px solid #8884}
</style>`);

function el(tag, text = "", parent) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent?.append(node);
  return node;
}
function button(parent, text, action) {
  el("button", text, parent).onclick = action;
}
function link(parent, text, href) {
  const a = el("a", text, parent);
  a.href = href;
  a.target = "_blank";
}
const whatsapp = (phone, text) => "https://wa.me/255" + phone.slice(1) + "?text=" + encodeURIComponent(text);

async function setStatus(p, status) {
  if (!confirm((status === "yes" ? "Thibitisha " : "Kataa ") + money(p.amount) + " ya " + p.name + "?")) return;
  try {
    await updateDoc(doc(db, "churches", churchId, "payments", p.id), { status });
    if (status === "yes") thanks = p;
    draw();
  } catch (e) {
    alert("Imeshindikana: " + e.code);
  }
}

function draw() {
  const box = $("hazinaSection");
  box.innerHTML = "";
  ["Zinasubiri", "Ahadi", "Waliomaliza", "Waliopunguza", "Hawajaanza"].forEach(name => {
    button(box, name, () => { tab = name; draw(); });
    if (name === tab) box.lastChild.className = "on";
  });
  if (thanks) {
    const a = el("article", "Imethibitishwa: " + thanks.name, box);
    el("br", "", a);
    link(a, "Tuma shukrani WhatsApp", whatsapp(thanks.phone,
      "Bwana Yesu asifiwe " + thanks.name + ". Tumepokea sadaka yako ya " + money(thanks.amount) +
      " kwa ajili ya ujenzi wa nyumba ya Mungu. Asante sana kwa moyo wako wa kujitoa. Bwana akubariki, akuzidishie na kukumbuka katika kila hitaji lako. FPCT NAPOCO."));
  }

  if (tab === "Zinasubiri") {
    const list = payments.filter(p => p.status === "pending");
    list.forEach(p => {
      const a = el("article", "", box);
      el("strong", p.name + ": " + money(p.amount), a);
      el("p", p.phone, a);
      button(a, "Thibitisha", () => setStatus(p, "yes"));
      button(a, "Kataa", () => setStatus(p, "no"));
      link(a, "Piga", "tel:" + p.phone);
    });
    if (!list.length) el("article", "Hakuna michango inayosubiri.", box);
    return;
  }

  const list = people.map(c => ({
    ...c,
    paid: payments.filter(p => p.uid === c.id && p.status === "yes").reduce((t, p) => t + p.amount, 0)
  })).filter(c => c.goal > 0 && (
    tab === "Ahadi" ||
    (tab === "Waliomaliza" && c.paid >= c.goal) ||
    (tab === "Waliopunguza" && c.paid > 0 && c.paid < c.goal) ||
    (tab === "Hawajaanza" && c.paid === 0)));
  list.forEach(c => {
    const left = Math.max(0, c.goal - c.paid);
    const a = el("article", "", box);
    el("strong", c.name, a);
    el("p", c.phone + " | Ahadi " + money(c.goal) + " | Ametoa " + money(c.paid) + " | Imebaki " + money(left), a);
    link(a, "Piga", "tel:" + c.phone);
    link(a, "WhatsApp", whatsapp(c.phone, left
      ? "Bwana Yesu asifiwe " + c.name + ". Tunakukumbuka kwa upendo kuhusu ahadi yako ya ujenzi. Imebaki " + money(left) + ". Bwana akubariki na kukuwezesha."
      : "Bwana Yesu asifiwe " + c.name + ". Umekamilisha ahadi yako ya ujenzi. Bwana akubariki sana!"));
  });
  if (!list.length) el("article", "Hakuna majina hapa bado.", box);
}

$("hazinaBtn").onclick = () => {
  content.classList.add("hazina");
  $("hazinaSection").classList.remove("hidden");
  document.querySelectorAll(".nav").forEach(b => b.classList.toggle("active", b.id === "hazinaBtn"));
  $("pageTitle").textContent = $("heading").textContent = "Michango ya Ujenzi";
  $("sidebar").classList.remove("open");
  draw();
};
function closePage() {
  content.classList.remove("hazina");
  $("hazinaSection").classList.add("hidden");
}
document.querySelectorAll(".nav[data-page]").forEach(b => b.addEventListener("click", closePage));

// Admin anatengeneza akaunti ya mhazini
const make = el("button", "Tengeneza akaunti ya mhazini");
make.className = "btn";
$("addUserBtn").after(make);
make.onclick = async () => {
  const username = $("newUsername").value.trim(), password = $("newPassword").value;
  const key = username.toLowerCase().replace(/[^a-z0-9._-]/g, "").replace(/\.+/g, ".").replace(/^\.|\.$/g, "");
  if (!key || password.length < 6) return $("userMsg").textContent = "Andika username na password (herufi 6+).";
  const creator = getAuth(getApp("creator"));
  let created = null;
  make.disabled = true;
  try {
    await setPersistence(creator, inMemoryPersistence);
    created = (await createUserWithEmailAndPassword(creator, key + "@church.app", password)).user;
    const batch = writeBatch(db);
    batch.set(doc(db, "churches", churchId, "users", created.uid), { username, role: "treasurer" });
    batch.set(doc(db, "userChurches", created.uid), { churchId });
    await batch.commit();
    $("newUsername").value = $("newPassword").value = "";
    $("userMsg").textContent = "Akaunti ya mhazini imetengenezwa.";
  } catch (e) {
    if (created) await deleteUser(created);
    $("userMsg").textContent = e.code === "auth/email-already-in-use" ? "Username imeshatumika." : "Imeshindikana: " + e.code;
  }
  await signOut(creator);
  make.disabled = false;
};

onAuthStateChanged(getAuth(app), async user => {
  stops.forEach(stop => stop());
  stops = []; people = []; payments = []; thanks = null; churchId = null;
  closePage();
  $("hazinaSection").innerHTML = "";
  if (!user) return;
  const chosen = await getDoc(doc(db, "userChurches", user.uid));
  if (!chosen.exists()) return;
  churchId = chosen.data().churchId;
  const me = await getDoc(doc(db, "churches", churchId, "users", user.uid));
  if (me.data()?.role !== "treasurer") return;
  const read = (name, save) => stops.push(onSnapshot(collection(db, "churches", churchId, name), list => {
    save(list.docs.map(d => ({ id: d.id, ...d.data() })));
    draw();
  }, e => alert("Imeshindikana: " + e.code)));
  read("contributors", list => people = list);
  read("payments", list => payments = list);
});

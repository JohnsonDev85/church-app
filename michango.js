import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, doc, setDoc, addDoc, collection, query, where, onSnapshot, getDocs, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyClN3pWg3SgTprqPa85iNctP0uivu_N1_8",
  authDomain: "church-app-e2aca.firebaseapp.com",
  projectId: "church-app-e2aca",
  appId: "1:1089566385137:web:ee5b1ed58afe00730fda50"
};

const $ = id => document.getElementById(id);
const money = n => 'TZS ' + n.toLocaleString('en-US');
const slides = document.querySelectorAll('.slide');
let i = 0, mode = 'give', churchId, uid, db, me = null, payments = [];

setInterval(() => {
  slides[i].classList.remove('on');
  i = (i + 1) % slides.length;
  slides[i].classList.add('on');
}, 3000);

const pick = document.createElement('select');
pick.style.cssText = 'width:100%;padding:14px;font:inherit;margin-bottom:8px';
$('form').prepend(pick);

document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  mode = b.dataset.mode;
  if (me && mode === 'give') return showResult();
  $('goalBox').classList.toggle('hidden', mode === 'give');
  $('form').classList.remove('hidden');
  $('result').classList.add('hidden');
  $('form').scrollIntoView({ behavior: 'smooth' });
});

function showResult() {
  $('form').classList.add('hidden');
  $('result').classList.remove('hidden');
  render();
  $('result').scrollIntoView({ behavior: 'smooth' });
}

function render() {
  if (!me) return;
  const sum = s => payments.filter(p => p.status === s).reduce((t, p) => t + p.amount, 0);
  const paid = sum('yes'), waiting = sum('pending');
  $('thanks').textContent = 'Ubarikiwe sana, ' + me.name;
  $('info').textContent = (me.goal
    ? 'Ahadi: ' + money(me.goal) + '\nUmetoa: ' + money(paid) + '\nImebaki: ' + money(Math.max(0, me.goal - paid))
    : 'Umetoa: ' + money(paid))
    + (waiting ? '\nInasubiri uthibitisho: ' + money(waiting) : '');
}

$('info').style.whiteSpace = 'pre-line';
$('result').insertAdjacentHTML('beforeend', `
  <p>Akaunti ya ujenzi: ______<br>Jina: ______</p>
  <label for="amount">Kiasi ulichotuma (TZS)</label>
  <input id="amount" type="number" inputmode="numeric">
  <button id="sent">Nimetuma</button>
  <p id="note" role="status"></p>
  <p>Hujaona mabadiliko baada ya dakika 10?</p>
  <a href="tel:0700000000">Mpigie mtunza hazina</a>`);

$('next').onclick = async () => {
  const name = $('name').value.trim();
  const phone = $('phone').value.replace(/\s/g, '');
  const goal = mode === 'goal' ? Number($('goal').value) : (me?.goal || 0);
  if (!churchId || !name || !/^0\d{9}$/.test(phone) || (mode === 'goal' && goal <= 0)) {
    $('msg').textContent = 'Tafadhali jaza taarifa zote vizuri.';
    return;
  }
  try {
    await setDoc(doc(db, 'churches', churchId, 'contributors', uid), { name, phone, goal });
    $('msg').textContent = '';
    showResult();
  } catch (e) {
    $('msg').textContent = 'Imeshindikana: ' + e.code;
  }
};

$('sent').onclick = async () => {
  const amount = Number($('amount').value);
  if (amount <= 0) return $('note').textContent = 'Andika kiasi ulichotuma.';
  $('sent').disabled = true;
  try {
    await addDoc(collection(db, 'churches', churchId, 'payments'),
      { uid, name: me.name, phone: me.phone, amount, status: 'pending', createdAt: serverTimestamp() });
    $('amount').value = '';
    $('note').textContent = 'Asante! Tumepokea taarifa yako.';
  } catch (e) {
    $('note').textContent = 'Imeshindikana: ' + e.code;
  }
  $('sent').disabled = false;
};

let stops = [];
function listen() {
  stops.forEach(stop => stop());
  me = null; payments = [];
  churchId = pick.value;
  stops = [
    onSnapshot(doc(db, 'churches', churchId, 'contributors', uid), d => {
      me = d.data() || null;
      if (me) { $('name').value = me.name; $('phone').value = me.phone; render(); }
    }),
    onSnapshot(query(collection(db, 'churches', churchId, 'payments'), where('uid', '==', uid)), list => {
      payments = list.docs.map(d => d.data());
      render();
    })
  ];
}

async function start() {
  const app = initializeApp(firebaseConfig, 'michango');
  const auth = getAuth(app);
  db = getFirestore(app);
  await auth.authStateReady();
  uid = (auth.currentUser || (await signInAnonymously(auth)).user).uid;
  const list = await getDocs(collection(db, 'churchDirectory'));
  list.forEach(d => pick.add(new Option(d.data().name, d.id)));
  pick.classList.toggle('hidden', list.size < 2);
  pick.onchange = listen;
  if (list.size) listen();
}
start().catch(e => {
  $('form').classList.remove('hidden');
  $('msg').textContent = 'Imeshindikana kuunganisha: ' + (e.code || e.message);
});

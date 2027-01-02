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

// BADILISHA: taarifa za benki
const BANK = { name: 'Jina la benki', account: '0000000000', holder: 'Jina la akaunti' };

const $ = id => document.getElementById(id);
const money = n => 'TZS ' + n.toLocaleString('en-US');
const slides = document.querySelectorAll('.slides .slide');
let i = 0, mode = 'give', churchId, uid, db, me = null, payments = [], stops = [];

setInterval(() => {
  slides[i].classList.remove('on');
  i = (i + 1) % slides.length;
  slides[i].classList.add('on');
}, 3000);

$('accNo').textContent = BANK.account;
$('bankName').textContent = BANK.name;
$('accName').textContent = BANK.holder;

function openForm(m) {
  mode = m;
  const give = m === 'give';
  $('formTitle').textContent = give ? 'Karibu utoe sadaka yako' : 'Weka ahadi yako ya mwaka';
  $('goalBox').classList.toggle('hidden', give);
  $('amountBox').classList.toggle('hidden', !give);
  $('next').textContent = give ? 'Nimetuma' : 'Weka ahadi';
  $('msg').textContent = '';
  $('result').classList.add('hidden');
  $('form').classList.remove('hidden');
  $('form').scrollIntoView({ behavior: 'smooth' });
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => openForm(b.dataset.mode));
$('again').onclick = () => openForm('give');

function render() {
  if (!me) return;
  const sum = s => payments.filter(p => p.status === s).reduce((t, p) => t + p.amount, 0);
  const paid = sum('yes'), waiting = sum('pending');
  $('thanks').textContent = 'Ubarikiwe sana, ' + me.name;
  $('info').textContent = 'Asante kwa moyo wako wa kujitoa.\n'
    + (me.goal ? '\nAhadi: ' + money(me.goal) + '\nImebaki: ' + money(Math.max(0, me.goal - paid)) : '')
    + '\nUmetoa: ' + money(paid)
    + (waiting ? '\nInasubiri uthibitisho: ' + money(waiting) : '');
}

$('next').onclick = async () => {
  const name = $('name').value.trim();
  const phone = $('phone').value.replace(/\s/g, '');
  const amount = Number($('amount').value);
  const goal = mode === 'goal' ? Number($('goal').value) : (me?.goal || 0);
  if (!churchId) return $('msg').textContent = 'Bado inaunganisha. Subiri kidogo.';
  if (!name || !/^0\d{9}$/.test(phone) || (mode === 'goal' ? goal <= 0 : amount <= 0)) {
    return $('msg').textContent = 'Jaza jina, simu (tarakimu 10) na kiasi.';
  }
  $('next').disabled = true;
  try {
    await setDoc(doc(db, 'churches', churchId, 'contributors', uid), { name, phone, goal });
    if (mode === 'give') {
      await addDoc(collection(db, 'churches', churchId, 'payments'),
        { uid, name, phone, amount, status: 'pending', createdAt: serverTimestamp() });
      $('amount').value = '';
    }
    me = { name, phone, goal };
    $('form').classList.add('hidden');
    $('result').classList.remove('hidden');
    render();
    $('result').scrollIntoView({ behavior: 'smooth' });
  } catch (e) {
    $('msg').textContent = 'Imeshindikana: ' + e.code;
  }
  $('next').disabled = false;
};

function listen() {
  stops.forEach(stop => stop());
  me = null; payments = [];
  churchId = $('church').value;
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
  list.forEach(d => $('church').add(new Option(d.data().name, d.id)));
  $('church').classList.toggle('hidden', list.size < 2);
  $('church').onchange = listen;
  if (list.size) listen();
}
start().catch(e => alert('Imeshindikana kuunganisha: ' + (e.code || e.message)));

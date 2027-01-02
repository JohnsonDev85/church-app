const $ = id => document.getElementById(id);
const verses = [
  'Pandeni milimani, mkalete miti, mkaijenge nyumba. (Hagai 1:8)',
  'Mungu humpenda yeye atoaye kwa moyo wa ukunjufu. (2 Wakorintho 9:7)',
  'Vitu vyote vyatoka kwako. (1 Nyakati 29:14)'
];
const slides = document.querySelectorAll('.slide');
let i = 0, mode = 'give';

$('verse').textContent = verses[0];
setInterval(() => {
  slides[i].classList.remove('on');
  i = (i + 1) % slides.length;
  slides[i].classList.add('on');
  $('verse').textContent = verses[i];
}, 3000);

document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  mode = b.dataset.mode;
  $('goalBox').classList.toggle('hidden', mode === 'give');
  $('form').classList.remove('hidden');
  $('result').classList.add('hidden');
});

$('next').onclick = () => {
  const name = $('name').value.trim();
  const phone = $('phone').value.trim();
  const goal = Number($('goal').value);
  if (!name || !/^0\d{9}$/.test(phone) || (mode === 'goal' && goal <= 0)) {
    $('msg').textContent = 'Tafadhali jaza taarifa zote vizuri.';
    return;
  }
  $('msg').textContent = '';
  $('result').innerHTML = '<h2></h2><p id="info"></p>';
  $('result').querySelector('h2').textContent = 'Ubarikiwe, ' + name;
  $('info').textContent = mode === 'goal'
    ? 'Lengo lako la mwaka: TZS ' + goal.toLocaleString('en-US')
    : 'Tuma kiasi ulichokusudia. Jina la akaunti: ______ | Namba: ______';
  $('result').classList.remove('hidden');
};

const $ = id => document.getElementById(id);
const slides = document.querySelectorAll('.slide');
let i = 0, mode = 'give';

setInterval(() => {
  slides[i].classList.remove('on');
  i = (i + 1) % slides.length;
  slides[i].classList.add('on');
}, 3000);

document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  mode = b.dataset.mode;
  $('goalBox').classList.toggle('hidden', mode === 'give');
  $('form').classList.remove('hidden');
  $('result').classList.add('hidden');
  $('form').scrollIntoView({ behavior: 'smooth' });
});

$('next').onclick = () => {
  const name = $('name').value.trim();
  const phone = $('phone').value.replace(/\s/g, '');
  const goal = Number($('goal').value);
  if (!name || !/^0\d{9}$/.test(phone) || (mode === 'goal' && goal <= 0)) {
    $('msg').textContent = 'Tafadhali andika jina, namba ya simu (tarakimu 10)' + (mode === 'goal' ? ' na ahadi yako.' : '.');
    return;
  }
  $('msg').textContent = '';
  $('thanks').textContent = 'Ubarikiwe sana, ' + name;
  $('info').textContent = mode === 'goal'
    ? 'Ahadi yako ya mwaka: TZS ' + goal.toLocaleString('en-US') + '. Bwana akuwezeshe kuitimiza.'
    : 'Tuma sadaka yako kwenye akaunti ya ujenzi. Jina la akaunti: ______ Namba: ______';
  $('result').classList.remove('hidden');
  $('result').scrollIntoView({ behavior: 'smooth' });
};

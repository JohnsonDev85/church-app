const slides = document.querySelectorAll(".slide");
let index = 0;

// Badilisha picha kila sekunde 7
setInterval(() => {
  slides[index].classList.remove("on");
  index = (index + 1) % slides.length;
  slides[index].classList.add("on");
}, 7000);

// Ionekane kwenye Dashboard tu
const title = document.getElementById("pageTitle");
new MutationObserver(() => {
  document.getElementById("dashSection").classList.toggle("hidden", title.textContent !== "Dashboard");
}).observe(title, { childList: true });

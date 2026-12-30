const welcome = document.getElementById("welcome");
const registering = () => !document.getElementById("churchName").classList.contains("hidden");

function openForm(register) {
  if (register !== registering()) document.getElementById("switchBtn").click();
  welcome.classList.add("hidden");
}
document.getElementById("asLeader").onclick = () => openForm(false);
document.getElementById("asNew").onclick = () => openForm(true);
document.getElementById("asSinger").onclick = () => location.href = "ruhusa.html";
document.getElementById("homeBtn").onclick = () => welcome.classList.remove("hidden");

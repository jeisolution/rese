const dateInput = document.querySelector("#date");
const dateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
});
const now = Date.now();
dateInput.min = dateFormat.format(now);
dateInput.max = dateFormat.format(now + 29 * 86400000);
dateInput.value = dateInput.min;

for (const link of document.querySelectorAll(".room-link")) {
  link.addEventListener("click", () => {
    const url = new URL(link.href);
    url.searchParams.set("date", dateInput.value);
    url.searchParams.set("people", document.querySelector("#people").value);
    link.href = url.href;
  });
}

document.querySelector("#search").addEventListener("submit", (event) => {
  event.preventDefault();
  const people = Number(document.querySelector("#people").value);
  let count = 0;
  for (const card of document.querySelectorAll("[data-capacity]")) {
    card.hidden = Number(card.dataset.capacity) < people;
    if (!card.hidden) count += 1;
  }
  document.querySelector("#result").textContent =
    `${dateInput.value} · ${people}명 이용 기준, 정원에 맞는 예시 공간 ${count}곳입니다. 실제 예약 가능 여부는 오픈 후 확인할 수 있습니다.`;
  document.querySelector("#spaces").scrollIntoView({ block: "start" });
});

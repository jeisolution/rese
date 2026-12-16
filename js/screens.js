const page = document.body.dataset.page;
const content = document.querySelector("#content");
const feedback = document.querySelector("#feedback");
const role = sessionStorage.getItem("sai-role");
const rooms = { "라운드룸": 4, "포커스룸": 6, "오픈스튜디오": 12 };
const hours = ["09:00", "11:00", "14:00", "16:00"];
const dateAt = offset => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(Date.now() + offset * 86400000);
const params = new URLSearchParams(location.search);
const selectedDate = params.get("date") || "";
const date = selectedDate >= dateAt(0) && selectedDate <= dateAt(29) && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : dateAt(0);
const records = JSON.parse(localStorage.getItem("sai-reservations") || "[]");
const closed = new Set(JSON.parse(localStorage.getItem("sai-closed") || "[]"));
const link = (path, label) => '<a href="' + path + '.html">' + label + '</a>';
const nav = document.querySelector("nav");
nav.innerHTML = role === "admin" ? [link("admin-dashboard","현황"),link("admin-bookings","예약 관리"),link("admin-schedule","일정"),link("login","계정")].join("") : [link("booking","예약하기"),link("my-bookings","내 예약"),link("login","계정")].join("");
const roomOptions = Object.keys(rooms).map(name => '<option' + (name === params.get("room") ? ' selected' : '') + '>' + name + '</option>').join("");
const picker = '<label>이용 날짜<input id="day" type="date" min="'+dateAt(0)+'" max="'+dateAt(29)+'" value="'+date+'" required></label>';
const roomPicker = '<label>공간<select id="room">'+roomOptions+'</select></label>';
const slotKey = (day, room, hour) => [day, room, hour].join("|");
const start = (day, hour) => Date.parse(day+"T"+hour+":00+09:00");
const booked = key => records.some(r => !r.cancelled && slotKey(r.day,r.room,r.hour) === key);
function changeDate() {
  const day = document.querySelector("#day");
  if (!day.reportValidity()) return;
  const url = new URL(location.href);
  url.searchParams.set("date",day.value);
  location.assign(url);
}
function showBookings(list, admin) {
  const container = document.createElement("div");
  container.className = "rows";
  content.append(container);
  if (!list.length) container.textContent = "표시할 예약이 없습니다.";
  for (const item of list.sort((a,b) => start(a.day,a.hour)-start(b.day,b.hour))) {
    const row = document.createElement("article");
    const heading = document.createElement("h3");
    heading.textContent = item.room;
    const detail = document.createElement("p");
    detail.textContent = [item.day,item.hour,item.people+"명",item.cancelled ? "취소" : "확정",item.id].join(" · ");
    row.append(heading,detail);
    if (!item.cancelled && (admin || start(item.day,item.hour)-Date.now() >= 86400000)) {
      const cancel = document.createElement("button");
      cancel.textContent = "예약 취소";
      cancel.onclick = () => {
        if (!confirm("이 예약을 취소하시겠습니까?")) return;
        if (admin) {
          const reason = prompt("운영자 취소 사유를 입력하세요.")?.trim();
          if (!reason) return;
          item.reason = reason;
        }
        item.cancelled = true;
        localStorage.setItem("sai-reservations",JSON.stringify(records));
        location.reload();
      };
      row.append(cancel);
    }
    container.append(row);
  }
}
function booking() {
  content.innerHTML = '<form>'+roomPicker+picker+'<label>시작 시간<select id="hour" required></select></label><label>인원<input id="party" type="number" min="1" value="1" required></label><button>체험 예약 확정</button></form>';
  const form = content.querySelector("form");
  const room = form.querySelector("#room"), day = form.querySelector("#day"), hour = form.querySelector("#hour"), party = form.querySelector("#party");
  function refresh() {
    const available = hours.filter(h => {
      const key = slotKey(day.value,room.value,h);
      return start(day.value,h)>Date.now() && !booked(key) && !closed.has(key);
    });
    hour.replaceChildren(...available.map(h => new Option(h,h)));
    party.max = rooms[room.value];
    form.querySelector("button").disabled = !available.length;
    feedback.textContent = available.length ? "시작 24시간 전까지 취소할 수 있습니다." : "선택 가능한 시간이 없습니다. 다른 날짜나 공간을 선택하세요.";
  }
  room.onchange = day.onchange = refresh;
  refresh();
  party.value = Math.min(Number(params.get("people")) || 1,rooms[room.value]);
  form.onsubmit = event => {
    event.preventDefault();
    if (!hour.value || !confirm(day.value+" "+hour.value+" "+room.value+" 예약을 확정할까요?")) return;
    records.push({id:crypto.randomUUID().slice(0,8),day:day.value,room:room.value,hour:hour.value,people:Number(party.value),cancelled:false});
    localStorage.setItem("sai-reservations",JSON.stringify(records));
    location.assign("my-bookings.html");
  };
}
if (page === "login") {
  content.innerHTML = '<div class="actions"><button data-role="member">회원으로 체험</button><button data-role="admin">관리자로 체험</button></div>';
  content.onclick = event => {
    const next = event.target.dataset.role;
    if (!next) return;
    sessionStorage.setItem("sai-role",next);
    location.assign(next === "admin" ? "admin-dashboard.html" : sessionStorage.getItem("sai-next") || "booking.html");
    sessionStorage.removeItem("sai-next");
  };
} else if (page.startsWith("admin-") ? role !== "admin" : !role) {
  if (!page.startsWith("admin-")) sessionStorage.setItem("sai-next",page+".html"+location.search);
  content.innerHTML = '<p>체험 계정을 선택하면 계속할 수 있습니다.</p>'+link("login","계정 선택 →");
} else if (page === "booking") {
  booking();
} else if (page === "my-bookings") {
  showBookings(records.slice(),false);
} else if (page === "admin-schedule") {
  content.innerHTML = '<form>'+roomPicker+picker+'<label>시작 시간<select id="hour">'+hours.map(h=>'<option>'+h+'</option>').join("")+'</select></label><button>일정 변경</button></form>';
  const form = content.querySelector("form");
  function updateSchedule(toggle) {
    const key = slotKey(form.querySelector("#day").value, form.querySelector("#room").value, form.querySelector("#hour").value);
    const busy = booked(key);
    if (toggle && !busy) {
      if (closed.has(key)) closed.delete(key);
      else closed.add(key);
      localStorage.setItem("sai-closed",JSON.stringify([...closed]));
    }
    form.querySelector("button").disabled = busy;
    form.querySelector("button").textContent = closed.has(key) ? "시간대 열기" : "시간대 마감";
    feedback.textContent = busy ? "확정 예약이 있는 시간대입니다." : closed.has(key) ? "현재 마감된 시간대입니다." : "현재 열려 있는 시간대입니다.";
  }
  form.onchange = () => updateSchedule(false);
  form.onsubmit = e => { e.preventDefault(); updateSchedule(true); };
  updateSchedule(false);
} else {
  content.innerHTML = picker;
  content.querySelector("#day").onchange = changeDate;
  const list = records.filter(r => r.day === date);
  if (page === "admin-bookings") showBookings(list,true);
  else {
    const active = list.filter(r => !r.cancelled);
    const open = Object.keys(rooms).flatMap(room=>hours.filter(h=>!closed.has(slotKey(date,room,h))).map(h=>({room,h})));
    const metrics = [["확정 예약",active.length+"건"],["예정 인원",active.reduce((n,r)=>n+r.people,0)+"명"],["잔여 시간대",open.filter(s=>start(date,s.h)>Date.now()&&!booked(slotKey(date,s.room,s.h))).length+"개"],["예약률",open.length ? Math.round(active.length/open.length*100)+"%" : "운영 없음"],["취소",list.length-active.length+"건"]];
    content.insertAdjacentHTML("beforeend",'<div class="grid">'+metrics.map(([name,value])=>'<article><small>'+name+'</small><h3>'+value+'</h3></article>').join("")+'</div><h2>다음 예약</h2>');
    showBookings(active.filter(r=>start(r.day,r.hour)>Date.now()).sort((a,b)=>a.hour.localeCompare(b.hour)).slice(0,5),true);
  }
}

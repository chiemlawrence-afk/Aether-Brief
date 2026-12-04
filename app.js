const clockEl = document.getElementById("clock");
const weatherEl = document.getElementById("weather-pill");
const willpowerEl = document.getElementById("willpower-pill");
const solarFill = document.getElementById("solar-progress");
const solarDot = document.getElementById("solar-dot");
const sunriseEl = document.getElementById("sunrise-label");
const sunsetEl = document.getElementById("sunset-label");
const dayLeftEl = document.getElementById("day-left-label");
const locBtn = document.getElementById("loc-btn");
const nextUpEl = document.getElementById("next-up-text");
const taskBadgeEl = document.getElementById("task-progress-pill");

const LOC_KEY = "aetherbrief_location";
const DEFAULT_LOC = { name: "Yeronga", lat: -27.515, lon: 153.018, tz: "Australia/Brisbane" };
let sunTimes = null;
let cachedEvents = [];

function getSavedLocation() {
  try {
    return Object.assign({}, DEFAULT_LOC, JSON.parse(localStorage.getItem(LOC_KEY)) || {});
  } catch {
    return DEFAULT_LOC;
  }
}

// Returns a Date whose local getters (.getHours, .getMinutes, etc.) match the selected city's wall clock
function getZonedNow() {
  const tz = getSavedLocation().tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  return new Date(new Date().toLocaleString("en-US", { timeZone: tz }));
}

function parseApiLocalTime(isoStr) {
  // Open-Meteo returns "YYYY-MM-DDTHH:mm" in the target city's local time
  return new Date(isoStr);
}

locBtn.addEventListener("click", async () => {
  const current = getSavedLocation();
  const query = prompt("Type a city or suburb for weather, clock & sunrise/sunset:", current.name);
  if (!query || !query.trim()) return;
  try {
    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=1`);
    const geoData = await geoRes.json();
    const hit = geoData.results && geoData.results[0];
    if (!hit) return alert("Location not found — try another city or suburb name.");
    const nextLoc = {
      name: hit.name,
      lat: hit.latitude,
      lon: hit.longitude,
      tz: hit.timezone || DEFAULT_LOC.tz
    };
    localStorage.setItem(LOC_KEY, JSON.stringify(nextLoc));
    fetchWeather();
  } catch {
    alert("Could not look up that location right now.");
  }
});

function updateWillpower(now) {
  const hrs = now.getHours() + now.getMinutes() / 60;
  const t = Math.min(1, Math.max(0, (hrs - 6) / 14));
  const pct = hrs < 5 ? 15 : Math.round(110 - 90 * Math.pow(t, 1.15));
  const tag = pct >= 85 ? "Supercharged" : pct >= 55 ? "Steady" : pct >= 30 ? "Taper" : "Wind down";
  willpowerEl.textContent = `⚡ ${pct}% · ${tag}`;
}

function updateSolarArc(now) {
  if (!sunTimes) return;
  const { rise, set } = sunTimes;
  const p = Math.min(1, Math.max(0, (now - rise) / (set - rise)));
  const x = (1 - p) * (1 - p) * 16 + 2 * (1 - p) * p * 180 + p * p * 344;
  const y = (1 - p) * (1 - p) * 56 + 2 * (1 - p) * p * -14 + p * p * 56;
  solarDot.setAttribute("cx", x.toFixed(1));
  solarDot.setAttribute("cy", y.toFixed(1));
  solarFill.style.strokeDashoffset = (350 * (1 - p)).toFixed(1);
  const minsLeft = Math.max(0, Math.round((set - now) / 60000));
  dayLeftEl.textContent = minsLeft > 0 ? `${Math.floor(minsLeft / 60)}h ${minsLeft % 60}m daylight left` : "After sunset";
}

function updateNextUp(now) {
  if (!nextUpEl) return;
  if (!cachedEvents.length) {
    nextUpEl.textContent = "";
    return;
  }
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const toMins = hhmm => {
    const [h, m] = String(hhmm).split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const active = cachedEvents.find(ev => {
    const s = toMins(ev.start), e = toMins(ev.end);
    return e > s && nowMins >= s && nowMins < e;
  });
  const upcoming = cachedEvents
    .filter(ev => toMins(ev.start) > nowMins)
    .sort((a, b) => toMins(a.start) - toMins(b.start))[0];

  if (active) {
    nextUpEl.textContent = `Now: ${active.title} (until ${active.end})`;
  } else if (upcoming) {
    const diff = toMins(upcoming.start) - nowMins;
    const inStr = diff >= 60 ? `${Math.floor(diff / 60)}h ${diff % 60}m` : `${diff}m`;
    nextUpEl.textContent = `Next in ${inStr}: ${upcoming.title} · ${upcoming.start}`;
  } else {
    nextUpEl.textContent = "All scheduled blocks complete for today.";
  }
}

function updateClock() {
  const now = getZonedNow();
  clockEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  updateWillpower(now);
  updateSolarArc(now);
  updateNextUp(now);
}

function applyDayNightTheme(isDay) {
  document.documentElement.setAttribute("data-theme", isDay ? "light" : "dark");
}

async function fetchWeather() {
  const loc = getSavedLocation();
  locBtn.textContent = `📍 ${loc.name}`;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,is_day&daily=sunrise,sunset&timezone=auto`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.timezone && data.timezone !== loc.tz) {
      loc.tz = data.timezone;
      localStorage.setItem(LOC_KEY, JSON.stringify(loc));
    }
    const temp = Math.round(data.current.temperature_2m);
    const isDay = Boolean(data.current.is_day);
    weatherEl.textContent = `${temp}°C · ${isDay ? "Daylight" : "Night"}`;
    applyDayNightTheme(isDay);

    sunTimes = { rise: parseApiLocalTime(data.daily.sunrise[0]), set: parseApiLocalTime(data.daily.sunset[0]) };
    sunriseEl.textContent = sunTimes.rise.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    sunsetEl.textContent = sunTimes.set.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    updateClock();
  } catch (err) {
    weatherEl.textContent = "Weather offline";
  }
}

updateClock();
fetchWeather();
setInterval(updateClock, 1000);

const briefEl = document.getElementById("now-brief-text");
const eventsEl = document.getElementById("events-list");
const tasksEl = document.getElementById("tasks-list");
const configBtn = document.getElementById("config-btn");

const STORAGE_KEY = "aetherbrief_script_url";
const _d = getZonedNow();
const DONE_KEY = `aetherbrief_done_${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, "0")}-${String(_d.getDate()).padStart(2, "0")}`;
let briefMessages = ["Ready to plan today."];
let msgIndex = 0;

function escapeHtml(str = "") {
  return String(str).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
}

function updateTaskBadge() {
  if (!taskBadgeEl) return;
  const boxes = tasksEl.querySelectorAll('input[type="checkbox"]');
  if (!boxes.length) {
    taskBadgeEl.textContent = "";
    return;
  }
  const done = [...boxes].filter(b => b.checked).length;
  const pct = Math.round((done / boxes.length) * 100);
  taskBadgeEl.textContent = `${done}/${boxes.length} · ${pct}%`;
}

configBtn.addEventListener("click", () => {
  const current = localStorage.getItem(STORAGE_KEY) || "";
  const nextUrl = prompt("Paste your Google Apps Script Web App URL:", current);
  if (nextUrl !== null) {
    localStorage.setItem(STORAGE_KEY, nextUrl.trim());
    loadDashboardData();
  }
});

async function loadDashboardData() {
  const scriptUrl = (localStorage.getItem(STORAGE_KEY) || "").trim();
  if (!scriptUrl) {
    briefEl.textContent = "Click ⚙ to connect your Google Calendar & Tasks JSON URL.";
    return;
  }
  try {
    const res = await fetch(scriptUrl);
    if (!res.ok) throw new Error("Bad response");
    const data = await res.json();
   const localNow = getZonedNow();
    const todayStr = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, "0")}-${String(localNow.getDate()).padStart(2, "0")}`;
    const doneSet = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || "[]"));

    cachedEvents = data.events || [];
    eventsEl.innerHTML = cachedEvents.map(ev =>
      `<li>${escapeHtml(ev.start)} – ${escapeHtml(ev.end)} · ${escapeHtml(ev.title)}</li>`
    ).join("") || "<li>No events today.</li>";
    updateNextUp(getZonedNow());

    const todayTasks = (data.tasks || []).filter(t => !t.due || t.due.slice(0, 10) <= todayStr);
    tasksEl.innerHTML = todayTasks.length ? todayTasks.map(t => {
      const checked = doneSet.has(t.title) ? "checked" : "";
      return `<li><input type="checkbox" data-id="${escapeHtml(t.id)}" data-list="${escapeHtml(t.listId)}" data-task="${escapeHtml(t.title)}" ${checked} /> <span>${escapeHtml(t.title)}</span></li>`;
    }).join("") : `<li>${escapeHtml(tasksEl.dataset.empty || "All clear for today.")}</li>`;
    updateTaskBadge();

    const hour = getZonedNow().getHours();
    const timeCue = hour < 12
      ? "Morning clarity — win the first block before noise creeps in."
      : hour < 18
        ? "Afternoon execution — stay locked in and finish what matters."
        : "It's getting late — wind down, protect sleep, and set up tomorrow.";

    briefMessages = [
      `${cachedEvents.length} events today · ${todayTasks.length} focus tasks due.`,
      timeCue,
      "Push hard, lock in, and keep your phone out of reach.",
      "Action beats overthinking — start the smallest next step now.",
      "Protect your attention like capital; don't spend it on cheap dopamine.",
      "Calm mind, clean execution, zero wasted motion.",
      "One block at a time — finish the current rep before switching gears.",
      "Discipline is doing what you set out to do after the mood fades.",
      "Keep it simple: check the schedule, pick your target, execute.",
      "Small daily reps compound into unfair advantages over months.",
      "Stay present in the work in front of you right now.",
      "Consistency beats intensity when the clock gets tough.",
      "Clear the noise, honor your non-negotiables, move forward.",
      "Don't negotiate with friction — start for five minutes.",
      "Sharp focus now means real rest later.",
      "Build quietly, ship steadily, and let the results speak."
    ];
    msgIndex = 0;
    briefEl.textContent = briefMessages[0];
  } catch (err) {
    briefEl.textContent = "Feed error — check your ⚙ script URL or connection.";
  }
}

tasksEl.addEventListener("change", async e => {
  if (!e.target.matches('input[type="checkbox"]')) return;
  const { id, list, task } = e.target.dataset;
  const completed = e.target.checked;

  const doneSet = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || "[]"));
  completed ? doneSet.add(task) : doneSet.delete(task);
  localStorage.setItem(DONE_KEY, JSON.stringify([...doneSet]));
  updateTaskBadge();

  const scriptUrl = (localStorage.getItem(STORAGE_KEY) || "").trim();
  if (scriptUrl && id && list) {
    fetch(scriptUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ id, listId: list, completed })
    }).catch(() => {});
  }
});

loadDashboardData();
setInterval(() => {
  msgIndex = (msgIndex + 1) % briefMessages.length;
  briefEl.textContent = briefMessages[msgIndex];
}, 60000);
const clockEl = document.getElementById("clock");
const weatherEl = document.getElementById("weather-pill");

// TODO: Set your latitude & longitude (e.g., Yeronga/Brisbane is -27.515, 153.018)
const LAT = -27.515;
const LON = 153.018;

function updateClock() {
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function applyDayNightTheme(isDay) {
  document.documentElement.setAttribute("data-theme", isDay ? "light" : "dark");
}

async function fetchWeather() {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,is_day&daily=sunrise,sunset&timezone=auto`;
    const res = await fetch(url);
    const data = await res.json();
    const temp = Math.round(data.current.temperature_2m);
    const isDay = Boolean(data.current.is_day);
    weatherEl.textContent = `${temp}°C · ${isDay ? "Daylight" : "Night"}`;
    applyDayNightTheme(isDay);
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
const DONE_KEY = "aetherbrief_done_" + new Date().toISOString().slice(0, 10);
let briefMessages = ["Ready to plan today."];
let msgIndex = 0;

function escapeHtml(str = "") {
  return String(str).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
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
    const todayStr = new Date().toISOString().slice(0, 10);
    const doneSet = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || "[]"));

    eventsEl.innerHTML = (data.events || []).map(ev =>
      `<li>${escapeHtml(ev.start)} – ${escapeHtml(ev.end)} · ${escapeHtml(ev.title)}</li>`
    ).join("") || "<li>No events today.</li>";

    const todayTasks = (data.tasks || []).filter(t => !t.due || t.due.slice(0, 10) <= todayStr);
    tasksEl.innerHTML = todayTasks.length ? todayTasks.map(t => {
      const checked = doneSet.has(t.title) ? "checked" : "";
      return `<li><input type="checkbox" data-task="${escapeHtml(t.title)}" ${checked} /> <span>${escapeHtml(t.title)}</span></li>`;
    }).join("") : `<li>${escapeHtml(tasksEl.dataset.empty || "All clear for today.")}</li>`;

    const hour = new Date().getHours();
    const timeCue = hour < 12
      ? "Morning clarity — win the first block before noise creeps in."
      : hour < 18
        ? "Afternoon execution — stay locked in and finish what matters."
        : "It's getting late — wind down, protect sleep, and set up tomorrow.";

    briefMessages = [
      `${(data.events || []).length} events today · ${todayTasks.length} focus tasks due.`,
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

tasksEl.addEventListener("change", e => {
  if (!e.target.matches('input[type="checkbox"]')) return;
  const doneSet = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || "[]"));
  const taskName = e.target.dataset.task;
  e.target.checked ? doneSet.add(taskName) : doneSet.delete(taskName);
  localStorage.setItem(DONE_KEY, JSON.stringify([...doneSet]));
});

loadDashboardData();
setInterval(() => {
  msgIndex = (msgIndex + 1) % briefMessages.length;
  briefEl.textContent = briefMessages[msgIndex];
}, 60000);
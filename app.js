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
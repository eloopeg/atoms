const FORECAST_API = "https://api.open-meteo.com/v1/forecast";

const params = new URLSearchParams(window.location.search);
const latitude = Number(params.get("latitude"));
const longitude = Number(params.get("longitude"));
const city = {
  name: params.get("city") || "Cairo",
  admin1: params.get("admin1") || "",
  country: params.get("country") || "Egypt",
  latitude: Number.isFinite(latitude) ? latitude : 30.0444,
  longitude: Number.isFinite(longitude) ? longitude : 31.2357,
  timezone: params.get("timezone") || "Africa/Cairo",
};
const temperatureUnit = params.get("temperatureUnit") === "fahrenheit" ? "fahrenheit" : "celsius";
const windUnit = temperatureUnit === "fahrenheit" ? "mph" : "kmh";

const elements = {
  cityName: document.querySelector("#city-name"),
  cityLabel: document.querySelector("#city-label"),
  cityLocation: document.querySelector("#city-location"),
  unitsLabel: document.querySelector("#units-label"),
  status: document.querySelector("#forecast-status"),
  hourly: document.querySelector("#hourly-list"),
  daily: document.querySelector("#daily-list"),
  weatherLinks: [
    document.querySelector("#weather-page-link"),
    document.querySelector("#weather-back-link"),
    document.querySelector("#weather-bottom-link"),
  ],
};

function createForecastUrl() {
  const url = new URL(FORECAST_API);
  const values = {
    latitude: city.latitude,
    longitude: city.longitude,
    current: "temperature_2m,weather_code,is_day",
    hourly: "temperature_2m,weather_code,precipitation_probability,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max",
    temperature_unit: temperatureUnit,
    wind_speed_unit: windUnit,
    timezone: "auto",
    forecast_days: 7,
  };
  Object.entries(values).forEach(([key, value]) => url.searchParams.set(key, value));
  return url;
}

async function fetchForecast(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Forecast request failed (${response.status})`);
  }
  return response.json();
}

function weatherForCode(code, isDay = true) {
  if (code === 0) return { label: isDay ? "Clear sky" : "Clear night", icon: isDay ? "☀️" : "🌙" };
  if (code === 1) return { label: "Mainly clear", icon: isDay ? "🌤️" : "☁️" };
  if (code === 2) return { label: "Partly cloudy", icon: "⛅" };
  if (code === 3) return { label: "Overcast", icon: "☁️" };
  if (code === 45 || code === 48) return { label: "Foggy", icon: "🌫️" };
  if (code >= 51 && code <= 57) return { label: "Drizzle", icon: "🌦️" };
  if (code >= 61 && code <= 67) return { label: "Rain", icon: "🌧️" };
  if (code >= 71 && code <= 77) return { label: "Snow", icon: "❄️" };
  if (code >= 80 && code <= 82) return { label: "Rain showers", icon: "🌧️" };
  if (code === 85 || code === 86) return { label: "Snow showers", icon: "🌨️" };
  if (code >= 95) return { label: "Thunderstorm", icon: "⛈️" };
  return { label: "Variable conditions", icon: "🌤️" };
}

function formatTemperature(value) {
  return `${Math.round(value)}°`;
}

function formatHour(dateTime, index) {
  if (index === 0) return "Now";
  const hour = Number(dateTime.slice(11, 13));
  return `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
}

function formatDay(date, index) {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

function renderHourlyForecast(data) {
  const currentHour = data.current.time.slice(0, 13);
  const firstHourIndex = data.hourly.time.findIndex((time) => time >= currentHour);
  const upcomingHours = data.hourly.time
    .slice(firstHourIndex, firstHourIndex + 24)
    .map((time, index) => ({ time, index: firstHourIndex + index }))
    .filter((_, index) => index % 3 === 0)
    .slice(0, 8);

  if (upcomingHours.length === 0) {
    elements.hourly.innerHTML = '<p class="empty-note">Hourly forecast is not available right now.</p>';
    return;
  }

  elements.hourly.replaceChildren();
  upcomingHours.forEach(({ time, index }, itemIndex) => {
    const hourOfDay = Number(time.slice(11, 13));
    const condition = weatherForCode(data.hourly.weather_code[index], hourOfDay >= 6 && hourOfDay < 18);
    const card = document.createElement("div");
    card.className = "hour-item";

    const hour = document.createElement("span");
    hour.className = "hour-label";
    hour.textContent = formatHour(time, itemIndex);

    const icon = document.createElement("span");
    icon.className = "hour-icon";
    icon.textContent = condition.icon;
    icon.setAttribute("aria-label", condition.label);

    const temperature = document.createElement("strong");
    temperature.className = "hour-temperature";
    temperature.textContent = formatTemperature(data.hourly.temperature_2m[index]);

    const rain = document.createElement("span");
    rain.className = "hour-rain";
    rain.textContent = `${data.hourly.precipitation_probability[index] ?? 0}% rain`;

    card.append(hour, icon, temperature, rain);
    elements.hourly.append(card);
  });
}

function renderDailyForecast(data) {
  elements.daily.replaceChildren();
  data.daily.time.forEach((date, index) => {
    const condition = weatherForCode(data.daily.weather_code[index]);
    const row = document.createElement("div");
    row.className = "day-row";

    const day = document.createElement("span");
    day.className = "day-name";
    day.textContent = formatDay(date, index);

    const conditionGroup = document.createElement("span");
    conditionGroup.className = "day-condition";
    const icon = document.createElement("span");
    icon.textContent = condition.icon;
    icon.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = condition.label;
    conditionGroup.append(icon, label);

    const rain = document.createElement("span");
    rain.className = "day-rain";
    rain.textContent = `${data.daily.precipitation_probability_max[index] ?? 0}%`;

    const temperatures = document.createElement("span");
    temperatures.className = "day-temperatures";
    const low = document.createElement("span");
    low.className = "day-low";
    low.textContent = formatTemperature(data.daily.temperature_2m_min[index]);
    const high = document.createElement("strong");
    high.textContent = formatTemperature(data.daily.temperature_2m_max[index]);
    temperatures.append(low, high);

    row.append(day, conditionGroup, rain, temperatures);
    elements.daily.append(row);
  });
}

async function loadForecast() {
  const url = createForecastUrl();
  elements.status.textContent = `Loading the forecast for ${city.name}…`;
  elements.status.classList.remove("is-error");

  try {
    const data = await fetchForecast(url);
    renderHourlyForecast(data);
    renderDailyForecast(data);
    elements.status.textContent = `Updated for ${data.timezone}`;
  } catch (error) {
    console.error("Could not load the forecast:", error);
    elements.status.textContent = "Couldn't load the forecast. Check your connection and try again.";
    elements.status.classList.add("is-error");
    elements.hourly.innerHTML = '<p class="empty-note">Forecast unavailable. Please try again later.</p>';
    elements.daily.innerHTML = "";
  }
}

elements.cityName.textContent = city.name;
elements.cityLabel.textContent = city.name;
elements.cityLocation.textContent = [city.admin1, city.country].filter(Boolean).join(", ");
elements.unitsLabel.textContent = temperatureUnit === "celsius" ? "°C · km/h" : "°F · mph";

const weatherUrl = new URL("index.html", window.location.href);
Object.entries({
  city: city.name,
  admin1: city.admin1,
  country: city.country,
  latitude: city.latitude,
  longitude: city.longitude,
  timezone: city.timezone,
  temperatureUnit,
}).forEach(([key, value]) => weatherUrl.searchParams.set(key, value));
elements.weatherLinks.forEach((link) => {
  link.href = weatherUrl.href;
});

loadForecast();

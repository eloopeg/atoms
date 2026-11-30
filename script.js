const GEOCODING_API = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_API = "https://api.open-meteo.com/v1/forecast";
const AIR_API = "https://air-quality-api.open-meteo.com/v1/air-quality";

const elements = {
  cityForm: document.querySelector("#city-form"),
  cityInput: document.querySelector("#city-input"),
  cityResults: document.querySelector("#city-results"),
  forecastPageLink: document.querySelector("#forecast-page-link"),
  forecastNavLink: document.querySelector("#forecast-nav-link"),
  appStatus: document.querySelector("#app-status"),
  unitToggle: document.querySelector("#unit-toggle"),
  refreshButton: document.querySelector("#refresh-button"),
  cityName: document.querySelector("#city-name"),
  cityRegion: document.querySelector("#city-region"),
  localTime: document.querySelector("#local-time"),
  currentDate: document.querySelector("#current-date"),
  weatherIcon: document.querySelector("#weather-icon"),
  currentTemperature: document.querySelector("#current-temperature"),
  weatherDescription: document.querySelector("#weather-description"),
  feelsLike: document.querySelector("#feels-like"),
  todayHigh: document.querySelector("#today-high"),
  todayLow: document.querySelector("#today-low"),
  humidity: document.querySelector("#humidity-value"),
  wind: document.querySelector("#wind-value"),
  windDirection: document.querySelector("#wind-direction"),
  uv: document.querySelector("#uv-value"),
  uvNote: document.querySelector("#uv-note"),
  visibility: document.querySelector("#visibility-value"),
  pressure: document.querySelector("#pressure-value"),
  rain: document.querySelector("#rain-value"),
  sunrise: document.querySelector("#sunrise-value"),
  sunset: document.querySelector("#sunset-value"),
  aqiBadge: document.querySelector("#aqi-badge"),
  aqi: document.querySelector("#aqi-value"),
  aqiLevel: document.querySelector("#aqi-level"),
  airMeter: document.querySelector("#air-meter-fill"),
  pm25: document.querySelector("#pm25-value"),
  pm10: document.querySelector("#pm10-value"),
  airNote: document.querySelector("#air-note"),
};

const state = {
  city: {
    name: "Cairo",
    country: "Egypt",
    latitude: 30.0444,
    longitude: 31.2357,
    timezone: "Africa/Cairo",
  },
  temperatureUnit: "celsius",
  windUnit: "kmh",
  weatherRequestId: 0,
  searchRequestId: 0,
  searchTimer: null,
};

const pageParams = new URLSearchParams(window.location.search);
if (pageParams.has("city")) {
  const latitude = Number(pageParams.get("latitude"));
  const longitude = Number(pageParams.get("longitude"));
  if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
    state.city = {
      name: pageParams.get("city"),
      admin1: pageParams.get("admin1") || "",
      country: pageParams.get("country") || "",
      latitude,
      longitude,
      timezone: pageParams.get("timezone") || "UTC",
    };
  }
}
state.temperatureUnit = pageParams.get("temperatureUnit") === "fahrenheit" ? "fahrenheit" : "celsius";
state.windUnit = state.temperatureUnit === "fahrenheit" ? "mph" : "kmh";

function makeUrl(base, parameters) {
  const url = new URL(base);
  Object.entries(parameters).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });
  return url;
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return response.json();
}

function setAppStatus(text = "", isError = false) {
  elements.appStatus.textContent = text;
  elements.appStatus.classList.toggle("is-visible", Boolean(text));
  elements.appStatus.classList.toggle("is-error", isError);
}

function weatherForCode(code, isDay = true) {
  if (code === 0) {
    return { label: isDay ? "Clear sky" : "Clear night", icon: isDay ? "☀️" : "🌙" };
  }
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

function formatLocalTime(timezone) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}

function windCompass(degrees) {
  const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return directions[Math.round(degrees / 22.5) % directions.length];
}

function setMetricValue(element, value, unit) {
  const suffix = document.createElement("small");
  suffix.textContent = unit;
  element.replaceChildren(String(value), suffix);
}

function renderWeather(data) {
  const current = data.current;
  const daily = data.daily;
  const todayIndex = Math.max(0, daily.time.indexOf(current.time.slice(0, 10)));
  const condition = weatherForCode(current.weather_code, current.is_day === 1);
  const temperatureSymbol = state.temperatureUnit === "celsius" ? "°C" : "°F";
  const windSymbol = state.windUnit === "kmh" ? "km/h" : "mph";

  elements.cityName.textContent = state.city.name;
  elements.cityRegion.textContent = [state.city.admin1, state.city.country].filter(Boolean).join(", ");
  elements.localTime.textContent = `Local time ${formatLocalTime(state.city.timezone)}`;
  elements.currentDate.textContent = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: state.city.timezone,
  }).format(new Date());
  elements.weatherIcon.textContent = condition.icon;
  elements.weatherDescription.textContent = condition.label;
  elements.currentTemperature.textContent = Math.round(current.temperature_2m);
  document.querySelector(".temperature-unit").textContent = temperatureSymbol;
  elements.feelsLike.textContent = formatTemperature(current.apparent_temperature);
  elements.todayHigh.textContent = formatTemperature(daily.temperature_2m_max[todayIndex]);
  elements.todayLow.textContent = formatTemperature(daily.temperature_2m_min[todayIndex]);
  setMetricValue(elements.wind, Math.round(current.wind_speed_10m), ` ${windSymbol}`);
  elements.windDirection.textContent = `${windCompass(current.wind_direction_10m)} wind`;
  setMetricValue(elements.humidity, current.relative_humidity_2m, "%");
  elements.uv.textContent = Number(daily.uv_index_max[todayIndex]).toFixed(1);
  elements.uvNote.textContent = `Current ${Number(current.uv_index ?? 0).toFixed(1)} · today's peak`;
  setMetricValue(elements.visibility, (current.visibility / 1000).toFixed(1), " km");
  setMetricValue(elements.pressure, Math.round(current.pressure_msl), " hPa");
  setMetricValue(elements.rain, daily.precipitation_probability_max[todayIndex] ?? 0, "%");
  elements.sunrise.textContent = daily.sunrise[todayIndex].slice(11, 16);
  elements.sunset.textContent = daily.sunset[todayIndex].slice(11, 16);
}

function getAirQualityDescription(value) {
  if (value <= 20) return { label: "Good", note: "The air is clean. It's a great day to get outside.", className: "good" };
  if (value <= 40) return { label: "Fair", note: "Air quality is acceptable for most people.", className: "fair" };
  if (value <= 60) return { label: "Moderate", note: "Sensitive groups may want to limit long outdoor activity.", className: "moderate" };
  if (value <= 80) return { label: "Poor", note: "Consider reducing prolonged outdoor exercise.", className: "poor" };
  if (value <= 100) return { label: "Very poor", note: "People with sensitivities should limit time outdoors.", className: "very-poor" };
  return { label: "Extremely poor", note: "Avoid prolonged outdoor activity if possible.", className: "extreme" };
}

function renderAirQuality(data) {
  const current = data.current;
  const airQuality = getAirQualityDescription(current.european_aqi);

  elements.aqi.textContent = Math.round(current.european_aqi);
  elements.aqiLevel.textContent = airQuality.label;
  elements.aqiBadge.textContent = airQuality.label;
  elements.aqiBadge.className = `aqi-badge ${airQuality.className}`;
  elements.airMeter.style.width = `${Math.min(current.european_aqi, 100)}%`;
  elements.airMeter.className = "air-meter-fill";
  setMetricValue(elements.pm25, Number(current.pm2_5).toFixed(1), " μg/m³");
  setMetricValue(elements.pm10, Number(current.pm10).toFixed(1), " μg/m³");
  elements.airNote.textContent = airQuality.note;
}

function setForecastPageLink(city) {
  const url = new URL("forecast.html", window.location.href);
  Object.entries({
    city: city.name,
    admin1: city.admin1 || "",
    country: city.country || "",
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: city.timezone,
    temperatureUnit: state.temperatureUnit,
  }).forEach(([key, value]) => url.searchParams.set(key, value));
  elements.forecastPageLink.href = url.href;
  elements.forecastNavLink.href = url.href;
}

function buildForecastUrl(city) {
  return makeUrl(FORECAST_API, {
    latitude: city.latitude,
    longitude: city.longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,visibility,uv_index",
    hourly: "temperature_2m,weather_code,precipitation_probability,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max",
    temperature_unit: state.temperatureUnit,
    wind_speed_unit: state.windUnit,
    timezone: "auto",
    forecast_days: 7,
  });
}

function buildAirUrl(city) {
  return makeUrl(AIR_API, {
    latitude: city.latitude,
    longitude: city.longitude,
    current: "european_aqi,pm2_5,pm10,uv_index",
    timezone: "auto",
  });
}

async function loadWeather() {
  const requestId = ++state.weatherRequestId;
  const forecastUrl = buildForecastUrl(state.city);
  const airUrl = buildAirUrl(state.city);

  elements.cityName.textContent = state.city.name;
  elements.cityRegion.textContent = [state.city.admin1, state.city.country].filter(Boolean).join(", ");
  setForecastPageLink(state.city);
  setAppStatus(`Fetching live conditions for ${state.city.name}…`);

  const forecastRequest = fetchJson(forecastUrl);
  const airRequest = fetchJson(airUrl);
  const [forecastResult, airResult] = await Promise.allSettled([forecastRequest, airRequest]);

  if (requestId !== state.weatherRequestId) return;

  if (forecastResult.status === "fulfilled") {
    renderWeather(forecastResult.value);
    setAppStatus("");
  } else {
    console.error("Could not load the weather forecast:", forecastResult.reason);
    setAppStatus("Couldn't load the forecast. Check your connection and try again.", true);
  }

  if (airResult.status === "fulfilled") {
    renderAirQuality(airResult.value);
  } else {
    console.error("Could not load air-quality data:", airResult.reason);
    elements.aqiBadge.textContent = "Unavailable";
    elements.aqiBadge.className = "aqi-badge";
    elements.aqiLevel.textContent = "Unavailable right now";
    elements.airNote.textContent = "Air-quality data could not be loaded. The weather forecast is still available.";
  }
}

function closeCityResults() {
  elements.cityResults.hidden = true;
  elements.cityInput.setAttribute("aria-expanded", "false");
}

function renderCityResults(cities) {
  elements.cityResults.replaceChildren();
  if (cities.length === 0) {
    const noResults = document.createElement("p");
    noResults.className = "no-city-results";
    noResults.textContent = "No cities found. Try another name.";
    elements.cityResults.append(noResults);
  } else {
    cities.forEach((city) => {
      const option = document.createElement("button");
      option.className = "city-option";
      option.type = "button";
      option.setAttribute("role", "option");

      const name = document.createElement("strong");
      name.textContent = city.name;
      const region = document.createElement("span");
      region.textContent = [city.admin1, city.country].filter(Boolean).join(", ");
      option.append(name, region);
      option.addEventListener("click", () => selectCity(city));
      elements.cityResults.append(option);
    });
  }

  elements.cityResults.hidden = false;
  elements.cityInput.setAttribute("aria-expanded", "true");
}

async function searchCities(query, selectFirst = false) {
  const requestId = ++state.searchRequestId;
  const searchUrl = makeUrl(GEOCODING_API, {
    name: query,
    count: 5,
    language: "en",
    format: "json",
  });
  try {
    const data = await fetchJson(searchUrl);
    if (requestId !== state.searchRequestId) return;

    const cities = data.results ?? [];
    if (selectFirst && cities.length > 0) {
      await selectCity(cities[0]);
    } else {
      renderCityResults(cities);
    }
    return cities;
  } catch (error) {
    if (requestId !== state.searchRequestId) return;
    console.error("Could not search for cities:", error);
    elements.cityResults.replaceChildren();
    const errorMessage = document.createElement("p");
    errorMessage.className = "no-city-results";
    errorMessage.textContent = "Couldn't search cities. Check your connection and try again.";
    elements.cityResults.append(errorMessage);
    elements.cityResults.hidden = false;
    elements.cityInput.setAttribute("aria-expanded", "true");
    return [];
  }
}

async function selectCity(city) {
  state.searchRequestId += 1;
  state.city = {
    name: city.name,
    admin1: city.admin1,
    country: city.country,
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: city.timezone,
  };
  elements.cityInput.value = "";
  closeCityResults();
  document.querySelectorAll(".city-chip").forEach((chip) => {
    chip.classList.toggle("selected", chip.dataset.city.toLowerCase() === city.name.toLowerCase());
  });
  await loadWeather();
}

elements.cityForm.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(state.searchTimer);
  const query = elements.cityInput.value.trim();
  if (query.length < 2) {
    setAppStatus("Type at least two letters to search for a city.", true);
    elements.cityInput.focus();
    return;
  }
  searchCities(query);
});

elements.cityInput.addEventListener("input", () => {
  const query = elements.cityInput.value.trim();
  clearTimeout(state.searchTimer);
  if (query.length < 2) {
    state.searchRequestId += 1;
    closeCityResults();
    return;
  }
  state.searchTimer = setTimeout(() => searchCities(query), 300);
});

document.addEventListener("click", (event) => {
  if (!elements.cityForm.contains(event.target)) {
    closeCityResults();
  }
});

document.querySelectorAll(".city-chip").forEach((chip) => {
  chip.addEventListener("click", async () => {
    const city = chip.dataset.city;
    elements.cityInput.value = city;
    await searchCities(city, true);
  });
});

elements.unitToggle.addEventListener("click", async () => {
  const useFahrenheit = state.temperatureUnit === "celsius";
  state.temperatureUnit = useFahrenheit ? "fahrenheit" : "celsius";
  state.windUnit = useFahrenheit ? "mph" : "kmh";
  elements.unitToggle.classList.toggle("fahrenheit", useFahrenheit);
  document.querySelector("#celsius-label").classList.toggle("active", !useFahrenheit);
  document.querySelector("#fahrenheit-label").classList.toggle("active", useFahrenheit);
  elements.unitToggle.setAttribute(
    "aria-label",
    `Switch to ${useFahrenheit ? "Celsius" : "Fahrenheit"}`,
  );
  await loadWeather();
});

elements.unitToggle.classList.toggle("fahrenheit", state.temperatureUnit === "fahrenheit");
document.querySelector("#celsius-label").classList.toggle("active", state.temperatureUnit === "celsius");
document.querySelector("#fahrenheit-label").classList.toggle("active", state.temperatureUnit === "fahrenheit");
elements.unitToggle.setAttribute(
  "aria-label",
  `Switch to ${state.temperatureUnit === "celsius" ? "Fahrenheit" : "Celsius"}`,
);
document.querySelectorAll(".city-chip").forEach((chip) => {
  chip.classList.toggle("selected", chip.dataset.city.toLowerCase() === state.city.name.toLowerCase());
});
elements.refreshButton.addEventListener("click", loadWeather);

loadWeather();
setInterval(() => {
  elements.localTime.textContent = `Local time ${formatLocalTime(state.city.timezone)}`;
}, 60_000);

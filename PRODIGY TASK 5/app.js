const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_API = "https://api.open-meteo.com/v1/forecast";
const REVERSE_GEO_API = "https://api.bigdatacloud.net/data/reverse-geocode-client";

const state = {
  unit: "celsius", // "celsius" | "fahrenheit"
  location: null, // { name, subtitle, lat, lon, isGps }
  debounceTimer: null,
};

const els = {
  form: document.getElementById("search-form"),
  input: document.getElementById("city-input"),
  suggestions: document.getElementById("suggestions"),
  geoBtn: document.getElementById("geo-btn"),
  unitC: document.getElementById("unit-c"),
  unitF: document.getElementById("unit-f"),
  chips: document.querySelectorAll(".chip"),
  banner: document.getElementById("status-banner"),
  loading: document.getElementById("loading-state"),
  loadingText: document.getElementById("loading-text"),
  content: document.getElementById("weather-content"),
  locationName: document.getElementById("location-name"),
  locationBadge: document.getElementById("location-badge"),
  locationMeta: document.getElementById("location-meta"),
  updatedAt: document.getElementById("updated-at"),
  weatherIcon: document.getElementById("weather-icon"),
  currentTemp: document.getElementById("current-temp"),
  tempUnit: document.getElementById("temp-unit"),
  weatherCondition: document.getElementById("weather-condition"),
  feelsLike: document.getElementById("feels-like"),
  highLow: document.getElementById("high-low"),
  precipProb: document.getElementById("precip-prob"),
  humidity: document.getElementById("humidity"),
  humidityNote: document.getElementById("humidity-note"),
  windSpeed: document.getElementById("wind-speed"),
  windDir: document.getElementById("wind-dir"),
  pressure: document.getElementById("pressure"),
  cloudCover: document.getElementById("cloud-cover"),
  uvIndex: document.getElementById("uv-index"),
  uvNote: document.getElementById("uv-note"),
  sunTimes: document.getElementById("sun-times"),
  hourlyList: document.getElementById("hourly-list"),
  dailyList: document.getElementById("daily-list"),
};

const WMO_CODES = {
  0: { label: "Clear sky", day: "☀️", night: "🌙", theme: "clear" },
  1: { label: "Mainly clear", day: "🌤️", night: "🌙", theme: "clear" },
  2: { label: "Partly cloudy", day: "⛅", night: "☁️", theme: "cloudy" },
  3: { label: "Overcast", day: "☁️", night: "☁️", theme: "cloudy" },
  45: { label: "Fog", day: "🌫️", night: "🌫️", theme: "cloudy" },
  48: { label: "Depositing rime fog", day: "🌫️", night: "🌫️", theme: "cloudy" },
  51: { label: "Light drizzle", day: "🌦️", night: "🌧️", theme: "rain" },
  53: { label: "Moderate drizzle", day: "🌦️", night: "🌧️", theme: "rain" },
  55: { label: "Dense drizzle", day: "🌧️", night: "🌧️", theme: "rain" },
  56: { label: "Light freezing drizzle", day: "🌧️", night: "🌧️", theme: "rain" },
  57: { label: "Dense freezing drizzle", day: "🌧️", night: "🌧️", theme: "rain" },
  61: { label: "Slight rain", day: "🌦️", night: "🌧️", theme: "rain" },
  63: { label: "Moderate rain", day: "🌧️", night: "🌧️", theme: "rain" },
  65: { label: "Heavy rain", day: "🌧️", night: "🌧️", theme: "rain" },
  66: { label: "Light freezing rain", day: "🌨️", night: "🌨️", theme: "snow" },
  67: { label: "Heavy freezing rain", day: "🌨️", night: "🌨️", theme: "snow" },
  71: { label: "Slight snow", day: "🌨️", night: "🌨️", theme: "snow" },
  73: { label: "Moderate snow", day: "❄️", night: "❄️", theme: "snow" },
  75: { label: "Heavy snow", day: "❄️", night: "❄️", theme: "snow" },
  77: { label: "Snow grains", day: "❄️", night: "❄️", theme: "snow" },
  80: { label: "Slight rain showers", day: "🌦️", night: "🌧️", theme: "rain" },
  81: { label: "Moderate rain showers", day: "🌧️", night: "🌧️", theme: "rain" },
  82: { label: "Violent rain showers", day: "⛈️", night: "⛈️", theme: "storm" },
  85: { label: "Slight snow showers", day: "🌨️", night: "🌨️", theme: "snow" },
  86: { label: "Heavy snow showers", day: "❄️", night: "❄️", theme: "snow" },
  95: { label: "Thunderstorm", day: "⛈️", night: "⛈️", theme: "storm" },
  96: { label: "Thunderstorm with hail", day: "⛈️", night: "⛈️", theme: "storm" },
  99: { label: "Severe thunderstorm", day: "⛈️", night: "⛈️", theme: "storm" },
};

function getWeatherMeta(code, isDay = 1) {
  const entry = WMO_CODES[code] || { label: "Unknown", day: "🌡️", night: "🌡️", theme: "cloudy" };
  return {
    label: entry.label,
    icon: isDay ? entry.day : entry.night,
    theme: entry.theme === "clear" ? (isDay ? "clear-day" : "clear-night") : entry.theme,
  };
}

function showBanner(message, type = "error") {
  els.banner.textContent = message;
  els.banner.classList.remove("hidden", "info");
  if (type === "info") {
    els.banner.classList.add("info");
  }
}

function hideBanner() {
  els.banner.classList.add("hidden");
}

function setLoading(isLoading, message = "Fetching latest weather data...") {
  els.loadingText.textContent = message;
  els.loading.classList.toggle("hidden", !isLoading);
  if (isLoading) {
    els.content.classList.add("hidden");
  }
}

function formatDegreeDirection(deg) {
  if (deg == null || Number.isNaN(deg)) return "—";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return `${dirs[Math.round(deg / 45) % 8]} (${Math.round(deg)}°)`;
}

function describeHumidity(rh) {
  if (rh < 30) return "Dry air";
  if (rh <= 60) return "Comfortable";
  if (rh <= 80) return "Humid";
  return "Very humid";
}

function describeUv(uv) {
  if (uv == null) return "—";
  if (uv < 3) return "Low";
  if (uv < 6) return "Moderate";
  if (uv < 8) return "High";
  if (uv < 11) return "Very high";
  return "Extreme";
}

function formatClockTime(isoString) {
  if (!isoString) return "--";
  const parts = isoString.split("T");
  return parts[1] ? parts[1].slice(0, 5) : isoString;
}

function formatHourLabel(isoString, index) {
  if (index === 0) return "Now";
  const hourStr = isoString.split("T")[1]?.slice(0, 2);
  const hour = Number(hourStr);
  if (Number.isNaN(hour)) return isoString;
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${suffix}`;
}

function formatDayLabel(dateStr, index) {
  if (index === 0) return { name: "Today", date: dateStr.slice(5) };
  const date = new Date(`${dateStr}T12:00:00`);
  return {
    name: date.toLocaleDateString("en-US", { weekday: "short" }),
    date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
  };
}

async function searchCities(query) {
  const url = `${GEO_API}?name=${encodeURIComponent(query)}&count=6&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to search locations.");
  const data = await res.json();
  return data.results || [];
}

async function reverseGeocode(lat, lon) {
  try {
    const url = `${REVERSE_GEO_API}?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const city = data.city || data.locality || data.principalSubdivision;
    const country = data.countryName;
    if (!city && !country) return null;
    return {
      name: city || country,
      subtitle: [data.principalSubdivision, country].filter(Boolean).join(", "),
    };
  } catch {
    return null;
  }
}

async function fetchWeather(location) {
  state.location = location;
  hideBanner();
  setLoading(true, `Loading weather for ${location.name}...`);

  const tempUnit = state.unit === "fahrenheit" ? "fahrenheit" : "celsius";
  const windUnit = state.unit === "fahrenheit" ? "mph" : "kmh";

  const params = new URLSearchParams({
    latitude: String(location.lat),
    longitude: String(location.lon),
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "cloud_cover",
      "surface_pressure",
      "wind_speed_10m",
      "wind_direction_10m",
    ].join(","),
    hourly: ["temperature_2m", "precipitation_probability", "weather_code", "is_day"].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "uv_index_max",
      "precipitation_probability_max",
    ].join(","),
    temperature_unit: tempUnit,
    wind_speed_unit: windUnit,
    timezone: "auto",
    forecast_days: "7",
  });

  try {
    const res = await fetch(`${WEATHER_API}?${params.toString()}`);
    if (!res.ok) throw new Error("Weather service returned an error.");
    const data = await res.json();
    renderWeather(location, data);
  } catch (err) {
    setLoading(false);
    showBanner(err.message || "Unable to fetch weather data. Please try again.");
  }
}

function renderWeather(location, data) {
  const cur = data.current;
  const daily = data.daily;
  const hourly = data.hourly;
  const unitSymbol = state.unit === "fahrenheit" ? "°F" : "°C";
  const speedUnit = state.unit === "fahrenheit" ? "mph" : "km/h";

  const meta = getWeatherMeta(cur.weather_code, cur.is_day);
  document.body.setAttribute("data-theme", meta.theme);

  els.locationName.textContent = location.name;
  els.locationBadge.classList.toggle("hidden", !location.isGps);
  els.locationMeta.textContent =
    location.subtitle || `${location.lat.toFixed(2)}°, ${location.lon.toFixed(2)}° • ${data.timezone_abbreviation || ""}`;

  els.updatedAt.textContent = `Local time ${formatClockTime(cur.time)}`;
  els.weatherIcon.textContent = meta.icon;
  els.currentTemp.textContent = Math.round(cur.temperature_2m);
  els.tempUnit.textContent = unitSymbol;
  els.weatherCondition.textContent = meta.label;

  els.feelsLike.textContent = `${Math.round(cur.apparent_temperature)}${unitSymbol}`;
  els.highLow.textContent = `${Math.round(daily.temperature_2m_max[0])}° / ${Math.round(daily.temperature_2m_min[0])}°`;
  els.precipProb.textContent = `${daily.precipitation_probability_max[0] ?? 0}%`;

  els.humidity.textContent = `${cur.relative_humidity_2m}%`;
  els.humidityNote.textContent = describeHumidity(cur.relative_humidity_2m);
  els.windSpeed.textContent = `${Math.round(cur.wind_speed_10m)} ${speedUnit}`;
  els.windDir.textContent = formatDegreeDirection(cur.wind_direction_10m);
  els.pressure.textContent = `${Math.round(cur.surface_pressure)} hPa`;
  els.cloudCover.textContent = `${cur.cloud_cover}%`;

  const uvToday = daily.uv_index_max[0];
  els.uvIndex.textContent = uvToday != null ? uvToday.toFixed(1) : "--";
  els.uvNote.textContent = describeUv(uvToday);
  els.sunTimes.textContent = `${formatClockTime(daily.sunrise[0])} / ${formatClockTime(daily.sunset[0])}`;

  renderHourly(hourly, cur.time, unitSymbol);
  renderDaily(daily);

  setLoading(false);
  els.content.classList.remove("hidden");
}

function renderHourly(hourly, currentIso, unitSymbol) {
  els.hourlyList.innerHTML = "";
  const currentHourPrefix = currentIso.slice(0, 13);
  let startIdx = hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
  if (startIdx < 0) startIdx = 0;

  const endIdx = Math.min(startIdx + 24, hourly.time.length);
  for (let i = startIdx; i < endIdx; i++) {
    const meta = getWeatherMeta(hourly.weather_code[i], hourly.is_day[i]);
    const rain = hourly.precipitation_probability[i] ?? 0;

    const item = document.createElement("div");
    item.className = "hour-item";
    item.innerHTML = `
      <span class="hour-time">${formatHourLabel(hourly.time[i], i - startIdx)}</span>
      <span class="hour-icon" aria-hidden="true">${meta.icon}</span>
      <span class="hour-temp">${Math.round(hourly.temperature_2m[i])}${unitSymbol}</span>
      <span class="hour-rain">💧 ${rain}%</span>
    `;
    els.hourlyList.appendChild(item);
  }
}

function renderDaily(daily) {
  els.dailyList.innerHTML = "";
  for (let i = 0; i < daily.time.length; i++) {
    const { name, date } = formatDayLabel(daily.time[i], i);
    const meta = getWeatherMeta(daily.weather_code[i], 1);

    const item = document.createElement("div");
    item.className = "day-item";
    item.innerHTML = `
      <span class="day-name">${name}</span>
      <span class="day-date">${date}</span>
      <span class="day-icon" aria-hidden="true">${meta.icon}</span>
      <span class="day-cond">${meta.label}</span>
      <div class="day-temps">
        <span>${Math.round(daily.temperature_2m_max[i])}°</span>
        <span class="day-low">${Math.round(daily.temperature_2m_min[i])}°</span>
      </div>
    `;
    els.dailyList.appendChild(item);
  }
}

function renderSuggestions(results) {
  els.suggestions.innerHTML = "";
  if (!results.length) {
    els.suggestions.classList.add("hidden");
    return;
  }

  results.forEach((city) => {
    const li = document.createElement("li");
    li.setAttribute("role", "option");
    const region = [city.admin1, city.country].filter(Boolean).join(", ");
    li.innerHTML = `
      <span>${city.name}</span>
      <span class="suggestion-country">${region}</span>
    `;
    li.addEventListener("click", () => {
      els.input.value = city.name;
      els.suggestions.classList.add("hidden");
      fetchWeather({
        name: city.name,
        subtitle: region,
        lat: city.latitude,
        lon: city.longitude,
        isGps: false,
      });
    });
    els.suggestions.appendChild(li);
  });

  els.suggestions.classList.remove("hidden");
}

async function handleCitySearch(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    showBanner("Please enter a city name to search.");
    return;
  }
  els.suggestions.classList.add("hidden");
  setLoading(true, `Searching for "${trimmed}"...`);

  try {
    const results = await searchCities(trimmed);
    if (!results.length) {
      setLoading(false);
      showBanner(`No matching location found for "${trimmed}". Try another city name.`);
      return;
    }
    const top = results[0];
    const region = [top.admin1, top.country].filter(Boolean).join(", ");
    await fetchWeather({
      name: top.name,
      subtitle: region,
      lat: top.latitude,
      lon: top.longitude,
      isGps: false,
    });
  } catch (err) {
    setLoading(false);
    showBanner(err.message || "Could not search for that location.");
  }
}

function requestUserLocation(isInitial = false) {
  if (!("geolocation" in navigator)) {
    if (isInitial) {
      handleCitySearch("New York");
    } else {
      showBanner("Geolocation is not supported by your browser.");
    }
    return;
  }

  if (!isInitial) {
    setLoading(true, "Detecting your current location...");
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;
      const place = await reverseGeocode(latitude, longitude);
      fetchWeather({
        name: place?.name || "Your Location",
        subtitle: place?.subtitle || `Lat ${latitude.toFixed(2)}, Lon ${longitude.toFixed(2)}`,
        lat: latitude,
        lon: longitude,
        isGps: true,
      });
    },
    (err) => {
      if (isInitial) {
        handleCitySearch("New York");
        showBanner("Location access unavailable — showing New York. Search any city or click My Location.", "info");
      } else {
        setLoading(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Please allow location access or search for a city manually."
            : "Unable to determine your location. Please search for a city manually.";
        showBanner(msg);
      }
    },
    { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
  );
}

// Event Listeners
els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  handleCitySearch(els.input.value);
});

els.input.addEventListener("input", () => {
  clearTimeout(state.debounceTimer);
  const query = els.input.value.trim();
  if (query.length < 2) {
    els.suggestions.classList.add("hidden");
    return;
  }
  state.debounceTimer = setTimeout(async () => {
    try {
      const results = await searchCities(query);
      renderSuggestions(results);
    } catch {
      els.suggestions.classList.add("hidden");
    }
  }, 260);
});

document.addEventListener("click", (e) => {
  if (!els.form.contains(e.target)) {
    els.suggestions.classList.add("hidden");
  }
});

els.geoBtn.addEventListener("click", () => requestUserLocation(false));

els.chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const city = chip.dataset.city;
    els.input.value = city;
    handleCitySearch(city);
  });
});

[els.unitC, els.unitF].forEach((btn) => {
  btn.addEventListener("click", () => {
    const chosen = btn.dataset.unit;
    if (chosen === state.unit) return;
    state.unit = chosen;
    els.unitC.classList.toggle("active", chosen === "celsius");
    els.unitF.classList.toggle("active", chosen === "fahrenheit");
    if (state.location) {
      fetchWeather(state.location);
    }
  });
});

// Initialize on page load
requestUserLocation(true);

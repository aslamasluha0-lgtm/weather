
let favoriteCities = JSON.parse(localStorage.getItem('weather_favorites')) || [];
let currentActiveCity = "";
let debounceTimer;

const searchInput = document.getElementById('searchInput');
const themeToggle = document.getElementById('themeToggle');
const loadingSpinner = document.getElementById('loadingSpinner');
const errorBanner = document.getElementById('errorBanner');
const weatherDisplayPane = document.getElementById('weatherDisplayPane');

const cityNameEl = document.getElementById('cityName');
const weatherDescEl = document.getElementById('weatherDesc');
const currentTempEl = document.getElementById('currentTemp');
const feelsLikeEl = document.getElementById('feelsLike');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('windSpeed');
const forecastContainer = document.getElementById('forecastContainer');
const addFavBtn = document.getElementById('addFavBtn');
const favListEl = document.getElementById('favList');

async function fetchCityCoordinates(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Unable to reach location service.');
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    throw new Error('City not found. Please verify spelling.');
  }

  const result = data.results[0];
  return {
    city: result.name,
    latitude: result.latitude,
    longitude: result.longitude
  };
}

function getWeatherDescription(code) {
  const descriptions = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    71: 'Slight snow',
    73: 'Moderate snow',
    75: 'Heavy snow',
    95: 'Thunderstorm'
  };

  return descriptions[code] || 'Weather conditions';
}

async function fetchCurrentWeather(city) {
  const location = await fetchCityCoordinates(city);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Failed fetching current weather.');
  }

  const data = await response.json();
  const current = data.current;

  return {
    city: location.city,
    temp: Math.round(current.temperature_2m),
    feelsLike: Math.round(current.apparent_temperature),
    description: getWeatherDescription(current.weather_code),
    humidity: current.relative_humidity_2m,
    windSpeed: Math.round(current.wind_speed_10m)
  };
}

async function fetchForecast(city) {
  const location = await fetchCityCoordinates(city);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&daily=weather_code,temperature_2m_max&timezone=auto&forecast_days=5`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Failed fetching forecast details.');
  }

  const data = await response.json();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return data.daily.time.slice(0, 5).map((date, index) => {
    const forecastDate = new Date(date);
    return {
      dayName: days[forecastDate.getDay()],
      temp: Math.round(data.daily.temperature_2m_max[index]),
      description: getWeatherDescription(data.daily.weather_code[index])
    };
  });
}

async function updateDashboardData(city) {
  if (!city.trim()) return;
  showLoading(true);
  hideError();

  try {
   
    const [currentWeather, forecastData] = await Promise.all([
      fetchCurrentWeather(city),
      fetchForecast(city)
    ]);

    currentActiveCity = currentWeather.city;
    renderCurrentWeather(currentWeather);
    renderForecast(forecastData);
    weatherDisplayPane.classList.remove('hidden');
  } catch (error) {
    showError(error.message);
    weatherDisplayPane.classList.add('hidden');
  } finally {
    showLoading(false);
  }
}



function renderCurrentWeather(data) {
  cityNameEl.textContent = data.city;
  weatherDescEl.textContent = data.description;
  currentTempEl.textContent = `${data.temp}°C`;
  feelsLikeEl.textContent = `${data.feelsLike}°C`;
  humidityEl.textContent = `${data.humidity}%`;
  windSpeedEl.textContent = `${data.windSpeed} m/s`;
}

function renderForecast(forecastArray) {
  forecastContainer.innerHTML = '';
  forecastArray.forEach(day => {
    const div = document.createElement('div');
    div.className = 'forecast-item';
    div.innerHTML = `
      <div class="forecast-date">${day.dayName}</div>
      <div class="forecast-temp">${day.temp}°C</div>
      <div class="forecast-desc">${day.description}</div>
    `;
    forecastContainer.appendChild(div);
  });
}

function renderFavorites() {
  favListEl.innerHTML = '';
  if (favoriteCities.length === 0) {
    favListEl.innerHTML = `<li style="color: var(--text-muted); font-size: 0.9rem;">No favorite cities saved yet.</li>`;
    return;
  }

  favoriteCities.forEach(city => {
    const li = document.createElement('li');
    li.className = 'fav-item';
    li.innerHTML = `
      <button class="fav-city-btn" type="button" onclick="updateDashboardData('${city.replace(/'/g, "\\'")}')">${city}</button>
      <button class="remove-fav-btn" type="button" data-city="${city}" aria-label="Remove favorite city">Remove</button>
    `;
    favListEl.appendChild(li);
  });
}


function showLoading(isLoading) {
  loadingSpinner.style.display = isLoading ? 'block' : 'none';
}

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.style.display = 'block';
}

function hideError() {
  errorBanner.style.display = 'none';
}



addFavBtn.addEventListener('click', () => {
  if (!currentActiveCity || favoriteCities.includes(currentActiveCity)) return;
  favoriteCities.push(currentActiveCity);
  localStorage.setItem('weather_favorites', JSON.stringify(favoriteCities));
  renderFavorites();
});

favListEl.addEventListener('click', (e) => {
  if (e.target.classList.contains('remove-fav-btn')) {
    const targetCity = e.target.getAttribute('data-city');
    favoriteCities = favoriteCities.filter(c => c !== targetCity);
    localStorage.setItem('weather_favorites', JSON.stringify(favoriteCities));
    renderFavorites();
  }
});


searchInput.addEventListener('input', (e) => {
  clearTimeout(debounceTimer);
  const query = e.target.value;
  if (!query.trim()) return;
  
  debounceTimer = setTimeout(() => {
    updateDashboardData(query);
  }, 500);
});

const savedTheme = localStorage.getItem('weather_theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
themeToggle.textContent = savedTheme === 'dark' ? 'Light Mode' : 'Dark Mode';

themeToggle.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  
  document.documentElement.setAttribute('data-theme', newTheme);
  themeToggle.textContent = newTheme === 'dark' ? 'Light Mode' : 'Dark Mode';
  localStorage.setItem('weather_theme', newTheme);
});


window.addEventListener('DOMContentLoaded', () => {
  renderFavorites();
  
  if (favoriteCities.length > 0) {
    updateDashboardData(favoriteCities[0]);
  } else {
    updateDashboardData('New York');
  }
});
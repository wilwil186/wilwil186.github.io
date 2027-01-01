// Versión web: solo Fear & Greed. Los feeds de noticias que usa la app Android no permiten
// que los lea un navegador (CORS), así que su ajuste queda en 0.
const MOOD_CACHE_KEY = "btc-advisor.moodCache";

async function fetchFearGreed() {
  try {
    const data = await httpGet("https://api.alternative.me/fng/?limit=1", 10000);
    const entry = (typeof data === "string" ? JSON.parse(data) : data).data[0];
    return { value: parseInt(entry.value, 10), label: entry.value_classification };
  } catch (e) {
    console.error("Fear&Greed error", e);
    return { value: 50, label: "Neutral" };
  }
}

async function buildMood() {
  const fng = await fetchFearGreed();
  return {
    fng_value: fng.value,
    fng_label: fng.label,
    news_score: null,
    news_n: 0,
    news_headlines: [],
    fetched_at: new Date().toISOString(),
  };
}

async function getMood(ttlSeconds) {
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(MOOD_CACHE_KEY) || "null");
  } catch (e) {
    cached = null;
  }

  if (cached) {
    const age = (Date.now() - new Date(cached.fetched_at).getTime()) / 1000;
    if (age <= ttlSeconds) return { mood: cached, refreshed: false };
  }

  const mood = await buildMood();
  localStorage.setItem(MOOD_CACHE_KEY, JSON.stringify(mood));
  return { mood, refreshed: true };
}

const el = (id) => document.getElementById(id);

function setStatus(msg) {
  el("status").textContent = msg;
}

function fmtUsd(n) {
  if (n === null || n === undefined) return "—";
  return "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function fmtPct(n) {
  if (n === null || n === undefined) return "—";
  return Number(n).toFixed(2) + "%";
}

// Último análisis y su simulación: los usan Time Machine y las preguntas a la IA.
let last = null;
let lastTm = null;

let busy = false;
function setBusy(on) {
  busy = on;
  ["refresh-btn", "timeframe", "tm-btn", "ask-btn"].forEach((id) => (el(id).disabled = on));
}

const showWait = (s) => setStatus(`Un momento, la IA responde en ${s} s…`);

function renderResult(r) {
  el("symbol-tag").textContent = r.symbol;
  el("result").classList.remove("hidden");

  const badge = el("badge");
  badge.textContent = `${r.signal} (${r.confidence}%)`;
  badge.className = "badge " + r.signal;

  el("price-line").textContent = `${r.symbol}  ${fmtUsd(r.price)} · velas: ${TIMEFRAMES[r.interval].label}`;
  el("reasoning").textContent = r.reasoning;
  el("source-line").textContent = r.llm_error
    ? `Veredicto del score, sin IA: ${r.llm_error}.`
    : "Veredicto de Qwen (modelo abierto)" +
      (r.signal !== r.score_bias ? `. Ojo: el score sugería ${r.score_bias}.` : ".");

  el("s-tech").textContent = r.technical_score.toFixed(1);
  el("s-mood").textContent = r.mood_adjustment.toFixed(1);
  el("s-total").textContent = `${r.total_score.toFixed(1)} (${r.score_bias})`;

  const m = r.mood;
  const tag = r.mood_refreshed ? " [recién actualizado]" : " [en caché]";
  el("mood-line").textContent =
    `Fear & Greed ${m.fng_value} (${m.fng_label})${tag}. La versión web no incluye noticias.`;

  const levelsBlock = el("levels-block");
  if (r.levels) {
    levelsBlock.classList.remove("hidden");
    const lv = r.levels;
    el("lv-entry").textContent = fmtUsd(lv.entrada);
    el("lv-sl").textContent = `${fmtUsd(lv.stop_loss)} (-${fmtPct(lv.riesgo_pct)})`;
    el("lv-tp").textContent = `${fmtUsd(lv.take_profit)} (+${fmtPct(lv.recompensa_pct)})`;
    el("lv-rr").textContent = lv.rr_neto !== null ? `${lv.rr_ratio.toFixed(2)} (neto ${lv.rr_neto.toFixed(2)})` : "—";

    const sz = r.sizing;
    el("sizing-line").textContent = sz
      ? `Tamaño sugerido: ${sz.units.toFixed(6)} BTC (~${fmtUsd(sz.notional_usd)}) · ` +
        `riesgo máx ${fmtUsd(sz.max_loss_usd)}` +
        (sz.capped ? " · recortado al tope por posición" : "")
      : "";

    const gate = r.risk_gate;
    const gateStatus = el("gate-status");
    const checksList = el("gate-checks");
    checksList.innerHTML = "";
    if (gate) {
      gateStatus.textContent = gate.status;
      gateStatus.className = gate.status;
      gate.checks.forEach((c) => {
        const li = document.createElement("li");
        li.textContent = `${c.passed ? "✓" : "✗"} ${c.name}: ${c.detail}`;
        checksList.appendChild(li);
      });
    } else {
      gateStatus.textContent = "";
    }
  } else {
    levelsBlock.classList.add("hidden");
  }

  el("timestamp").textContent = new Date(r.timestamp).toLocaleString();
}

async function fetchSignal() {
  if (busy) return;
  const interval = el("timeframe").value;
  if (!interval) {
    setStatus("Primero elegí la temporalidad.");
    return;
  }
  setStatus("Consultando Binance y Fear & Greed…");
  setBusy(true);

  try {
    const cfg = { ...getConfig(), INTERVAL: interval };
    const ohlc = await getOhlc(cfg);
    const price = ohlc.closes[ohlc.closes.length - 1];
    const ind = computeAll(ohlc.highs, ohlc.lows, ohlc.closes);
    const { mood, refreshed } = await getMood(cfg.MOOD_REFRESH_SECONDS);

    const scored = decide(price, ind, mood, cfg);
    setStatus("Consultando a la IA…");
    let verdict;
    try {
      verdict = await askVerdict(cfg.SYMBOL, interval, price, ind, mood, scored, cfg, showWait);
    } catch (err) {
      verdict = { llm_error: err.message || "no hay conexión con la IA" };
    }
    const result = { ...scored, ...verdict };
    const levels = computeLevels(result.signal, price, ind.atr, cfg.ATR_SL_MULT, cfg.ATR_TP_MULT, cfg.FEE_PCT);

    let sizing = null;
    let riskGate = null;
    if (levels) {
      sizing = sizePosition(price, levels.stop_loss, cfg.CAPITAL_USD, cfg.RISK_PER_TRADE_PCT, cfg.MAX_POSITION_PCT);
      riskGate = evaluateRisk(sizing, levels, cfg);
    }

    const timestamp = new Date().toISOString();
    logSignal(result.signal, timestamp);

    last = {
      symbol: cfg.SYMBOL,
      interval,
      price,
      indicators: ind,
      timestamp,
      mood,
      mood_refreshed: refreshed,
      ...result,
      levels,
      sizing,
      risk_gate: riskGate,
    };
    lastTm = null;
    el("tm-result").classList.add("hidden");
    el("answer").classList.add("hidden");
    renderResult(last);
    setStatus("");
  } catch (err) {
    setStatus(`No se pudo obtener la señal (${err.message}). Revisá tu conexión a internet.`);
  } finally {
    setBusy(false);
  }
}

function renderTimeMachine(tm, tf) {
  el("tm-levels").textContent =
    `${last.levels ? "Niveles de la señal" : "Entrada hipotética (la señal no es BUY)"}: entrada ${fmtUsd(tm.entry)}, ` +
    `stop ${fmtUsd(tm.stop)}, objetivo ${fmtUsd(tm.target)}. Próximas ${TM_HORIZON} velas, ${tf.historyDays} días de historial.`;
  el("tm-target").textContent = fmtPct(tm.outcomes_pct.target);
  el("tm-stop").textContent = fmtPct(tm.outcomes_pct.stop);
  el("tm-open").textContent = fmtPct(tm.outcomes_pct.open);
  el("tm-verdict").textContent = tm.verdict;
  const share =
    tm.target_share_of_decided === null
      ? ""
      : `De las que se decidieron, ${fmtPct(tm.target_share_of_decided * 100)} tocó el objetivo ` +
        `(empate: ${fmtPct(tm.breakeven_share * 100)}, sin contar comisiones). `;
  el("tm-detail").textContent =
    share +
    `R promedio ${tm.avg_r.toFixed(2)}. Precio final entre ${fmtUsd(tm.price_band.p5)} y ${fmtUsd(tm.price_band.p95)} ` +
    "en el 90% de los casos." +
    (tm.many_still_open ? " Muchas quedaron abiertas: el horizonte es corto para estos niveles." : "");
  el("tm-result").classList.remove("hidden");
}

async function runTimeMachine() {
  if (busy || !last) return;
  setBusy(true);
  setStatus("Descargando historial de Binance y simulando…");
  try {
    const cfg = getConfig();
    const tf = TIMEFRAMES[last.interval];
    const lv = last.levels || computeLevels("BUY", last.price, last.indicators.atr, cfg.ATR_SL_MULT, cfg.ATR_TP_MULT);
    if (!lv) throw new Error("no hay ATR para calcular los niveles");
    const candles = await fetchHistory(last.symbol, last.interval, tf.historyDays);
    lastTm = simulate(candles, tf.barMinutes, lv.entrada, lv.stop_loss, lv.take_profit);
    renderTimeMachine(lastTm, tf);
    setStatus("");
  } catch (err) {
    setStatus(`No se pudo simular (${err.message}).`);
  } finally {
    setBusy(false);
  }
}

async function submitQuestion(event) {
  event.preventDefault();
  const question = el("question").value.trim();
  if (busy || !last || !question) return;
  setBusy(true);
  const answer = el("answer");
  answer.classList.remove("hidden");
  answer.textContent = "Pensando…";
  try {
    answer.textContent = await askQuestion(question, last, lastTm, (s) => {
      answer.textContent = `Un momento, la IA responde en ${s} s…`;
    });
  } catch (err) {
    answer.textContent = `No se pudo responder (${err.message}).`;
  } finally {
    setBusy(false);
  }
}

let autoTimer = null;
function toggleAutoRefresh(on) {
  if (autoTimer) clearInterval(autoTimer);
  autoTimer = null;
  const tf = TIMEFRAMES[el("timeframe").value];
  if (on && tf) autoTimer = setInterval(fetchSignal, tf.refreshMin * 60 * 1000);
}

// Sin temporalidad por defecto a propósito: la app la pregunta cada vez que se abre.
function fillTimeframes() {
  Object.entries(TIMEFRAMES).forEach(([value, tf]) => {
    el("timeframe").appendChild(new Option(tf.label, value));
  });
}

function onTimeframeChange() {
  const tf = TIMEFRAMES[el("timeframe").value];
  el("refresh-btn").disabled = false;
  el("auto-refresh").disabled = false;
  el("auto-refresh-label").textContent =
    `Auto-refrescar cada ${tf.refreshMin} min (con la página abierta)`;
  // El resultado en pantalla era de otra temporalidad: se oculta para no confundir.
  el("result").classList.add("hidden");
  setStatus("");
  toggleAutoRefresh(el("auto-refresh").checked);
}

function openSettings() {
  const cfg = getConfig();
  el("capital-usd").value = cfg.CAPITAL_USD;
  el("risk-pct").value = cfg.RISK_PER_TRADE_PCT * 100;
  el("settings").classList.remove("hidden");
}
function closeSettings() {
  el("settings").classList.add("hidden");
}

el("settings-btn").addEventListener("click", openSettings);
el("close-settings").addEventListener("click", closeSettings);
el("save-settings").addEventListener("click", () => {
  const capital = parseFloat(el("capital-usd").value);
  const riskPct = parseFloat(el("risk-pct").value);
  saveConfig({
    CAPITAL_USD: Number.isFinite(capital) && capital > 0 ? capital : DEFAULT_CONFIG.CAPITAL_USD,
    RISK_PER_TRADE_PCT: Number.isFinite(riskPct) && riskPct > 0 ? riskPct / 100 : DEFAULT_CONFIG.RISK_PER_TRADE_PCT,
  });
  closeSettings();
  setStatus("Ajustes guardados. Elegí la temporalidad y tocá \"Consultar señal\".");
});
fillTimeframes();
el("timeframe").addEventListener("change", onTimeframeChange);
el("refresh-btn").addEventListener("click", fetchSignal);
el("tm-btn").addEventListener("click", runTimeMachine);
el("ask-form").addEventListener("submit", submitQuestion);
el("auto-refresh").addEventListener("change", (e) => toggleAutoRefresh(e.target.checked));

const API_BASE = "https://oathnet.org/api";
let apiKey = ""; // Intentionally memory-only: never persisted.
const $ = id => document.getElementById(id);

const panels = [...document.querySelectorAll(".panel")];
const navs = [...document.querySelectorAll(".nav")];
function showPanel(name) {
  panels.forEach(p => p.classList.toggle("active-panel", p.id === name));
  navs.forEach(n => n.classList.toggle("active", n.dataset.panel === name));
  $("crumb").textContent = ({overview:"Overview",breach:"Breach intelligence",stealer:"Stealer intelligence",victims:"Victim intelligence",monitoring:"Monitoring",exports:"Reports & exports"})[name] || "Overview";
}
navs.forEach(n => n.addEventListener("click", () => showPanel(n.dataset.panel)));
$("heroSearch").addEventListener("click", () => showPanel("breach"));

$("useKey").addEventListener("click", () => {
  apiKey = $("apiKey").value.trim();
  $("keyStatus").textContent = apiKey ? "Entered" : "Not entered";
  $("keyStatus").className = apiKey ? "connected" : "warn";
});
$("clearKey").addEventListener("click", () => {
  apiKey = "";
  $("apiKey").value = "";
  $("keyStatus").textContent = "Not entered";
  $("keyStatus").className = "warn";
});
$("toggleKey").addEventListener("click", () => {
  const field = $("apiKey");
  field.type = field.type === "password" ? "text" : "password";
  $("toggleKey").textContent = field.type === "password" ? "Show" : "Hide";
});

function explainFetchError(err) {
  if (err instanceof TypeError) {
    return "Browser could not reach OathNet. This may be a CORS restriction. A GitHub-Pages-only site cannot bypass CORS; that would require a backend proxy.";
  }
  return err.message || "Request failed.";
}
async function runBreachSearch(query) {
  const state = $("searchState"), results = $("results");
  const q = query.trim();
  results.classList.add("hidden");
  if (!apiKey) { state.textContent = "Enter your API key on the Overview page first."; return; }
  if (!q) { state.textContent = "Enter a search term."; return; }
  state.textContent = "Contacting OathNet…";
  const started = performance.now();
  try {
    const url = new URL(API_BASE + "/service/v2/breach/search");
    url.searchParams.set("q", q);
    const response = await fetch(url, { method:"GET", headers:{"x-api-key":apiKey, "accept":"application/json"} });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.message || payload.error || `OathNet returned HTTP ${response.status}.`);
    if (payload.success === false) throw new Error(payload.message || "OathNet reported that the search failed.");
    const data = payload.data || payload;
    const meta = data.meta || {};
    const items = Array.isArray(data.items) ? data.items : [];
    const elapsed = Math.round(performance.now() - started);
    const total = Number(meta.total ?? items.length);
    $("statTotal").textContent = Number.isFinite(total) ? total.toLocaleString() : "—";
    $("statTime").textContent = `${Number(meta.took_ms ?? elapsed)} ms`;
    state.textContent = `${Number.isFinite(total) ? total.toLocaleString() : items.length} matching record(s). Only source metadata is shown below.`;
    results.replaceChildren();
    const head = document.createElement("div");
    head.className = "results-head";
    head.innerHTML = "<span>SOURCE / DATABASE</span><span>INDEXED</span>";
    results.append(head);
    for (const item of items.slice(0,100)) {
      const row = document.createElement("div"); row.className = "result-row";
      const source = document.createElement("span");
      source.textContent = item.dbname || item.source || item.database || "Source not provided";
      const date = document.createElement("span");
      date.textContent = item.indexed_at ? new Date(item.indexed_at).toLocaleString() : "—";
      row.append(source,date); results.append(row);
    }
    if (!items.length) {
      const row = document.createElement("div"); row.className = "result-row";
      row.textContent = "OathNet returned no item rows for this query."; results.append(row);
    }
    results.classList.remove("hidden");
  } catch (err) {
    state.textContent = explainFetchError(err);
  }
}
$("breachRun").addEventListener("click", () => runBreachSearch($("breachQuery").value));
$("breachQuery").addEventListener("keydown", e => { if (e.key === "Enter") $("breachRun").click(); });
$("overviewRun").addEventListener("click", () => {
  showPanel("breach"); $("breachQuery").value = $("overviewQuery").value; $("breachRun").click();
});
$("overviewQuery").addEventListener("keydown", e => { if (e.key === "Enter") $("overviewRun").click(); });
window.addEventListener("pagehide", () => { apiKey = ""; });

const STORAGE_KEY = "asterism.constellation.v1";

const form = document.querySelector("#idea-form");
const titleInput = document.querySelector("#idea-title");
const premiseInput = document.querySelector("#idea-premise");
const firstMoveInput = document.querySelector("#idea-first-move");
const submitButton = document.querySelector("#submit-button");
const cancelEditButton = document.querySelector("#cancel-edit");
const ideaList = document.querySelector("#idea-list");
const northStarCard = document.querySelector("#north-star-card");
const manifestoLines = document.querySelector("#manifesto-lines");
const expeditionList = document.querySelector("#expedition-list");
const statusSummary = document.querySelector("#status-summary");
const statusPills = document.querySelector("#status-pills");
const mapEmptyState = document.querySelector("#map-empty-state");
const constellationMap = document.querySelector("#constellation-map");

const sliderIds = ["wonder", "leverage", "difficulty", "obsession", "risk"];

const sampleIdeas = [
  {
    title: "Signal Garden",
    premise: "A living atlas for weak signals, future bets, and curious fragments worth revisiting before they calcify into trends.",
    firstMove: "Build a single-screen board that turns scattered notes into a few bright signal clusters.",
    wonder: 8,
    leverage: 8,
    difficulty: 5,
    obsession: 9,
    risk: 4,
  },
  {
    title: "Weather Choir",
    premise: "A ritual instrument that turns local weather, moon phase, and ambient noise into a tiny composition for the day.",
    firstMove: "Prototype one weather-to-sound mapping and pair it with a short nightly reflection prompt.",
    wonder: 10,
    leverage: 5,
    difficulty: 7,
    obsession: 8,
    risk: 6,
  },
  {
    title: "Ghost Library",
    premise: "A museum for abandoned project ideas that extracts lessons, patterns, and reusable energy from the things that never shipped.",
    firstMove: "Design the exhibit card format and archive three unfinished ideas with what they taught.",
    wonder: 7,
    leverage: 7,
    difficulty: 4,
    obsession: 8,
    risk: 3,
  },
];

const toneColors = {
  "north-star": "#f0ac48",
  "immediate-bet": "#d9664a",
  "slow-burn": "#2d908b",
  "wild-card": "#4c76cb",
  archive: "#817468",
};

let state = loadState();

wireEvents();
render();

function wireEvents() {
  form.addEventListener("submit", handleSubmit);
  cancelEditButton.addEventListener("click", cancelEditing);

  sliderIds.forEach((sliderId) => {
    const slider = document.querySelector(`#${sliderId}`);
    const output = document.querySelector(`#${sliderId}-output`);
    slider.addEventListener("input", () => {
      output.textContent = slider.value;
    });
  });

  document.addEventListener("click", (event) => {
    const actionTarget = event.target.closest("[data-action]");

    if (actionTarget) {
      const action = actionTarget.dataset.action;

      if (action === "load-sample") {
        loadSampleIdeas();
      } else if (action === "surprise") {
        addSurpriseIdea();
      } else if (action === "export") {
        exportManifesto();
      } else if (action === "reset") {
        resetConstellation();
      }

      return;
    }

    const editButton = event.target.closest("[data-edit-id]");

    if (editButton) {
      startEditing(editButton.dataset.editId);
      return;
    }

    const deleteButton = event.target.closest("[data-delete-id]");

    if (deleteButton) {
      deleteIdea(deleteButton.dataset.deleteId);
    }
  });
}

function handleSubmit(event) {
  event.preventDefault();

  const nextIdea = {
    id: state.editingId || createId(),
    title: titleInput.value.trim(),
    premise: premiseInput.value.trim(),
    firstMove: firstMoveInput.value.trim(),
    wonder: readSliderValue("wonder"),
    leverage: readSliderValue("leverage"),
    difficulty: readSliderValue("difficulty"),
    obsession: readSliderValue("obsession"),
    risk: readSliderValue("risk"),
  };

  if (!nextIdea.title || !nextIdea.premise || !nextIdea.firstMove) {
    return;
  }

  if (state.editingId) {
    state.ideas = state.ideas.map((idea) => (idea.id === state.editingId ? nextIdea : idea));
  } else {
    state.ideas = [nextIdea, ...state.ideas];
  }

  state.editingId = null;
  form.reset();
  applyDefaultSliders();
  saveState();
  render();
}

function readSliderValue(id) {
  return Number.parseInt(document.querySelector(`#${id}`).value, 10);
}

function applyDefaultSliders() {
  const defaults = {
    wonder: 7,
    leverage: 6,
    difficulty: 5,
    obsession: 8,
    risk: 4,
  };

  sliderIds.forEach((sliderId) => {
    const slider = document.querySelector(`#${sliderId}`);
    const output = document.querySelector(`#${sliderId}-output`);
    slider.value = String(defaults[sliderId]);
    output.textContent = String(defaults[sliderId]);
  });
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return {
        ideas: sampleIdeas.map((idea) => ({ ...idea, id: createId() })),
        editingId: null,
      };
    }

    const parsed = JSON.parse(raw);

    return {
      ideas: Array.isArray(parsed.ideas)
        ? parsed.ideas.map((idea) => sanitizeIdea(idea)).filter(Boolean)
        : [],
      editingId: null,
    };
  } catch (error) {
    return {
      ideas: sampleIdeas.map((idea) => ({ ...idea, id: createId() })),
      editingId: null,
    };
  }
}

function sanitizeIdea(idea) {
  if (!idea || typeof idea !== "object") {
    return null;
  }

  const title = String(idea.title || "").trim();
  const premise = String(idea.premise || "").trim();
  const firstMove = String(idea.firstMove || "").trim();

  if (!title || !premise || !firstMove) {
    return null;
  }

  return {
    id: String(idea.id || createId()),
    title,
    premise,
    firstMove,
    wonder: clampSlider(idea.wonder),
    leverage: clampSlider(idea.leverage),
    difficulty: clampSlider(idea.difficulty),
    obsession: clampSlider(idea.obsession),
    risk: clampSlider(idea.risk),
  };
}

function clampSlider(value) {
  const numeric = Number.parseInt(value, 10);

  if (Number.isNaN(numeric)) {
    return 5;
  }

  return Math.min(10, Math.max(1, numeric));
}

function saveState() {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ideas: state.ideas,
    }),
  );
}

function render() {
  const rankedIdeas = rankIdeas(state.ideas);
  renderEditingState();
  renderIdeaList(rankedIdeas);
  renderNorthStar(rankedIdeas);
  renderManifesto(rankedIdeas);
  renderExpedition(rankedIdeas);
  renderStatus(rankedIdeas);
  renderMap(rankedIdeas);
}

function rankIdeas(ideas) {
  return ideas
    .map((idea) => {
      const metrics = calculateMetrics(idea);

      return {
        ...idea,
        metrics,
        classification: classifyIdea(metrics),
        summary: summarizeIdea(idea, metrics),
      };
    })
    .sort((left, right) => right.metrics.destiny - left.metrics.destiny);
}

function calculateMetrics(idea) {
  const pull = roundToTenth(idea.wonder * 0.45 + idea.obsession * 0.4 + idea.leverage * 0.15);
  const momentum = roundToTenth(
    idea.leverage * 0.45 + (11 - idea.difficulty) * 0.35 + idea.obsession * 0.2,
  );
  const volatility = roundToTenth(idea.risk * 0.55 + idea.difficulty * 0.45);
  const feasibility = roundToTenth(11 - idea.difficulty);
  const destiny = Math.round(((pull + momentum + (11 - volatility)) / 3) * 10);

  return {
    pull,
    momentum,
    volatility,
    feasibility,
    destiny,
  };
}

function classifyIdea(metrics) {
  if (metrics.destiny >= 74 && metrics.pull >= 7.8 && metrics.momentum >= 7) {
    return {
      label: "North Star",
      tone: "north-star",
    };
  }

  if (metrics.momentum >= 7) {
    return {
      label: "Immediate Bet",
      tone: "immediate-bet",
    };
  }

  if (metrics.pull >= 7.4) {
    return {
      label: "Slow Burn",
      tone: "slow-burn",
    };
  }

  if (metrics.volatility >= 7.1 || metrics.destiny <= 42) {
    return {
      label: "Archive",
      tone: "archive",
    };
  }

  return {
    label: "Wild Card",
    tone: "wild-card",
  };
}

function summarizeIdea(idea, metrics) {
  const moods = [];

  if (metrics.pull >= 7.2) {
    moods.push("strong emotional gravity");
  }

  if (metrics.momentum >= 7) {
    moods.push("credible momentum");
  }

  if (metrics.feasibility >= 7) {
    moods.push("friendly first steps");
  }

  if (metrics.volatility >= 6.4) {
    moods.push("meaningful exposure");
  }

  if (moods.length === 0) {
    moods.push("a strangely persistent itch");
  }

  return `${idea.title} carries ${moods.join(", ")}.`;
}

function renderEditingState() {
  if (!state.editingId) {
    submitButton.textContent = "Forge Star";
    cancelEditButton.hidden = true;
    return;
  }

  submitButton.textContent = "Update Star";
  cancelEditButton.hidden = false;
}

function renderIdeaList(rankedIdeas) {
  if (rankedIdeas.length === 0) {
    ideaList.innerHTML = `
      <div class="idea-card" data-tone="archive">
        <h3>No stars yet</h3>
        <p>Start with one idea that feels alive enough to survive scrutiny.</p>
      </div>
    `;
    return;
  }

  ideaList.innerHTML = rankedIdeas
    .map(
      (idea) => `
        <article class="idea-card" data-tone="${idea.classification.tone}">
          <div class="idea-card-header">
            <div>
              <div class="classification-pill" data-tone="${idea.classification.tone}">
                ${escapeHtml(idea.classification.label)}
              </div>
              <h3>${escapeHtml(idea.title)}</h3>
            </div>
            <div class="idea-card-actions">
              <button type="button" class="mini-button" data-edit-id="${idea.id}">Edit</button>
              <button type="button" class="mini-button" data-delete-id="${idea.id}">Delete</button>
            </div>
          </div>
          <p>${escapeHtml(idea.premise)}</p>
          <div class="metrics-row">
            <span class="metric-chip"><strong>Destiny</strong> ${idea.metrics.destiny}</span>
            <span class="metric-chip"><strong>Pull</strong> ${idea.metrics.pull}</span>
            <span class="metric-chip"><strong>Momentum</strong> ${idea.metrics.momentum}</span>
            <span class="metric-chip"><strong>Volatility</strong> ${idea.metrics.volatility}</span>
          </div>
          <div class="card-footer">
            <p>${escapeHtml(idea.summary)}</p>
            <p><strong>First move:</strong> ${escapeHtml(idea.firstMove)}</p>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderNorthStar(rankedIdeas) {
  if (rankedIdeas.length === 0) {
    northStarCard.innerHTML = "<p class=\"north-summary\">No signal yet. Add an idea and the engine will choose a spearpoint.</p>";
    return;
  }

  const [topIdea, secondIdea] = rankedIdeas;
  const alternates = rankedIdeas.slice(1, 4);

  northStarCard.innerHTML = `
    <div class="north-title">
      <div class="classification-pill" data-tone="${topIdea.classification.tone}">
        ${escapeHtml(topIdea.classification.label)}
      </div>
      <h3>${escapeHtml(topIdea.title)}</h3>
    </div>
    <p class="north-summary">${escapeHtml(topIdea.premise)}</p>
    <div class="metrics-row">
      <span class="metric-chip"><strong>Destiny</strong> ${topIdea.metrics.destiny}</span>
      <span class="metric-chip"><strong>Pull</strong> ${topIdea.metrics.pull}</span>
      <span class="metric-chip"><strong>Momentum</strong> ${topIdea.metrics.momentum}</span>
      <span class="metric-chip"><strong>Feasibility</strong> ${topIdea.metrics.feasibility}</span>
    </div>
    <p class="north-move"><strong>First move:</strong> ${escapeHtml(topIdea.firstMove)}</p>
    ${
      secondIdea
        ? `<p class="north-summary">Keep <strong>${escapeHtml(secondIdea.title)}</strong> nearby as the supporting orbit.</p>`
        : ""
    }
    ${
      alternates.length > 0
        ? `
          <div class="metrics-row">
            ${alternates
              .map(
                (idea) => `
                  <span class="classification-pill" data-tone="${idea.classification.tone}">
                    ${escapeHtml(idea.title)}
                  </span>
                `,
              )
              .join("")}
          </div>
        `
        : ""
    }
  `;
}

function renderManifesto(rankedIdeas) {
  if (rankedIdeas.length === 0) {
    manifestoLines.innerHTML = "<p class=\"manifesto-line\">The sky is blank on purpose. Name a desire and it stops being fog.</p>";
    return;
  }

  const [topIdea, secondIdea, thirdIdea] = rankedIdeas;
  const boldest = [...rankedIdeas].sort((left, right) => right.wonder - left.wonder)[0];
  const safest = [...rankedIdeas].sort((left, right) => right.metrics.feasibility - left.metrics.feasibility)[0];

  const lines = [
    `Build the thing that makes you lean forward. Right now that is ${topIdea.title}.`,
    secondIdea
      ? `Let ${secondIdea.title} stay close as the stabilizing orbit so the main bet does not have to carry every ambition alone.`
      : `A single bright star is enough to begin. Mass arrives after motion.`,
    boldest && safest && boldest.id !== safest.id
      ? `Borrow the courage of ${boldest.title} and the reachability of ${safest.title}. The best work rarely belongs to only one mood.`
      : `Protect the strange parts before optimization sands them down.`,
    thirdIdea
      ? `${thirdIdea.title} should remain visible as a provocation, not a distraction.`
      : `If the constellation feels too neat, add one unruly idea just to keep it honest.`,
  ];

  manifestoLines.innerHTML = lines
    .map((line) => `<p class="manifesto-line">${escapeHtml(line)}</p>`)
    .join("");
}

function renderExpedition(rankedIdeas) {
  if (rankedIdeas.length === 0) {
    expeditionList.innerHTML = "";
    return;
  }

  const topIdea = rankedIdeas[0];
  const expedition = buildExpedition(topIdea);

  expeditionList.innerHTML = expedition
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join("");
}

function buildExpedition(idea) {
  const riskStep =
    idea.risk >= 7
      ? `Day 2: Draw the danger map for ${idea.title}. Name what could break, then design one guardrail for each sharp edge.`
      : `Day 2: Talk to the work. Write a single page about why ${idea.title} matters now, not someday.`;

  const leverageStep =
    idea.leverage <= 5
      ? `Day 4: Find the bridge from delight to usefulness. Ask who benefits if ${idea.title} becomes dependable.`
      : `Day 4: Tighten the leverage loop. Choose one outcome ${idea.title} can deliver repeatedly without heroics.`;

  return [
    `Day 1: Build the smallest artifact that makes ${idea.title} visible to another person.`,
    riskStep,
    `Day 3: Ship the first ritual. Spend 45 minutes on the exact first move: ${idea.firstMove}`,
    leverageStep,
    `Day 5: Remove one ornamental flourish so the real promise stands naked and testable.`,
    `Day 6: Invite an outside reaction. Watch where their attention lands without defending the work.`,
    `Day 7: Publish a field note with three truths: what surprised you, what resisted you, and what deserves the next week.`,
  ];
}

function renderStatus(rankedIdeas) {
  if (rankedIdeas.length === 0) {
    statusSummary.textContent = "No stars yet.";
    statusPills.innerHTML = "";
    return;
  }

  const total = rankedIdeas.length;
  const averageDestiny = Math.round(
    rankedIdeas.reduce((sum, idea) => sum + idea.metrics.destiny, 0) / total,
  );
  const highestWonder = Math.max(...rankedIdeas.map((idea) => idea.wonder));
  const weather = describeWeather(rankedIdeas);

  statusSummary.textContent = `${weather}. ${rankedIdeas[0].title} is leading the constellation.`;
  statusPills.innerHTML = `
    <span class="status-pill"><strong>${total}</strong> stars</span>
    <span class="status-pill"><strong>${averageDestiny}</strong> average destiny</span>
    <span class="status-pill"><strong>${highestWonder}</strong> peak wonder</span>
  `;
}

function describeWeather(rankedIdeas) {
  const averageRisk =
    rankedIdeas.reduce((sum, idea) => sum + idea.risk, 0) / rankedIdeas.length;
  const averageMomentum =
    rankedIdeas.reduce((sum, idea) => sum + idea.metrics.momentum, 0) / rankedIdeas.length;

  if (averageMomentum >= 7.2 && averageRisk <= 5.2) {
    return "Clear skies with enough wind to move";
  }

  if (averageMomentum >= 6.5) {
    return "Charged air, ready for a launch window";
  }

  if (averageRisk >= 6.5) {
    return "Stormlight conditions, beautiful but not casual";
  }

  return "Interesting weather, still resolving into a pattern";
}

function renderMap(rankedIdeas) {
  if (rankedIdeas.length === 0) {
    constellationMap.innerHTML = "";
    mapEmptyState.hidden = false;
    return;
  }

  mapEmptyState.hidden = true;

  const gridLines = [120, 240, 360, 480, 600]
    .map((x) => `<line class="map-grid-line" x1="${x}" y1="42" x2="${x}" y2="418"></line>`)
    .join("");

  const horizontalLines = [110, 190, 270, 350]
    .map((y) => `<line class="map-grid-line" x1="56" y1="${y}" x2="664" y2="${y}"></line>`)
    .join("");

  const axes = `
    <line class="map-axis" x1="56" y1="418" x2="664" y2="418"></line>
    <line class="map-axis" x1="56" y1="42" x2="56" y2="418"></line>
    <text class="map-label" x="670" y="434">Wonder</text>
    <text class="map-label" x="18" y="58" transform="rotate(-90 18 58)">Leverage</text>
  `;

  const points = rankedIdeas.map((idea, index) => {
    const x = scale(idea.wonder, 1, 10, 84, 632) + index * 7;
    const y = scale(idea.leverage, 1, 10, 390, 78) - index * 5;

    return {
      ...idea,
      x,
      y,
    };
  });

  const connectionPath = points
    .slice(0, Math.min(4, points.length))
    .map((point) => `${point.x},${point.y}`)
    .join(" ");

  constellationMap.innerHTML = `
    ${gridLines}
    ${horizontalLines}
    ${axes}
    ${
      points.length > 1
        ? `<polyline class="map-connection" points="${connectionPath}"></polyline>`
        : ""
    }
    ${points.map(renderStar).join("")}
  `;
}

function renderStar(point) {
  const tone = point.classification.tone;
  const color = toneColors[tone];
  const haloRadius = 13 + point.obsession * 2.2;
  const coreRadius = 6 + (11 - point.difficulty) * 0.8;
  const ringRadius = haloRadius * 0.58;

  return `
    <g transform="translate(${point.x} ${point.y})">
      <circle class="star-halo" r="${haloRadius}" fill="${color}"></circle>
      <circle class="star-ring" r="${ringRadius}"></circle>
      <circle class="star-core" r="${coreRadius}" fill="${color}"></circle>
      <text class="star-label" x="0" y="-${haloRadius + 12}">${escapeHtml(point.title)}</text>
      <text class="star-subtitle" x="0" y="${haloRadius + 18}">
        ${escapeHtml(point.classification.label)} · ${point.metrics.destiny}
      </text>
    </g>
  `;
}

function startEditing(id) {
  const idea = state.ideas.find((entry) => entry.id === id);

  if (!idea) {
    return;
  }

  state.editingId = id;
  titleInput.value = idea.title;
  premiseInput.value = idea.premise;
  firstMoveInput.value = idea.firstMove;

  sliderIds.forEach((sliderId) => {
    const slider = document.querySelector(`#${sliderId}`);
    const output = document.querySelector(`#${sliderId}-output`);
    slider.value = String(idea[sliderId]);
    output.textContent = String(idea[sliderId]);
  });

  renderEditingState();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function cancelEditing() {
  state.editingId = null;
  form.reset();
  applyDefaultSliders();
  renderEditingState();
}

function deleteIdea(id) {
  state.ideas = state.ideas.filter((idea) => idea.id !== id);

  if (state.editingId === id) {
    cancelEditing();
  }

  saveState();
  render();
}

function loadSampleIdeas() {
  if (state.ideas.length > 0 && !window.confirm("Replace the current constellation with the sample one?")) {
    return;
  }

  state = {
    ideas: sampleIdeas.map((idea) => ({ ...idea, id: createId() })),
    editingId: null,
  };
  form.reset();
  applyDefaultSliders();
  saveState();
  render();
}

function addSurpriseIdea() {
  const surpriseIdea = generateSurpriseIdea();
  state.ideas = [surpriseIdea, ...state.ideas];
  saveState();
  render();
}

function generateSurpriseIdea() {
  const prefixes = ["Glass", "Moon", "Signal", "River", "Velvet", "Feral", "Sunless", "Cinder"];
  const nouns = ["Observatory", "Choir", "Workshop", "Archive", "Garden", "Engine", "Parade", "Lantern"];
  const verbs = ["translates", "gathers", "orchestrates", "archives", "teaches", "stages"];
  const subjects = [
    "private rituals into shared artifacts",
    "small signals into visible patterns",
    "abandoned ideas into reusable fuel",
    "ambient data into memorable experiences",
    "questions into maps that beg for action",
  ];
  const title = `${pick(prefixes)} ${pick(nouns)}`;
  const premise = `A project that ${pick(verbs)} ${pick(subjects)} without sanding off the mystery that made it worth building.`;
  const firstMove = `Design one unforgettable screen for ${title} and test whether it changes how you see the problem.`;

  return {
    id: createId(),
    title,
    premise,
    firstMove,
    wonder: randomBetween(6, 10),
    leverage: randomBetween(4, 9),
    difficulty: randomBetween(3, 8),
    obsession: randomBetween(6, 10),
    risk: randomBetween(2, 8),
  };
}

function exportManifesto() {
  const rankedIdeas = rankIdeas(state.ideas);
  const lines = [];

  lines.push("# Asterism Manifesto");
  lines.push("");
  lines.push(`Generated: ${new Date().toLocaleString()}`);
  lines.push("");

  if (rankedIdeas.length === 0) {
    lines.push("No stars yet.");
  } else {
    lines.push("## North Star");
    lines.push("");
    lines.push(`- Title: ${rankedIdeas[0].title}`);
    lines.push(`- Classification: ${rankedIdeas[0].classification.label}`);
    lines.push(`- Destiny: ${rankedIdeas[0].metrics.destiny}`);
    lines.push(`- Premise: ${rankedIdeas[0].premise}`);
    lines.push(`- First move: ${rankedIdeas[0].firstMove}`);
    lines.push("");
    lines.push("## Manifesto");
    lines.push("");
    buildPlainManifesto(rankedIdeas).forEach((line) => lines.push(`- ${line}`));
    lines.push("");
    lines.push("## Expedition");
    lines.push("");
    buildExpedition(rankedIdeas[0]).forEach((step, index) => lines.push(`${index + 1}. ${step}`));
    lines.push("");
    lines.push("## Ranked Stars");
    lines.push("");
    rankedIdeas.forEach((idea, index) => {
      lines.push(
        `${index + 1}. ${idea.title} | ${idea.classification.label} | Destiny ${idea.metrics.destiny} | Pull ${idea.metrics.pull} | Momentum ${idea.metrics.momentum}`,
      );
    });
  }

  const blob = new Blob([`${lines.join("\n")}\n`], { type: "text/markdown;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `asterism-manifesto-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
}

function buildPlainManifesto(rankedIdeas) {
  if (rankedIdeas.length === 0) {
    return ["The sky is blank on purpose. Name a desire and it stops being fog."];
  }

  const [topIdea, secondIdea, thirdIdea] = rankedIdeas;

  return [
    `Build the thing that makes you lean forward. Right now that is ${topIdea.title}.`,
    secondIdea
      ? `Let ${secondIdea.title} stabilize the main bet instead of competing with it.`
      : "Mass arrives after motion.",
    thirdIdea
      ? `${thirdIdea.title} stays in orbit as a provocation for the next cycle.`
      : "Protect the strange parts before optimization sands them down.",
  ];
}

function resetConstellation() {
  if (!window.confirm("Clear every star and start with an empty sky?")) {
    return;
  }

  state = {
    ideas: [],
    editingId: null,
  };
  form.reset();
  applyDefaultSliders();
  saveState();
  render();
}

function createId() {
  if (window.crypto && "randomUUID" in window.crypto) {
    return window.crypto.randomUUID();
  }

  return `idea-${Math.random().toString(36).slice(2, 10)}`;
}

function roundToTenth(value) {
  return Math.round(value * 10) / 10;
}

function scale(value, inMin, inMax, outMin, outMax) {
  return outMin + ((value - inMin) / (inMax - inMin)) * (outMax - outMin);
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_PUBLIC_KEY = "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY";

const form = document.querySelector("#score-form");
const scoreInput = document.querySelector("#crs-score");
const submitButton = document.querySelector("#submit-button");
const submitStatus = document.querySelector("#submit-status");
const setupNotice = document.querySelector("#setup-notice");
const distribution = document.querySelector("#distribution");
const totalCount = document.querySelector("#total-count");
const resultsStatus = document.querySelector("#results-status");
const previewScore = document.querySelector("#preview-score");
const previewBand = document.querySelector("#preview-band");
const previewCount = document.querySelector("#preview-count");

const scores = Array.from({ length: 101 }, (_, index) => 500 + index);
const scoreBands = [
  { label: "500", minimum: 500, maximum: 500 },
  ...Array.from({ length: 10 }, (_, index) => {
    const minimum = 501 + index * 10;
    return { label: `${minimum}–${minimum + 9}`, minimum, maximum: minimum + 9 };
  })
];

const isConfigured =
  SUPABASE_URL.startsWith("https://") &&
  SUPABASE_PUBLIC_KEY !== "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY";
let countsByScore = null;

function setStatus(element, message, kind = "") {
  element.textContent = message;
  element.classList.toggle("error", kind === "error");
  element.classList.toggle("success", kind === "success");
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

function getBandForScore(score) {
  return scoreBands.find((band) => score >= band.minimum && score <= band.maximum);
}

function validateDistribution(data) {
  if (!Array.isArray(data) || data.length !== scores.length) {
    throw new Error("The results service returned an unexpected response.");
  }

  return data.map((row, index) => {
    const score = Number(row?.crs_score);
    const count = Number(row?.candidate_count);
    if (score !== scores[index] || !Number.isSafeInteger(count) || count < 0) {
      throw new Error("The results service returned an invalid score count.");
    }
    return { score, count };
  });
}

function updateScorePreview() {
  const rawScore = scoreInput.value.trim();
  const score = Number(rawScore);
  const isValidScore = rawScore !== "" && Number.isInteger(score) && score >= 500 && score <= 600;

  document.querySelectorAll(".score-row").forEach((row) => {
    row.dataset.selected = String(isValidScore && Number(row.dataset.score) === score);
  });

  if (!isValidScore) {
    previewScore.textContent = "—";
    previewBand.textContent = rawScore ? "Enter a whole-number score from 500 to 600." : "Enter your score on the left to see its range.";
    previewCount.textContent = "Your score is only submitted when you select “Submit anonymously.”";
    return;
  }

  const band = getBandForScore(score);
  previewScore.textContent = `CRS ${score}`;
  previewBand.textContent = `Score band: ${band.label}`;
  if (countsByScore === null) {
    previewCount.textContent = "Live response counts will appear here after the survey is connected.";
    return;
  }

  const currentCount = countsByScore.get(score);
  previewCount.textContent = `${currentCount.toLocaleString()} current responses at this score. Submitting would add one response.`;
}

function createScoreRow(score, count, maximumCount) {
  const row = document.createElement("div");
  row.className = "score-row";
  row.dataset.score = String(score);
  row.dataset.selected = "false";

  const value = document.createElement("span");
  value.className = "score-value";
  value.textContent = String(score);

  const track = document.createElement("span");
  track.className = "bar-track";
  track.setAttribute("aria-hidden", "true");

  const bar = document.createElement("span");
  bar.className = "bar";
  bar.style.setProperty("--bar-width", `${maximumCount === 0 ? 0 : (count / maximumCount) * 100}%`);
  track.append(bar);

  const countLabel = document.createElement("span");
  countLabel.className = "count";
  countLabel.textContent = `${count.toLocaleString()} ${count === 1 ? "response" : "responses"}`;

  row.append(value, track, countLabel);
  return row;
}

function renderDistribution(rows) {
  countsByScore = new Map(rows.map(({ score, count }) => [score, count]));
  const maximumCount = Math.max(0, ...rows.map(({ count }) => count));
  const total = rows.reduce((sum, { count }) => sum + count, 0);
  const fragment = document.createDocumentFragment();

  for (const band of scoreBands) {
    const bandRows = rows.filter(({ score }) => score >= band.minimum && score <= band.maximum);
    const bandTotal = bandRows.reduce((sum, { count }) => sum + count, 0);
    const details = document.createElement("details");
    details.className = "score-band";

    const summary = document.createElement("summary");
    const label = document.createElement("span");
    label.textContent = band.label;
    const count = document.createElement("span");
    count.className = "band-count";
    count.textContent = `${bandTotal.toLocaleString()} ${bandTotal === 1 ? "response" : "responses"}`;
    summary.append(label, count);

    const scoreList = document.createElement("ol");
    scoreList.className = "score-list";
    for (const row of bandRows) {
      const item = document.createElement("li");
      item.append(createScoreRow(row.score, row.count, maximumCount));
      scoreList.append(item);
    }

    details.append(summary, scoreList);
    fragment.append(details);
  }

  distribution.replaceChildren(fragment);
  totalCount.textContent = `Responses: ${total.toLocaleString()}`;
  setStatus(resultsStatus, total === 0 ? "No submissions in the last 30 days yet." : "");
  updateScorePreview();
}

async function loadDistribution() {
  setStatus(resultsStatus, "Loading recent results…");
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_crs_score_counts`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLIC_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
      "Content-Type": "application/json"
    },
    body: "{}"
  });

  if (!response.ok) {
    throw new Error(`Could not load results (HTTP ${response.status}).`);
  }

  renderDistribution(validateDistribution(await response.json()));
}

async function submitScore(score) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/crs_survey_responses`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLIC_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLIC_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify({ crs_score: score })
  });

  if (!response.ok) {
    throw new Error(`Your score could not be submitted (HTTP ${response.status}).`);
  }
}

scoreInput.addEventListener("input", updateScorePreview);

if (!isConfigured) {
  setupNotice.hidden = false;
  setupNotice.textContent = "The survey is in preview mode. The site owner must connect Supabase before submissions and shared results are available.";
  setStatus(resultsStatus, "Connect Supabase to load results.");
} else {
  submitButton.disabled = false;
  loadDistribution().catch((error) => {
    setStatus(resultsStatus, `Could not load results: ${getErrorMessage(error)}`, "error");
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const score = Number(scoreInput.value);
  if (!Number.isInteger(score) || score < 500 || score > 600) {
    scoreInput.setCustomValidity("Enter a whole-number CRS score from 500 to 600.");
    scoreInput.reportValidity();
    return;
  }
  scoreInput.setCustomValidity("");

  submitButton.disabled = true;
  setStatus(submitStatus, "Submitting…");

  try {
    await submitScore(score);
    form.reset();
    updateScorePreview();
    setStatus(submitStatus, "Thanks—your score was added to the community results.", "success");
    try {
      await loadDistribution();
    } catch (error) {
      setStatus(resultsStatus, `Your score was submitted, but results could not be refreshed: ${getErrorMessage(error)}`, "error");
    }
  } catch (error) {
    setStatus(submitStatus, getErrorMessage(error), "error");
  } finally {
    submitButton.disabled = !isConfigured;
  }
});

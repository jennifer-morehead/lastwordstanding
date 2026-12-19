import {
  AnalyticsEventRequest,
  AnalyticsSummaryResponse,
  DailyRuleResponse,
  EndRunScoreRequest,
  EndRunScoreResponse,
  InitResponse,
  LeaderboardResponse,
  RunMetrics,
  ScoreBreakdown,
  SubmitScoreResponse,
} from "../../shared/types/api";
import computerWordList from "../../shared/computer-wordlist.json";
import {
  THEME_BONUS,
  formatThemeBonus,
  THEMES,
  getThemeWords,
} from "../../shared/theme";
import startWords from "../../shared/wordlist.json";
import wordListData from "word-list-json/words.json";

// Build a Set for O(1) lookups - filter to reasonable game words (2-10 letters)
const validWords = new Set<string>(
  (wordListData.words as string[])
    .filter((w: string) => w.length >= 2 && w.length <= 10)
    .map((w: string) => w.toUpperCase()),
);

// Frequency-ranked common words, intersected with the accepted game
// dictionary and filtered for computer-safe responses. Player submissions
// continue to use the broader dictionary above.
const computerWords = computerWordList.map((word) => word.toUpperCase());

const ADMIN_USERNAME = "theotherchupe";

let currentRuleLetter = "S";
let ruleLoaded = false;
let activeTheme: DailyRuleResponse["theme"];
let personalBest: number | undefined;
let postLead: number | undefined;

function formatUsername(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "u/player123";
  if (/^u\//i.test(trimmed)) return trimmed;
  return `u/${trimmed}`;
}

function normalizeUsername(name: string | null | undefined): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/^u\//, "");
}

function isAdminUsername(name: string | null | undefined): boolean {
  return normalizeUsername(name) === ADMIN_USERNAME;
}

function formatRuleText(letter: string): string {
  return `No words ending in '${letter}'`;
}

function updatePostChallenge() {
  const heading = document.getElementById("daily-rule-heading");
  const description = document.getElementById("daily-rule-text");
  const bonus = document.getElementById("theme-bonus-copy");
  const categoryScoringCopy = document.getElementById("category-scoring-copy");
  document.getElementById("post-challenge")?.classList.toggle("is-bonus", Boolean(activeTheme));
  const scoring = document.getElementById("theme-scoring");
  const breakdown = document.getElementById("breakdown-theme-row");

  if (heading) heading.textContent = activeTheme ? "BONUS POINTS" : "TODAY’S RULE";
  if (description) {
    description.textContent = activeTheme ? formatThemeBonus(activeTheme) : formatRuleText(currentRuleLetter);
  }
  if (bonus) {
    bonus.hidden = !activeTheme;
    bonus.textContent = activeTheme ? "Any valid word counts." : "";
  }
  if (scoring) scoring.hidden = !activeTheme;
  if (categoryScoringCopy) {
    categoryScoringCopy.textContent = activeTheme
      ? `${formatThemeBonus(activeTheme)}. Any valid word counts.`
      : "";
  }
  if (breakdown) breakdown.hidden = !activeTheme;
}

async function loadDailyRule(): Promise<void> {
  if (ruleLoaded) return;

  try {
    const response = await fetch("/api/daily-rule");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as DailyRuleResponse;
    activeTheme = data.theme;
    currentRuleLetter = (data.letter || "S").toUpperCase();
    ruleLoaded = true;
  } catch (error) {
    console.warn("Failed to load daily rule:", error);
  }

  updatePostChallenge();
}

function renderScoreTarget() {
  const target = document.getElementById("score-target");
  if (!target) return;

  const score = personalBest ?? postLead;
  target.hidden = currentScreen !== "gameplay" || score === undefined;
  target.textContent = score === undefined
    ? ""
    : `${personalBest === undefined ? "Top score" : "Your best"}: ${score}`;
}

async function loadPostLead() {
  try {
    const response = await fetch("/api/leaderboard?top=1");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as LeaderboardResponse;
    postLead = data.entries[0]?.score;
    renderScoreTarget();
  } catch (error) {
    console.warn("Failed to load top score:", error);
  }
}

// ============================================================================
// GAME STATE SYSTEM
// ============================================================================

type GameScreen = "home" | "gameplay" | "gameover" | "leaderboard" | "scoring";
let currentScreen: GameScreen = "home";

function updateSharedHeader(screen: GameScreen) {
  const appHeader = document.getElementById("app-header");
  appHeader?.classList.toggle("is-home", screen === "home");
  appHeader?.classList.toggle("is-gameover", screen === "gameover");

  const navButton = document.getElementById(
    "app-header-nav",
  ) as HTMLButtonElement | null;
  const navLabel = document.getElementById("app-header-nav-label");
  const navIcon = document.getElementById("app-header-nav-icon");
  if (!navButton || !navLabel || !navIcon) return;

  if (screen === "gameplay") {
    navButton.hidden = false;
    navIcon.textContent = "×";
    navLabel.textContent = "Exit";
    navButton.setAttribute("aria-label", "Exit current run");
  } else if (screen === "leaderboard" || screen === "scoring") {
    navButton.hidden = false;
    navIcon.textContent = "←";
    navLabel.textContent = "Back";
    navButton.setAttribute("aria-label", "Back to home");
  } else {
    navButton.hidden = true;
    navButton.setAttribute("aria-label", "");
  }
}

/**
 * Show a specific screen and hide all others
 */
function showScreen(screen: GameScreen) {
  if (screen !== "gameplay") clearScoreFeedback();
  currentScreen = screen;
  const screens = [
    "home-screen",
    "gameplay-screen",
    "gameover-screen",
    "leaderboard-screen",
    "scoring-screen",
  ];

  screens.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = id === `${screen}-screen` ? "block" : "none";
  });

  updateSharedHeader(screen);
  renderScoreTarget();

  if (screen === "leaderboard") {
    fetchLeaderboard();
  }

  if (screen === "home" && isAdminUser) {
    void loadAdminAnalytics();
  }
}

// ============================================================================
// TIMER MANAGEMENT
// ============================================================================

const WORD_TIME_LIMIT = 7; // seconds per word
const COMPUTER_DELAY_MIN_MS = 600;
const COMPUTER_DELAY_MAX_MS = 1400;
const KEYBOARD_LAYOUT = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM⌫"];

let timeRemaining = WORD_TIME_LIMIT;
let timerInterval: NodeJS.Timeout | null = null;
let lastCompletedScore = 0;
let lastCompletedRunToken = 0;
let usedWords: Set<string> = new Set(); // Track words to prevent repeats
let lastWordLastLetter = ""; // Track the letter the next word must start with
let isGameActive = false;
let isComputerThinking = false;
let gameSessionToken = 0;
let isVirtualKeyboardMode = false;
let virtualKeyboardButtons: HTMLButtonElement[] = [];
let playerSubmittedWords: string[] = [];
let lastAcceptedWord = "";
let playerTurnStartedAt: number | null = null;
let playerSubmitDurationsMs: number[] = [];
let invalidSubmissions = 0;
let isAdminUser = false;

function setAdminPanelVisibility(visible: boolean) {
  const panel = document.getElementById("admin-panel");
  if (!panel) return;

  panel.hidden = !visible;
  panel.classList.toggle("is-visible", visible);
}

function updateAdminPanelStatus(text: string) {
  const status = document.getElementById("admin-panel-status");
  if (status) {
    status.textContent = text;
  }
}

function formatAverageSubmitTime(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function renderAnalyticsSummary(summary: AnalyticsSummaryResponse) {
  const gameOpens = document.getElementById("analytics-game-opens");
  const playClicks = document.getElementById("analytics-play-clicks");
  const repeatPlayers = document.getElementById("analytics-repeat-players");
  const averageWords = document.getElementById("analytics-average-words");
  const averageSubmit = document.getElementById("analytics-average-submit");
  const topWords = document.getElementById("analytics-top-words");
  const setMetric = (id: string, value: string) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };
  const decimal = (n: number | null) => n == null ? "—" : n.toFixed(1);
  const percent = (n: number | null) => n == null ? "—" : `${(n * 100).toFixed(1)}%`;

  setMetric("analytics-average-words-run", decimal(summary.averageWordsPerRun));
  setMetric("analytics-replay-rate", percent(summary.replayRate));
  setMetric("analytics-measured-runs", String(summary.measuredRuns ?? 0));
  setMetric("analytics-first-timeouts", summary.firstTurnTimeouts == null
    ? "—"
    : `${summary.firstTurnTimeouts} (${percent(summary.firstTurnTimeouts / summary.measuredRuns)})`);
  setMetric("analytics-invalid-submissions", summary.invalidSubmissions == null
    ? "—"
    : String(summary.invalidSubmissions));
  setMetric("analytics-category-rate", percent(summary.categoryBonusRate));
  setMetric("analytics-average-category", decimal(summary.averageCategoryBonusesPerRun));
  setMetric("analytics-category-runs", String(summary.measuredCategoryRuns ?? 0));

  if (gameOpens) gameOpens.textContent = `${summary.gameOpens}`;
  if (playClicks) playClicks.textContent = `${summary.playClicks}`;
  if (repeatPlayers) repeatPlayers.textContent = `${summary.repeatPlayers}`;
  if (averageWords) {
    averageWords.textContent = summary.averageWordsPerPlayer.toFixed(1);
  }
  if (averageSubmit) {
    averageSubmit.textContent = formatAverageSubmitTime(
      summary.averageSubmitTimeMs,
    );
  }

  if (topWords) {
    if (summary.mostCommonWords.length === 0) {
      topWords.textContent = "No data yet.";
    } else {
      topWords.textContent = summary.mostCommonWords
        .map((entry) => `${entry.word} (${entry.count})`)
        .join(" • ");
    }
  }

  updateAdminPanelStatus("Metrics are for this post only.");
}

async function fetchAnalyticsSummary() {
  const response = await fetch("/api/analytics/summary");
  if (!response.ok) {
    throw new Error(
      `Failed to load analytics summary: HTTP ${response.status}`,
    );
  }

  return (await response.json()) as AnalyticsSummaryResponse;
}

async function loadAdminAnalytics() {
  if (!isAdminUser) return;

  updateAdminPanelStatus("Loading analytics...");

  try {
    const summary = await fetchAnalyticsSummary();
    renderAnalyticsSummary(summary);
  } catch (error) {
    console.warn("Failed to load analytics summary:", error);
    updateAdminPanelStatus("Metrics unavailable right now.");
  }
}

async function trackAnalyticsEvent(event: AnalyticsEventRequest["event"]) {
  const payload: AnalyticsEventRequest = { event };

  try {
    await fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    console.warn("Failed to track analytics event:", error);
  }
}

function getChainBonus(basePoints: number): number {
  if (basePoints >= 10) return 2;
  if (basePoints >= 5) return 1;
  return 0;
}

function getLocalScoreBreakdown(playerWords: readonly string[]): ScoreBreakdown {
  const basePoints = playerWords.length;
  const chainBonus = getChainBonus(basePoints);
  const themeBonus = getThemeWords(activeTheme, playerWords).length * THEME_BONUS;
  return {
    basePoints,
    chainBonus,
    rareWordBonus: 0,
    themeBonus,
    totalPoints: basePoints + chainBonus + themeBonus,
  };
}

function updateScoreBreakdownDisplay(breakdown: ScoreBreakdown) {
  const baseEl = document.getElementById("breakdown-base");
  const chainEl = document.getElementById("breakdown-chain");
  const rareEl = document.getElementById("breakdown-rare");
  const themeEl = document.getElementById("breakdown-theme");
  const totalEl = document.getElementById("breakdown-total");

  if (baseEl) baseEl.textContent = `${breakdown.basePoints}`;
  if (chainEl) chainEl.textContent = `+${breakdown.chainBonus}`;
  if (rareEl) rareEl.textContent = `+${breakdown.rareWordBonus}`;
  if (themeEl) themeEl.textContent = `+${breakdown.themeBonus ?? 0}`;
  if (totalEl) totalEl.textContent = `${breakdown.totalPoints}`;
}

function updateEndingWordDisplay(word: string) {
  const endingWordEl = document.getElementById("ending-word");
  if (endingWordEl) {
    endingWordEl.textContent = word;
  }
}
// One short feedback slot per accepted word, with no animation queue.
let scoreFeedbackTimer: ReturnType<typeof setTimeout> | undefined;
let scoreAnimations: Animation[] = [];

function cancelScoreAnimations() {
  scoreAnimations.forEach((animation) => animation.cancel());
  scoreAnimations = [];
}

function animateScore(element: HTMLElement | null, frames: Keyframe[], duration: number) {
  if (!element?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  scoreAnimations.push(element.animate(frames, { duration, easing: "ease-out" }));
}

function clearScoreFeedback() {
  clearTimeout(scoreFeedbackTimer);
  scoreFeedbackTimer = undefined;
  cancelScoreAnimations();
  const feedback = document.getElementById("score-feedback");
  if (feedback) {
    feedback.textContent = activeTheme ? `Bonus: ${formatThemeBonus(activeTheme)}` : "";
    feedback.classList.remove("is-earned");
  }
}

function showWordScore(before: ScoreBreakdown, after: ScoreBreakdown) {
  clearScoreFeedback();
  const feedback = document.getElementById("score-feedback");
  const points = document.getElementById("shared-points");
  const categoryDelta = (after.themeBonus ?? 0) - (before.themeBonus ?? 0);
  const chainDelta = after.chainBonus - before.chainBonus;

  if (feedback) {
    const rewards = [{ text: `+${after.basePoints - before.basePoints}`, className: "score-base-reward" }];
    if (categoryDelta > 0 && activeTheme) {
      const category = activeTheme === "animals" ? "Animal" : THEMES[activeTheme].name;
      rewards.push({ text: `${category} +${categoryDelta}`, className: "score-category-reward" });
    }
    if (chainDelta > 0) {
      rewards.push({ text: `Chain +${chainDelta}`, className: "score-chain-reward" });
    }
    const parts = rewards.map(({ text, className }) => {
      const span = document.createElement("span");
      span.className = className;
      span.textContent = text;
      return span;
    });
    feedback.replaceChildren(...parts);
    feedback.classList.add("is-earned");
    animateScore(feedback, [
      { opacity: 0.7, transform: "scale(0.7) translateY(3px)", offset: 0 },
      { opacity: 1, transform: "scale(1.16)", offset: 0.48 },
      { opacity: 1, transform: "scale(1)", offset: 1 },
    ], 300);
  }

  animateScore(points, [
    { transform: "scale(1)" },
    { transform: "scale(1.22)" },
    { transform: "scale(1)" },
  ], 340);
  scoreFeedbackTimer = setTimeout(clearScoreFeedback, 900);
}

function showRareScore(bonus: number) {
  if (bonus <= 0) return;
  cancelScoreAnimations();
  animateScore(document.getElementById("breakdown-total"), [
    { transform: "scale(1)" },
    { transform: "scale(1.08)" },
    { transform: "scale(1)" },
  ], 340);
  animateScore(document.getElementById("breakdown-rare")?.parentElement ?? null, [
    { backgroundColor: "#fff1d6" },
    { backgroundColor: "transparent" },
  ], 650);
}

function renderThemeResults(words: readonly string[]) {
  const result = document.getElementById("theme-result");
  const label = document.getElementById("theme-result-label");
  const values = document.getElementById("theme-result-words");
  if (!result || !label || !values) return;

  const matches = getThemeWords(activeTheme, words);
  const preview = matches.slice(0, 3);
  const remaining = matches.length - preview.length;

  result.hidden = matches.length === 0;
  label.textContent = matches.length === 1 ? "Bonus word:" : "Bonus words:";
  values.textContent = preview.join(", ") + (remaining > 0 ? ` +${remaining} more` : "");
}

function resetGameOverFeedback() {
  updateScoreBreakdownDisplay(getLocalScoreBreakdown([]));
  renderThemeResults([]);
  updateEndingWordDisplay("-");
}

async function fetchEndRunScore(
  playerWords: string[],
  endingWord: string,
  runMetrics: RunMetrics,
  submitDurationsMs: number[],
): Promise<EndRunScoreResponse> {
  const payload: EndRunScoreRequest = {
    playerWords,
    endingWord,
    submitDurationsMs,
    runMetrics,
  };

  const response = await fetch("/api/end-run-score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(
      `Failed to calculate end-run score: HTTP ${response.status}`,
    );
  }

  return (await response.json()) as EndRunScoreResponse;
}

async function finalizeRunScore(
  sessionToken: number,
  playerWords: string[],
  endingWord: string,
  runMetrics: RunMetrics,
  submitDurationsMs: number[],
) {
  let breakdown = getLocalScoreBreakdown(playerWords);
  let resolvedEndingWord = endingWord;

  try {
    const response = await fetchEndRunScore(playerWords, endingWord, runMetrics, submitDurationsMs);
    breakdown = response.breakdown;
    resolvedEndingWord = response.endingWord || endingWord;
    if (sessionToken === gameSessionToken) {
      updateScoreBreakdownDisplay(breakdown);
      updateEndingWordDisplay(resolvedEndingWord);
      updatePointsDisplay(breakdown.totalPoints);
      showRareScore(breakdown.rareWordBonus);
    }
  } catch (error) {
    console.warn("Falling back to local end-run score:", error);
  }

  try {
    const result = await persistScore(breakdown.totalPoints);
    if (sessionToken === gameSessionToken) {
      updateGameOverMessage(result, breakdown.totalPoints);
    }

    const savedBest = Math.max(result.previousBest ?? 0, breakdown.totalPoints);
    personalBest = Math.max(personalBest ?? 0, savedBest);
    renderScoreTarget();
  } catch (err) {
    console.warn("Failed to persist score:", err);
  }

  if (sessionToken === lastCompletedRunToken) {
    lastCompletedScore = breakdown.totalPoints;
  }

  if (sessionToken !== gameSessionToken) {
    return;
  }

  updateScoreBreakdownDisplay(breakdown);
  updateEndingWordDisplay(resolvedEndingWord);
  updatePointsDisplay(breakdown.totalPoints);
}

/**
 * Get the last letter of a word
 */
function getLastLetter(word: string): string {
  return word.slice(-1).toUpperCase();
}

/**
 * Validate a submitted word
 * Returns { valid: boolean, error: string | null }
 */
function validateWord(word: string): { valid: boolean; error: string | null } {
  const upperWord = word.toUpperCase();

  // Check if word is empty
  if (!upperWord || upperWord.trim().length === 0) {
    return { valid: false, error: "Please enter a word" };
  }

  // Check if word starts with the required letter when there is one
  if (lastWordLastLetter && !upperWord.startsWith(lastWordLastLetter)) {
    return {
      valid: false,
      error: `❌ Must start with '${lastWordLastLetter}'`,
    };
  }

  // Check if word has been used before
  if (usedWords.has(upperWord)) {
    return { valid: false, error: "❌ Word already used in this chain" };
  }

  // Check today's special rule: no words ending in 'S'
  if (!activeTheme && upperWord.endsWith(currentRuleLetter)) {
    return {
      valid: false,
      error: `❌ No words ending in '${currentRuleLetter}' (today's rule!)`,
    };
  }

  return { valid: true, error: null };
}

/**
 * Check if a word is in our dictionary
 * Returns true if valid, false if not found
 */
function isInWordList(word: string): boolean {
  return validWords.has(word.toUpperCase());
}

/**
 * Show an error message to the user
 */
function showError(message: string) {
  const input = document.getElementById("word-input") as HTMLInputElement;
  const gameplayScreen = document.getElementById("gameplay-screen");
  const turnStatus = document.getElementById("turn-status");
  if (input) {
    // Add error styling to input
    input.classList.add("input-error");
    input.title = message;

    // Remove error styling after 2 seconds
    setTimeout(() => {
      input.classList.remove("input-error");
    }, 2000);
  }

  gameplayScreen?.classList.add("is-error");
  if (turnStatus) turnStatus.textContent = message.replace(/^❌\s*/, "");

  setTimeout(() => {
    gameplayScreen?.classList.remove("is-error");
    if (isGameActive && !isComputerThinking) {
      updateNextLetterHint(lastWordLastLetter);
    }
  }, 2000);

  // Show error in console or as visual feedback
  console.warn("Validation error:", message);
}

function setInputEnabled(enabled: boolean) {
  const input = document.getElementById(
    "word-input",
  ) as HTMLInputElement | null;
  const submitButton = document.getElementById(
    "submit-word",
  ) as HTMLButtonElement | null;

  if (input) input.disabled = !enabled;
  if (submitButton) submitButton.disabled = !enabled;
  setVirtualKeyboardEnabled(enabled);
}

function isLikelyMobileDevice(): boolean {
  return window.matchMedia("(max-width: 900px) and (pointer: coarse)").matches;
}

function setVirtualKeyboardEnabled(enabled: boolean) {
  virtualKeyboardButtons.forEach((button) => {
    button.disabled = !enabled;
  });

  const keyboard = document.getElementById("virtual-keyboard");
  if (keyboard) {
    keyboard.classList.toggle("is-disabled", !enabled);
  }
}

function applyVirtualKeyboardMode() {
  isVirtualKeyboardMode = isLikelyMobileDevice();

  const keyboard = document.getElementById("virtual-keyboard");
  const input = document.getElementById(
    "word-input",
  ) as HTMLInputElement | null;
  if (keyboard) {
    keyboard.classList.toggle("is-active", isVirtualKeyboardMode);
  }

  if (!input) return;

  if (isVirtualKeyboardMode) {
    input.readOnly = true;
    input.setAttribute("inputmode", "none");
    input.setAttribute("spellcheck", "false");
  } else {
    input.readOnly = false;
    input.removeAttribute("inputmode");
    input.removeAttribute("spellcheck");
  }
}

function appendLetterToInput(letter: string) {
  const input = document.getElementById(
    "word-input",
  ) as HTMLInputElement | null;
  if (!input || input.disabled) return;

  input.value = `${input.value}${letter}`;
  input.classList.remove("input-error");
}

function deleteLastLetterFromInput() {
  const input = document.getElementById(
    "word-input",
  ) as HTMLInputElement | null;
  if (!input || input.disabled || input.value.length === 0) return;

  input.value = input.value.slice(0, -1);
  input.classList.remove("input-error");
}

function clearInputValue() {
  const input = document.getElementById(
    "word-input",
  ) as HTMLInputElement | null;
  if (!input || input.disabled || input.value.length === 0) return;

  input.value = "";
  input.classList.remove("input-error");
}

function createKeyButton(label: string, ariaLabel: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "keyboard-key";
  button.textContent = label;
  button.setAttribute("aria-label", ariaLabel);
  return button;
}

function setupVirtualKeyboard() {
  const keyboard = document.getElementById("virtual-keyboard");
  if (!keyboard) return;

  keyboard.innerHTML = "";
  virtualKeyboardButtons = [];

  const rowClasses = ["keyboard-row-10", "keyboard-row-9", "keyboard-row-8"];

  KEYBOARD_LAYOUT.forEach((rowLetters, rowIndex) => {
    const row = document.createElement("div");
    row.className = `keyboard-row ${rowClasses[rowIndex]}`;

    rowLetters.split("").forEach((letter) => {
      const isBackspace = letter === "⌫";
      const key = createKeyButton(
        letter,
        isBackspace ? "Delete last letter" : `Letter ${letter}`,
      );

      if (isBackspace) {
        key.classList.add("keyboard-key-secondary");
        key.addEventListener("click", () => {
          deleteLastLetterFromInput();
        });
      } else {
        key.addEventListener("click", () => {
          appendLetterToInput(letter);
        });
      }

      virtualKeyboardButtons.push(key);
      row.appendChild(key);
    });

    keyboard.appendChild(row);
  });

  const actionRow = document.createElement("div");
  actionRow.className = "keyboard-row keyboard-row-actions";

  const clearKey = createKeyButton("CLEAR", "Clear current input");
  clearKey.classList.add("keyboard-key-secondary");
  clearKey.addEventListener("click", () => {
    clearInputValue();
  });

  const submitKey = createKeyButton("SUBMIT", "Submit current word");
  submitKey.classList.add("keyboard-key-action");
  submitKey.addEventListener("click", () => {
    void submitWord();
  });

  actionRow.appendChild(clearKey);
  actionRow.appendChild(submitKey);
  virtualKeyboardButtons.push(clearKey, submitKey);
  keyboard.appendChild(actionRow);

  applyVirtualKeyboardMode();
}

function updateNextLetterHint(requiredLetter: string) {
  const requiredLetterCopy = document.getElementById("required-letter-copy");
  const turnStatus = document.getElementById("turn-status");
  const input = document.getElementById("word-input") as HTMLInputElement | null;
  const letter = requiredLetter.toUpperCase();

  if (requiredLetterCopy) requiredLetterCopy.textContent = letter;
  if (input) input.setAttribute("aria-label", `Enter a word beginning with ${letter}`);
  if (turnStatus) {
    turnStatus.innerHTML = `Your turn - build from <strong id="required-letter-copy">${letter}</strong>`;
  }

  document.getElementById("gameplay-screen")?.classList.remove("is-computer-turn");
}

function showComputerThinking() {
  const turnStatus = document.getElementById("turn-status");
  if (turnStatus) turnStatus.textContent = "Computer is building the next link…";
  const gameplayScreen = document.getElementById("gameplay-screen");
  gameplayScreen?.classList.remove("is-urgent");
  gameplayScreen?.classList.add("is-computer-turn");
}

function showAcceptedHandoff() {
  const gameplayScreen = document.getElementById("gameplay-screen");
  gameplayScreen?.classList.remove("is-accepted");
  // Restart the brief acknowledgement when consecutive turns resolve quickly.
  window.requestAnimationFrame(() => {
    gameplayScreen?.classList.add("is-accepted");
    window.setTimeout(() => {
      gameplayScreen?.classList.remove("is-accepted");
    }, 450);
  });
}

function renderCurrentWord(word: string) {
  const currentWordDisplay = document.getElementById("current-word-display");
  if (!currentWordDisplay) return;

  const normalizedWord = word.toUpperCase();
  const stem = document.createElement("span");
  stem.className = "current-word-stem";
  stem.textContent = normalizedWord.slice(0, -1);

  const handoff = document.createElement("span");
  handoff.className = "handoff-letter";
  handoff.textContent = normalizedWord.slice(-1);

  currentWordDisplay.replaceChildren(stem, handoff);
  currentWordDisplay.setAttribute("aria-label", `Current word: ${normalizedWord}`);
}

function appendChainWord(
  word: string,
  source: "player" | "computer" | "start",
) {
  const wordChain = document.getElementById("word-chain");
  if (!wordChain) return;

  const chainWord = document.createElement("span");
  chainWord.className = "chain-word";

  wordChain.querySelectorAll(".chain-word-latest").forEach((item) => {
    item.classList.remove("chain-word-latest");
  });

  if (source === "computer" || source === "start") {
    chainWord.classList.add("chain-word-computer");
    chainWord.textContent = `🤖 ${word}`;
  } else {
    chainWord.textContent = `✓ ${word}`;
  }

  chainWord.classList.add("chain-word-latest");

  wordChain.appendChild(chainWord);
  wordChain.scrollLeft = wordChain.scrollWidth;
}

function getComputerDelayMs(): number {
  const spread = COMPUTER_DELAY_MAX_MS - COMPUTER_DELAY_MIN_MS;
  return COMPUTER_DELAY_MIN_MS + Math.floor(Math.random() * (spread + 1));
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function pickComputerWord(requiredLetter: string): string | null {
  const upperLetter = requiredLetter.toUpperCase();
  const candidates: string[] = [];

  for (const candidate of computerWords) {
    if (!candidate.startsWith(upperLetter)) continue;
    if (!activeTheme && candidate.endsWith(currentRuleLetter)) continue;
    if (usedWords.has(candidate)) continue;
    candidates.push(candidate);
  }

  if (candidates.length === 0) return null;
  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index] ?? null;
}

/**
 * Start the timer for a new word
 */
function startTimer() {
  timeRemaining = WORD_TIME_LIMIT;
  const exitConfirmation = document.getElementById("exit-confirmation");
  if (exitConfirmation && !exitConfirmation.hidden) {
    shouldResumeAfterExitPrompt = true;
    updateTimerDisplay();
    return;
  }
  resumeTimer();
}

function resumeTimer() {
  updateTimerDisplay();

  if (timerInterval) clearInterval(timerInterval);

  timerInterval = setInterval(() => {
    timeRemaining--;
    updateTimerDisplay();

    if (timeRemaining <= 0) {
      stopTimer();
      endGame("timeout");
    }
  }, 1000);
}

/**
 * Stop the timer
 */
function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

/**
 * Update the timer display in the UI
 */
function updateTimerDisplay() {
  const timerBottomElement = document.getElementById("game-timer-bottom");
  const gameplayScreen = document.getElementById("gameplay-screen");
  const text = `${timeRemaining}s`;
  if (timerBottomElement) {
    timerBottomElement.textContent = text;
  }
  gameplayScreen?.classList.toggle(
    "is-urgent",
    isGameActive && !isComputerThinking && timeRemaining <= 3,
  );
}

// GAME LOGIC
// ============================================================================

/**
 * End the game and transition to game over screen
 */
function endGame(endReason: RunMetrics["endReason"]) {
  if (!isGameActive) return;
  isGameActive = false;
  isComputerThinking = false;
  playerTurnStartedAt = null;
  gameSessionToken += 1;
  const sessionToken = gameSessionToken;
  stopTimer();

  const basePoints = playerSubmittedWords.length;
  const endingWord = (
    lastAcceptedWord ||
    playerSubmittedWords[playerSubmittedWords.length - 1] ||
    "N/A"
  ).toUpperCase();
  const optimisticBreakdown = getLocalScoreBreakdown(playerSubmittedWords);
  lastCompletedScore = optimisticBreakdown.totalPoints;
  lastCompletedRunToken = sessionToken;

  const gameoverMessage = document.getElementById("gameover-message");
  if (gameoverMessage) gameoverMessage.textContent = "";

  // Update game over screen
  const finalWordCountElement = document.getElementById("final-word-count");
  if (finalWordCountElement) {
    finalWordCountElement.textContent = `${basePoints} ${
      basePoints === 1 ? "word" : "words"
    } completed`;
  }

  updateEndingWordDisplay(endingWord);
  updateScoreBreakdownDisplay(optimisticBreakdown);
  renderThemeResults(playerSubmittedWords);

  // Ensure points shown on game over
  updatePointsDisplay(optimisticBreakdown.totalPoints);

  // Transition to game over screen
  showScreen("gameover");

  setInputEnabled(false);

  void finalizeRunScore(
    sessionToken,
    [...playerSubmittedWords],
    endingWord,
    { endReason, invalidSubmissions },
    [...playerSubmitDurationsMs],
  );
}

/**
 * Handle word submission
 */
async function submitWord() {
  if (!isGameActive || isComputerThinking) return;
  const input = document.getElementById("word-input") as HTMLInputElement;
  if (!input || input.disabled) return;
  const word = input.value.trim();

  if (!input.value.trim()) return;

  // Validate the word (sync checks first)
  const validation = validateWord(word);
  if (!validation.valid) {
    invalidSubmissions += 1;
    showError(validation.error || "Invalid word");
    return;
  }

  const upperWord = word.toUpperCase();

  // Check if it's a real English word
  if (!isInWordList(upperWord)) {
    invalidSubmissions += 1;
    showError("❌ Not a valid English word");
    return;
  }

  const previousScore = getLocalScoreBreakdown(playerSubmittedWords);

  // Add word to used words set
  usedWords.add(upperWord);
  playerSubmittedWords.push(upperWord);
  lastAcceptedWord = upperWord;

  if (playerTurnStartedAt !== null) {
    playerSubmitDurationsMs.push(Math.max(0, Date.now() - playerTurnStartedAt));
  }

  const requiredComputerStart = getLastLetter(upperWord);
  // During computer turn, this is the required start letter.
  lastWordLastLetter = requiredComputerStart;

  const nextScore = getLocalScoreBreakdown(playerSubmittedWords);
  updatePointsDisplay(nextScore.totalPoints);
  showWordScore(previousScore, nextScore);

  // Add to chain display
  appendChainWord(upperWord, "player");

  // Clear input
  if (input) input.value = "";

  // Update current word display
  renderCurrentWord(upperWord);
  showAcceptedHandoff();

  // Computer turn starts: pause timer and lock inputs.
  stopTimer();
  isComputerThinking = true;
  setInputEnabled(false);
  showComputerThinking();

  const activeSession = gameSessionToken;
  await wait(getComputerDelayMs());

  if (!isGameActive || activeSession !== gameSessionToken) {
    return;
  }

  const computerWord = pickComputerWord(requiredComputerStart);
  if (!computerWord) {
    isComputerThinking = false;
    endGame("computer_stuck");
    return;
  }

  usedWords.add(computerWord);
  lastWordLastLetter = getLastLetter(computerWord);
  lastAcceptedWord = computerWord;

  appendChainWord(computerWord, "computer");

  renderCurrentWord(computerWord);
  showAcceptedHandoff();

  updateNextLetterHint(lastWordLastLetter);
  isComputerThinking = false;
  setInputEnabled(true);
  playerTurnStartedAt = Date.now();
  if (!isVirtualKeyboardMode) {
    input.focus();
  }
  startTimer();
}

/**
 * Update points display across all screens
 */
function updatePointsDisplay(
  points = getLocalScoreBreakdown(playerSubmittedWords).totalPoints,
) {
  const pointsElements = document.querySelectorAll(
    "#shared-points, #player-points, #gameplay-points, #gameover-points",
  );
  pointsElements.forEach((el) => {
    el.textContent = points.toString();
  });
}

function pickRandomWord(words: string[]): string {
  if (words.length === 0) return "GAME";
  const index = Math.floor(Math.random() * words.length);
  return words[index] ?? "GAME";
}

async function fetchStartWord(): Promise<string> {
  const resp = await fetch("/api/start-word");
  if (!resp.ok) {
    throw new Error(`Failed to fetch start word: HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as { word?: string };
  return (data.word || "GAME").toUpperCase();
}

type LeaderboardEntry = LeaderboardResponse["entries"][number];

async function fetchLeaderboard(top = 10) {
  const list = document.getElementById("leaderboard-list");
  if (!list) return;

  list.innerHTML = '<div class="leaderboard-item">Loading...</div>';

  try {
    const resp = await fetch(`/api/leaderboard?top=${top}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = (await resp.json()) as LeaderboardResponse;
    // Ensure max 10 entries displayed
    renderLeaderboard((data.entries || []).slice(0, 10));
  } catch (err) {
    console.warn("Failed to load leaderboard:", err);
    list.innerHTML = '<div class="leaderboard-item">No entries yet.</div>';
  }
}

function renderLeaderboard(entries: LeaderboardEntry[]) {
  const list = document.getElementById("leaderboard-list");
  if (!list) return;

  if (entries.length === 0) {
    list.innerHTML = '<div class="leaderboard-item">No entries yet.</div>';
    return;
  }

  list.innerHTML = "";
  entries.forEach((entry, index) => {
    const item = document.createElement("div");
    item.className = "leaderboard-item";

    const rank = document.createElement("div");
    rank.className = "leaderboard-rank";
    if (index === 0) rank.classList.add("champion");
    if (index === 1) rank.classList.add("runner-up");
    if (index === 2) rank.classList.add("third-place");
    rank.textContent = `${index + 1}`;

    const player = document.createElement("div");
    player.className = "leaderboard-player";

    const name = document.createElement("span");
    name.className = "player-name";
    name.textContent = formatUsername(entry.username);

    player.appendChild(name);

    const score = document.createElement("div");
    score.className = "player-score";
    score.textContent = `${entry.score}`;

    item.appendChild(rank);
    item.appendChild(player);
    item.appendChild(score);
    list.appendChild(item);
  });
}

let shouldResumeAfterExitPrompt = false;

function openExitConfirmation() {
  if (!isGameActive || currentScreen !== "gameplay") return;

  const confirmation = document.getElementById("exit-confirmation");
  const keepPlayingButton = document.getElementById(
    "keep-playing-btn",
  ) as HTMLButtonElement | null;
  shouldResumeAfterExitPrompt = !isComputerThinking && timerInterval !== null;
  stopTimer();
  if (confirmation) confirmation.hidden = false;
  keepPlayingButton?.focus();
}

function closeExitConfirmation(resumePlay: boolean) {
  const confirmation = document.getElementById("exit-confirmation");
  if (confirmation) confirmation.hidden = true;

  if (
    resumePlay &&
    shouldResumeAfterExitPrompt &&
    isGameActive &&
    !isComputerThinking
  ) {
    resumeTimer();
    if (!isVirtualKeyboardMode) {
      document.getElementById("word-input")?.focus();
    }
  }
  shouldResumeAfterExitPrompt = false;
}

function abandonCurrentRun() {
  closeExitConfirmation(false);
  stopTimer();
  isGameActive = false;
  isComputerThinking = false;
  playerTurnStartedAt = null;
  gameSessionToken += 1;
  updatePointsDisplay(lastCompletedScore);
  setInputEnabled(false);
  showScreen("home");
}

// ============================================================================
// EVENT LISTENERS FOR SCREEN TRANSITIONS
// ============================================================================

async function startGame() {
  gameSessionToken += 1;
  void trackAnalyticsEvent("play_click");
  await loadDailyRule();
  stopTimer();
  isGameActive = true;
  isComputerThinking = false;
  timeRemaining = WORD_TIME_LIMIT;
  usedWords = new Set();
  lastWordLastLetter = "";
  playerSubmittedWords = [];
  clearScoreFeedback();
  lastAcceptedWord = "";
  playerTurnStartedAt = null;
  playerSubmitDurationsMs = [];
  invalidSubmissions = 0;

  document
    .getElementById("gameplay-screen")
    ?.classList.remove("is-error", "is-accepted", "is-computer-turn", "is-urgent");

  const wordChainEl = document.getElementById("word-chain");
  if (wordChainEl) wordChainEl.innerHTML = "";

  const wordInput = document.getElementById("word-input") as HTMLInputElement;
  if (wordInput) {
    wordInput.value = "";
    wordInput.classList.remove("input-error");
  }

  let startWord = "GAME";
  try {
    startWord = await fetchStartWord();
  } catch (error) {
    console.warn("Failed to fetch start word, using local list:", error);
    const words = startWords
      .map((word) => word.toUpperCase())
      .filter((word) => activeTheme || !word.endsWith(currentRuleLetter));
    startWord = pickRandomWord(words);
  }

  usedWords.add(startWord);
  lastWordLastLetter = getLastLetter(startWord);
  lastAcceptedWord = startWord;

  renderCurrentWord(startWord);

  updateNextLetterHint(lastWordLastLetter);

  appendChainWord(startWord, "start");
  resetGameOverFeedback();

  updatePointsDisplay();
  showScreen("gameplay");
  setInputEnabled(true);
  playerTurnStartedAt = Date.now();
  if (!isVirtualKeyboardMode) {
    wordInput?.focus();
  }
  startTimer();
}

function setupEventListeners() {
  const sharedNavButton = document.getElementById("app-header-nav");
  sharedNavButton?.addEventListener("click", () => {
    if (currentScreen === "gameplay") {
      openExitConfirmation();
    } else if (currentScreen === "leaderboard" || currentScreen === "scoring") {
      showScreen("home");
    }
  });

  const keepPlayingButton = document.getElementById("keep-playing-btn");
  keepPlayingButton?.addEventListener("click", () => {
    closeExitConfirmation(true);
  });

  const endRunButton = document.getElementById("end-run-btn");
  endRunButton?.addEventListener("click", abandonCurrentRun);

  document.querySelector("[data-exit-dismiss]")?.addEventListener("click", () => {
    closeExitConfirmation(true);
  });

  document.addEventListener("keydown", (event) => {
    const confirmation = document.getElementById("exit-confirmation");
    if (event.key === "Escape" && confirmation && !confirmation.hidden) {
      closeExitConfirmation(true);
    }
  });

  // Home Screen
  const startButton = document.getElementById("start-game");
  startButton?.addEventListener("click", () => {
    void startGame();
  });

  // Game Over Screen
  const playAgainButton = document.getElementById("play-again-btn");
  playAgainButton?.addEventListener("click", () => {
    void startGame();
  });

  const gameoverLeaderboardButton = document.getElementById(
    "gameover-leaderboard-btn",
  );
  gameoverLeaderboardButton?.addEventListener("click", () => {
    stopTimer();
    showScreen("leaderboard");
  });

  const homeLeaderboardButton = document.getElementById("leaderboard-btn");
  homeLeaderboardButton?.addEventListener("click", () => {
    stopTimer();
    showScreen("leaderboard");
  });

  const scoringButton = document.getElementById("scoring-btn");
  scoringButton?.addEventListener("click", () => {
    stopTimer();
    showScreen("scoring");
  });

  // Leaderboard and scoring screens
  const playNowButtons = document.querySelectorAll(
    ".play-now-btn",
  ) as NodeListOf<HTMLButtonElement>;
  playNowButtons.forEach((button) => {
    button.addEventListener("click", () => {
      void startGame();
    });
  });

  const homeButtons = document.querySelectorAll(
    ".home-btn",
  ) as NodeListOf<HTMLButtonElement>;
  homeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      stopTimer();
      showScreen("home");
    });
  });

  // Back to Home buttons
  const backButtons = document.querySelectorAll(
    ".back-arrow, .back-link",
  ) as NodeListOf<HTMLElement>;
  backButtons.forEach((button) => {
    button.addEventListener("click", (e) => {
      e.preventDefault();
      stopTimer();
      showScreen("home");
    });
  });

  // Submit word button
  const submitWordButton = document.getElementById("submit-word");
  submitWordButton?.addEventListener("click", () => {
    void submitWord();
  });

  // Allow Enter key to submit word
  const wordInput = document.getElementById("word-input") as HTMLInputElement;
  wordInput?.addEventListener("focus", () => {
    if (isVirtualKeyboardMode) {
      wordInput.blur();
    }
  });
  wordInput?.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      void submitWord();
    }
  });

  setupVirtualKeyboard();
  applyVirtualKeyboardMode();
  window.addEventListener("resize", applyVirtualKeyboardMode);
}

// ============================================================================
// GAME INITIALIZATION
// ============================================================================

/**
 * Fetch initial player data from the server
 */
async function initializeGame() {
  try {
    const response = await fetch("/api/init");
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = (await response.json()) as InitResponse;
    if (data.type === "init") {
      await loadDailyRule();
      personalBest = data.personalBest;
      if (personalBest === undefined) void loadPostLead();
      isAdminUser = isAdminUsername(data.username);
      setAdminPanelVisibility(isAdminUser);
      if (isAdminUser) {
        updateAdminPanelStatus("Loading analytics...");
      }

      // Update player info across all screens
      const playerNameElements = document.querySelectorAll(
        "#player-username, #gameplay-username, #gameover-username",
      );
      playerNameElements.forEach((el) => {
        el.textContent = formatUsername(data.username);
      });

      const pointsElements = document.querySelectorAll(
        "#player-points, #gameplay-points, #gameover-points",
      );
      pointsElements.forEach((el) => {
        el.textContent = data.count?.toString() || "0";
      });

      // Initialize to home screen
      // Prefer sessionStorage signal from splash
      try {
        const nextSession = sessionStorage.getItem("lw_nextScreen");
        const nextLocal = localStorage.getItem("lw_nextScreen");
        const next = nextSession || nextLocal;
        if (next === "leaderboard") {
          sessionStorage.removeItem("lw_nextScreen");
          localStorage.removeItem("lw_nextScreen");
          showScreen("leaderboard");
        } else {
          const params = new URLSearchParams(window.location.search);
          const requested = params.get("screen");
          if (requested === "leaderboard") {
            showScreen("leaderboard");
          } else if (
            requested === "game" ||
            requested === "gameplay" ||
            requested === "play"
          ) {
            // Start a fresh play session
            void startGame();
          } else {
            showScreen("home");
          }
        }
      } catch (e) {
        showScreen("home");
      }

      // Make sure points reflect current (new) game state
      updatePointsDisplay();
    } else {
      console.error("Invalid response type from /api/init", data);
    }
  } catch (error) {
    console.error("Error initializing game:", error);
  }
}

/**
 * Persist player's final score to the server daily leaderboard
 */
function updateGameOverMessage(result: SubmitScoreResponse, runScore: number) {
  const messageElement = document.getElementById("gameover-message");
  if (!messageElement) return;

  if (runScore === 0) {
    messageElement.textContent = "Shake it off. Go again.";
    return;
  }

  if (!result.updated && result.previousBest !== null) {
    const pointsBelowBest = result.previousBest - runScore;
    if (pointsBelowBest === 0) {
      messageElement.textContent = "You matched your personal best.";
    } else {
      const pointsToBeatBest = pointsBelowBest + 1;
      messageElement.textContent = `${pointsToBeatBest} more points would set a new personal best.`;
    }
    return;
  }

  if (result.previousBest === null && postLead !== undefined && runScore <= postLead) {
    const pointsToBeatLead = postLead - runScore + 1;
    const label = pointsToBeatLead === 1 ? "point" : "points";
    messageElement.textContent = `${pointsToBeatLead} more ${label} would beat the top score.`;
    return;
  }

  const rank = result.runRank;

  if (rank === 1) {
    messageElement.textContent = result.isPersonalBest
      ? "New personal best. You’re #1 today."
      : "You’re #1 today.";
  } else if (rank !== null && rank <= 3) {
    messageElement.textContent = result.isPersonalBest
      ? "New personal best. You made today’s top 3."
      : "You made today’s top 3.";
  } else if (rank !== null && rank <= 10) {
    messageElement.textContent = result.isPersonalBest
      ? "New personal best. You made today’s top 10."
      : "You made today’s top 10.";
  } else if (result.isPersonalBest) {
    messageElement.textContent = "New personal best.";
  } else if (result.pointsToTopTen !== null) {
    const pointsLabel = result.pointsToTopTen === 1 ? "point" : "points";
    messageElement.textContent = `${result.pointsToTopTen} more ${pointsLabel} to reach today’s top 10.`;
  } else {
    messageElement.textContent = "";
  }
}

async function persistScore(score: number): Promise<SubmitScoreResponse> {
  try {
    const response = await fetch("/api/submit-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ score }),
    });
    if (!response.ok) {
      throw new Error(`Failed to persist score: HTTP ${response.status}`);
    }
    return (await response.json()) as SubmitScoreResponse;
  } catch (error) {
    console.error("Error persisting score:", error);
    throw error;
  }
}

// Initialize event listeners and the game once the DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    setupEventListeners();
    initializeGame();
  });
} else {
  setupEventListeners();
  initializeGame();
}

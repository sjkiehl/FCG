const PLAY_TYPE_LABELS = {
  IR: "Inside Run",
  OR: "Outside Run",
  SP: "Short Pass",
  MP: "Middle Pass",
  LP: "Long Pass",
};

const PLAY_TYPE_PHRASES = {
  IR: "inside run",
  OR: "outside run",
  SP: "short pass",
  MP: "pass over the middle",
  LP: "long pass",
};

const SECONDS_PER_PLAY = 30;
const QUARTER_SECONDS = 15 * 60;

const PLAYS_PER_QUARTER = 30;


const PLAYS_PER_GAME = 120;

const START_YARD = 25;

const OPPOSITE_25 = 75;

const FG_DISTANCE = 35;

const FIELD_YARD_MARKERS = [

  { label: 10, yard: 10 },

  { label: 20, yard: 20 },

  { label: 30, yard: 30 },

  { label: 40, yard: 40 },

  { label: 50, yard: 50 },

  { label: 40, yard: 60 },

  { label: 30, yard: 70 },

  { label: 20, yard: 80 },

  { label: 10, yard: 90 },

];



const OFFENSE_POSITIONS = new Set(["OL", "RB", "WR", "TE", "QB"]);

const DEFENSE_POSITIONS = new Set(["DL", "LB", "CB", "SF", "DE"]);



let cards = [];

let decks = [];

let deckMechanicCardIds = new Map();

let gameState = null;



const DECK_MECHANIC_SLOTS = 4;



async function loadData() {

  try {

    const [cardsText, decksText] = await Promise.all([

      fetch("cards.csv").then((response) => {

        if (!response.ok) {

          throw new Error("cards.csv unavailable");

        }

        return response.text();

      }),

      fetch("decks.csv").then((response) => {

        if (!response.ok) {

          throw new Error("decks.csv unavailable");

        }

        return response.text();

      }),

    ]);

    cards = parseCsv(cardsText).map(rowToCard);

    decks = parseCsv(decksText).map(rowToDeck);

    buildDeckMechanicLookup();

    return;

  } catch {

    // Opening index.html directly cannot fetch local CSV files.

  }



  if (window.GAME_DATA) {

    cards = window.GAME_DATA.cards.map(rowToCard);

    decks = window.GAME_DATA.decks.map((deck) => ({

      team: deck.team,

      nickname: deck.nickname,

      cardIds: deck.cardIds,

    }));

    buildDeckMechanicLookup();

    return;

  }



  throw new Error("No game data found. Run update-data.ps1 or serve the folder over HTTP.");

}



function parseCsv(text) {

  const lines = text.trim().split(/\r?\n/);

  const headers = splitCsvLine(lines[0]);

  return lines.slice(1).map((line) => {

    const values = splitCsvLine(line);

    const row = {};

    headers.forEach((header, index) => {

      row[header] = values[index] ?? "";

    });

    return row;

  });

}



function splitCsvLine(line) {

  const values = [];

  let current = "";

  let inQuotes = false;



  for (let i = 0; i < line.length; i += 1) {

    const char = line[i];

    if (char === '"') {

      inQuotes = !inQuotes;

      continue;

    }

    if (char === "," && !inQuotes) {

      values.push(current.trim());

      current = "";

      continue;

    }

    current += char;

  }

  values.push(current.trim());

  return values;

}



function rowToCard(row) {

  return {

    id: Number(row.CARD),

    type: row.TYPE,

    position: row.POS,

    team: row.TEAM,

    player: row.PLAYER,

    ratings: {

      BLU: row.BLU,

      GRN: row.GRN,

      YLW: row.YLW,

      RED: row.RED,

    },

    outcomes: {

      IR: row.IR,

      OR: row.OR,

      SP: row.SP,

      MP: row.MP,

      LP: row.LP,

    },

    isOffense: OFFENSE_POSITIONS.has(row.POS),

    isDefense: DEFENSE_POSITIONS.has(row.POS),

    mechanic: row.MECHANIC?.trim() || null,

  };

}



function buildDeckMechanicLookup() {

  deckMechanicCardIds = new Map();



  decks.forEach((deck) => {

    deckMechanicCardIds.set(deck.team, new Set(deck.cardIds.slice(0, DECK_MECHANIC_SLOTS)));

  });

}



function isMechanicDeckCard(cardId, deckTeam) {

  return deckMechanicCardIds.get(deckTeam)?.has(cardId) ?? false;

}



function getCardTopBarInfo(card, deckTeam) {

  if (card.mechanic) {

    return { label: card.mechanic.toUpperCase(), variant: "mechanic" };

  }



  if (deckTeam && isMechanicDeckCard(card.id, deckTeam)) {

    return { label: "MECHANIC", variant: "mechanic" };

  }



  return null;

}



function getPlayTypeLabel(card) {

  return (PLAY_TYPE_LABELS[card.type] ?? card.type).toUpperCase();

}



function rowToDeck(row) {

  const cardIds = [];

  for (let i = 1; i <= 20; i += 1) {

    const raw = row[String(i)];

    const value = typeof raw === "string" ? raw.trim() : raw;

    if (value !== undefined && value !== null && value !== "") {

      cardIds.push(Number(value));

    }

  }

  return {

    team: row.TEAM,

    nickname: row.NOTES,

    cardIds,

  };

}



function getCardById(id) {

  return cards.find((card) => card.id === id);

}



function getAllDeckCards(deck) {

  return deck.cardIds.map(getCardById).filter(Boolean);

}



function getBallTeamDeck() {

  return gameState.ballTeam === "offenseTeam"

    ? gameState.offenseDeck

    : gameState.defenseDeck;

}



function getOtherTeamDeck() {

  return gameState.ballTeam === "offenseTeam"

    ? gameState.defenseDeck

    : gameState.offenseDeck;

}



function getPlayerDeck() {

  return gameState.offenseDeck;

}



function userOnOffense() {

  return gameState.ballTeam === "offenseTeam";

}



function getTeamDisplayName(teamKey) {

  return teamKey === "offenseTeam" ? gameState.offenseTeam : gameState.defenseTeam;

}



function drawRandomCards(pool, count) {

  const available = [...pool];

  const drawn = [];

  while (drawn.length < count && available.length > 0) {

    const index = Math.floor(Math.random() * available.length);

    drawn.push(available.splice(index, 1)[0]);

  }

  return drawn;

}



function resolvePlay(offenseCard, defenseCard, playType) {

  const defenseColor = defenseCard.outcomes[playType] ?? "RED";

  const rawYards = offenseCard.ratings[defenseColor];

  const isTurnover = defenseColor === "TO" || rawYards === "TO";



  if (isTurnover) {

    return {

      playType,

      defenseColor,

      offenseYardsValue: rawYards,

      yards: 0,

      isTurnover: true,

    };

  }



  const yards = Number(rawYards);

  return {

    playType,

    defenseColor,

    offenseYardsValue: rawYards,

    yards: Number.isFinite(yards) ? yards : 0,

    isTurnover: false,

  };

}



function clampYardLine(value) {

  return Math.max(0, Math.min(100, value));

}



function yardsToEndzone(yardLine = gameState.yardLine) {

  if (!gameState) {

    return 100 - yardLine;

  }

  return gameState.direction === 1 ? 100 - yardLine : yardLine;

}



function seriesYardsToGo(yardLine = gameState.yardLine) {

  return Math.min(10, yardsToEndzone(yardLine));

}



function capGainYards(yardLine, yards) {

  if (yards <= 0) {

    return yards;

  }

  return Math.min(yards, yardsToEndzone(yardLine));

}



function own25YardLine() {

  return gameState.direction === 1 ? START_YARD : OPPOSITE_25;

}



function applyYards(yardLine, yards) {

  return clampYardLine(yardLine + gameState.direction * yards);

}



function isTouchdown(yardLine) {

  return gameState.direction === 1 ? yardLine >= 100 : yardLine <= 0;

}



function canAttemptFieldGoal() {

  return yardsToEndzone() <= FG_DISTANCE;

}



function syncDirectionFromBallTeam() {

  gameState.direction = gameState.ballTeam === "offenseTeam" ? 1 : -1;

}



function flipBallTeam() {

  gameState.ballTeam = gameState.ballTeam === "offenseTeam"

    ? "defenseTeam"

    : "offenseTeam";

}



function changePossession({ yardLine }) {

  flipBallTeam();

  syncDirectionFromBallTeam();

  resetSeriesAt(yardLine);

}



function changePossessionAtOwn25() {

  flipBallTeam();

  syncDirectionFromBallTeam();

  resetSeriesAt(own25YardLine());

}



function formatClock(totalSeconds) {

  const minutes = Math.floor(totalSeconds / 60);

  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;

}



function getGameClock() {

  if (!gameState) {

    return { label: "Q1 · 15:00" };

  }



  if (gameState.gameOver || gameState.playNumber >= PLAYS_PER_GAME) {

    return { label: "FINAL" };

  }



  if (gameState.playNumber === 0) {

    return { label: "Q1 · 15:00" };

  }



  const completed = gameState.playNumber;

  const playsInQuarter = completed % PLAYS_PER_QUARTER || PLAYS_PER_QUARTER;

  let secondsRemaining = QUARTER_SECONDS - playsInQuarter * SECONDS_PER_PLAY;

  let quarter = Math.floor((completed - 1) / PLAYS_PER_QUARTER) + 1;



  if (secondsRemaining === 0 && completed < PLAYS_PER_GAME) {

    quarter += 1;

    secondsRemaining = QUARTER_SECONDS;

  }



  return { label: `Q${quarter} · ${formatClock(secondsRemaining)}` };

}



function formatDown(down) {

  if (down === 1) {

    return "1st";

  }

  if (down === 2) {

    return "2nd";

  }

  if (down === 3) {

    return "3rd";

  }

  return "4th";

}



function formatScore() {

  if (!gameState) {

    return "0–0";

  }

  return `${gameState.offenseTeam} ${gameState.score.offenseTeam}–${gameState.score.defenseTeam} ${gameState.defenseTeam}`;

}



const CPU_IDEAL_WEIGHT = 8;

const CPU_SUBOPTIMAL_WEIGHT = 2;



function createEmptyTeamStats() {

  return {

    plays: 0,

    rushYards: 0,

    rushPlays: 0,

    passYards: 0,

    passPlays: 0,

    totalYards: 0,

    turnovers: 0,

  };

}



function formatAverage(yards, plays) {

  if (plays === 0) {

    return "0.0";

  }

  return (yards / plays).toFixed(1);

}



function recordPlayStats(ballTeam, playType, yards) {

  const teamStats = gameState.stats[ballTeam];

  teamStats.plays += 1;

  teamStats.totalYards += yards;



  if (isPassPlay(playType)) {

    teamStats.passYards += yards;

    teamStats.passPlays += 1;

  } else {

    teamStats.rushYards += yards;

    teamStats.rushPlays += 1;

  }

}



function renderTeamStatsBlock(teamName, stats) {

  return `

    <div class="team-stats-block">

      <h3>${teamName}</h3>

      <p><span>Plays</span><strong>${stats.plays}</strong></p>

      <p><span>Rush</span><strong>${stats.rushYards} (${formatAverage(stats.rushYards, stats.rushPlays)})</strong></p>

      <p><span>Pass</span><strong>${stats.passYards} (${formatAverage(stats.passYards, stats.passPlays)})</strong></p>

      <p class="stats-total"><span>Total</span><strong>${stats.totalYards} (${formatAverage(stats.totalYards, stats.plays)})</strong></p>

      <p><span>TO</span><strong>${stats.turnovers}</strong></p>

    </div>

  `;

}



function isPassPlay(playType) {

  return playType === "SP" || playType === "MP" || playType === "LP";

}



function formatBallSpot(yardLine = gameState?.yardLine ?? START_YARD) {

  if (!gameState) {

    return { spot: "<25", toGoText: "75 yards to go" };

  }



  const toGo = yardsToEndzone(yardLine);

  const toGoText = `${toGo} yards to go`;

  const spot = yardLine <= 50

    ? `<${yardLine}`

    : `${100 - yardLine}>`;



  return { spot, toGoText };

}



function capturePlaySituation() {

  const field = formatBallSpot();



  return {

    clock: getGameClock().label,

    score: formatScore(),

    down: gameState.down,

    yardsToGo: gameState.yardsToGo,

    yardLine: gameState.yardLine,

    yardsToEndzone: yardsToEndzone(),

    ballSpot: field.spot,

    fieldLine: `${field.spot} · ${field.toGoText}`,

  };

}



function formatSituationLine(situation) {

  const sit = situation ?? capturePlaySituation();

  const downDistance = `${formatDown(sit.down)} & ${sit.yardsToGo}`;

  return `${sit.clock} · ${downDistance} · ${sit.fieldLine}`;

}



function formatSituationHtml(situation, hint = "") {

  const line = formatSituationLine(situation);

  const hintHtml = hint ? `<p class="situation-hint">${hint}</p>` : "";



  return `

    <p class="situation-line">${line}</p>

    ${hintHtml}

  `;

}



function formatMatchupHtml(offenseCard, defenseCard) {

  if (!offenseCard || !defenseCard) {

    return "";

  }

  return `<p class="play-matchup"><span class="match-off">${offenseCard.position} ${offenseCard.player}</span><span class="match-vs"> vs </span><span class="match-def">${defenseCard.position} ${defenseCard.player}</span></p>`;

}



function isIdealCpuCard(card, role) {

  return role === "offense" ? card.isOffense : card.isDefense;

}



function scoreCpuCard(card, role) {

  let weight = isIdealCpuCard(card, role) ? CPU_IDEAL_WEIGHT : CPU_SUBOPTIMAL_WEIGHT;



  if (role === "offense" && card.isOffense) {

    if (Object.values(card.ratings).some((value) => value === "TO")) {

      weight *= 0.35;

    }

  }



  if (role === "defense" && card.isDefense) {

    const bluOutcomes = Object.values(card.outcomes).filter((color) => color === "BLU").length;

    if (bluOutcomes >= 2) {

      weight *= 0.45;

    }

  }



  return Math.max(0.1, weight);

}



function pickWeightedCard(cards) {

  const total = cards.reduce((sum, entry) => sum + entry.weight, 0);

  let roll = Math.random() * total;



  for (const entry of cards) {

    roll -= entry.weight;

    if (roll <= 0) {

      return entry.card;

    }

  }



  return cards[cards.length - 1].card;

}



function pickOpponentCard(role) {

  const deck = role === "offense" ? getBallTeamDeck() : getOtherTeamDeck();

  const pool = getAllDeckCards(deck);

  const hand = drawRandomCards(pool, 3);



  if (hand.length === 0) {

    return null;

  }



  return pickWeightedCard(hand.map((card) => ({

    card,

    weight: scoreCpuCard(card, role),

  })));

}



function formatResultHtml({ situation, hint, offenseCard, defenseCard, outcomeText }) {

  if (outcomeText) {

    const matchup = formatMatchupHtml(offenseCard, defenseCard);

    return `${matchup}<p class="play-outcome">${outcomeText}</p>`;

  }



  return formatSituationHtml(situation, hint);

}



function formatLogEntry(entry) {

  if (!entry.clock) {

    return entry.message ?? entry.result ?? "";

  }

  const downDistance = `${formatDown(entry.down)} & ${entry.yardsToGo}`;

  const ballSpot = entry.ballSpot ?? "—";

  return `${entry.clock} | ${entry.score} | ${ballSpot} | ${downDistance} | ${entry.result}`;

}



function capitalizeSentence(text) {

  if (!text) {

    return text;

  }

  return text.charAt(0).toUpperCase() + text.slice(1);

}



function formatPlayOutcome(playType, yards, isTurnover) {

  const phrase = PLAY_TYPE_PHRASES[playType] ?? playType.toLowerCase();

  const pass = isPassPlay(playType);



  if (isTurnover) {

    return capitalizeSentence(`${phrase} — turnover.`);

  }

  if (pass && yards === 0) {

    return "Pass incomplete.";

  }

  if (pass && yards < 0) {

    return capitalizeSentence(`Sacked for a ${Math.abs(yards)} yard loss.`);

  }

  if (yards > 0) {

    return capitalizeSentence(`${phrase} successful for ${yards} yards.`);

  }

  if (yards < 0) {

    return capitalizeSentence(`${phrase} stopped for a loss of ${Math.abs(yards)} yards.`);

  }

  return capitalizeSentence(`${phrase} stopped for no gain.`);

}



function formatYards(yards, isTurnover) {

  if (isTurnover) {

    return "Turnover (TO)";

  }

  if (yards > 0) {

    return `+${yards} yards`;

  }

  if (yards < 0) {

    return `${yards} yards`;

  }

  return "No gain";

}



function resetSeriesAt(yardLine) {

  gameState.yardLine = yardLine;

  gameState.down = 1;

  gameState.yardsToGo = seriesYardsToGo(yardLine);

}






function addScore(team, points) {

  gameState.score[team] += points;

}



function initGame(offenseTeam, defenseTeam) {

  const offenseDeck = decks.find((deck) => deck.team === offenseTeam);

  const defenseDeck = decks.find((deck) => deck.team === defenseTeam);



  if (!offenseDeck || !defenseDeck) {

    throw new Error("Could not find the selected teams in decks.csv.");

  }



  gameState = {

    offenseTeam,

    defenseTeam,

    offenseDeck,

    defenseDeck,

    yardLine: START_YARD,

    lineOfScrimmage: START_YARD,

    direction: 1,

    down: 1,

    yardsToGo: 10,

    ballTeam: "offenseTeam",

    openingBallTeam: "offenseTeam",

    playNumber: 0,

    score: { offenseTeam: 0, defenseTeam: 0 },

    stats: {

      offenseTeam: createEmptyTeamStats(),

      defenseTeam: createEmptyTeamStats(),

    },

    gameOver: false,

    phase: "setup",

    hand: [],

    selectedCard: null,

    playType: null,

    opponentCard: null,

    lastResult: null,

    log: [],

  };



  renderAll();

  beginPlaySequence();

}



function beginPlaySequence() {

  if (gameState.gameOver) {

    renderAll();

    return;

  }



  gameState.lineOfScrimmage = gameState.yardLine;

  gameState.hand = [];

  gameState.selectedCard = null;

  gameState.playType = null;

  gameState.opponentCard = null;

  gameState.lastResult = null;

  gameState.pendingPlaySituation = capturePlaySituation();



  if (gameState.down === 4 && userOnOffense()) {

    gameState.phase = "fourth-down";

    renderAll();

    return;

  }



  if (gameState.down === 4 && !userOnOffense()) {

    resolveCpuFourthDown();

    return;

  }



  dealHand();

}



function resolveCpuFourthDown() {

  if (canAttemptFieldGoal()) {

    finishFieldGoal(false);

    return;

  }

  finishPunt(false);

}



function dealHand() {

  const playerPool = getAllDeckCards(getPlayerDeck());

  const opponentPool = getAllDeckCards(getOtherTeamDeck());



  if (playerPool.length < 1 || opponentPool.length < 1) {

    return;

  }



  gameState.hand = drawRandomCards(playerPool, 3);

  gameState.phase = "choose";



  renderAll();

}



function chooseCard(cardId) {

  if (gameState.phase !== "choose" || gameState.gameOver) {

    return;

  }



  const selected = gameState.hand.find((card) => card.id === cardId);

  if (!selected) {

    return;

  }



  gameState.selectedCard = selected;

  gameState.playType = null;

  gameState.opponentCard = null;

  gameState.lastResult = null;



  if (userOnOffense()) {

    gameState.playType = selected.type;

    gameState.opponentCard = pickOpponentCard("defense");

    if (!gameState.opponentCard) {

      return;

    }

    finishOffensePlay(selected, gameState.opponentCard, selected.type);

    return;

  }



  finishDefensePlay(selected);

}



function chooseFourthDown(action) {

  if (gameState.phase !== "fourth-down") {

    return;

  }



  if (action === "punt") {

    finishPunt(true);

    return;

  }



  if (action === "fg") {

    if (!canAttemptFieldGoal()) {

      gameState.statusNote = "Field goal not available — need to be within 35 yards of the endzone.";

      renderAll();

      return;

    }

    finishFieldGoal(true);

    return;

  }



  if (action === "go") {

    dealHand();

  }

}



function finishPunt(userInitiated) {

  const teamName = gameState.ballTeam === "offenseTeam"

    ? gameState.offenseTeam

    : gameState.defenseTeam;

  const outcomeText = "Punt.";



  recordSpecialTeamsPlay({

    outcomeText,

    kind: "punt",

    userInitiated,

  });



  changePossessionAtOwn25();

  completePlay(outcomeText, { kind: "punt", possessionChanged: true });

}



function finishFieldGoal(userInitiated) {

  const scoringTeam = gameState.ballTeam;

  const teamName = scoringTeam === "offenseTeam"

    ? gameState.offenseTeam

    : gameState.defenseTeam;

  addScore(scoringTeam, 3);

  const outcomeText = "Field goal good.";



  recordSpecialTeamsPlay({

    outcomeText,

    kind: "field-goal",

    userInitiated,

  });



  changePossessionAtOwn25();

  completePlay(outcomeText, { kind: "field-goal", possessionChanged: true });

}



function recordSpecialTeamsPlay({ outcomeText, kind, userInitiated }) {

  gameState.phase = "result";

  gameState.lastResult = {

    kind,

    outcomeText,

    message: outcomeText,

    userInitiated,

    playType: kind === "field-goal" ? "FG" : "PUNT",

    defenseColor: null,

    offenseYardsValue: null,

    yards: 0,

    isTurnover: false,

    possessionChanged: true,

    playerCard: null,

    opponentCard: null,

    playerOnOffense: userOnOffense(),

  };

}



function finishOffensePlay(offenseCard, defenseCard, playType) {

  gameState.phase = "result";

  const result = resolvePlay(offenseCard, defenseCard, playType);

  applyScrimmageResult({

    result,

    playerCard: offenseCard,

    opponentCard: defenseCard,

    playerOnOffense: true,

  });

}



function finishDefensePlay(defenseCard) {

  const offenseCard = pickOpponentCard("offense");

  if (!offenseCard) {

    return;

  }

  const playType = offenseCard.type;



  gameState.playType = playType;

  gameState.opponentCard = offenseCard;

  gameState.phase = "result";



  const result = resolvePlay(offenseCard, defenseCard, playType);

  applyScrimmageResult({

    result,

    playerCard: defenseCard,

    opponentCard: offenseCard,

    playerOnOffense: false,

  });

}



function applyScrimmageResult({ result, playerCard, opponentCard, playerOnOffense }) {

  const los = gameState.lineOfScrimmage;

  const downAtPlay = gameState.down;

  let nextYardLine = gameState.yardLine;

  let possessionChanged = false;

  const actualYards = capGainYards(gameState.yardLine, result.yards);

  const appliedResult = { ...result, yards: actualYards };

  const outcomeText = formatPlayOutcome(appliedResult.playType, actualYards, appliedResult.isTurnover);

  const offenseTeamKey = gameState.ballTeam;

  recordPlayStats(offenseTeamKey, appliedResult.playType, actualYards);



  if (appliedResult.isTurnover) {

    gameState.stats[offenseTeamKey].turnovers += 1;

    changePossession({ yardLine: los });

    possessionChanged = true;

  } else {

    nextYardLine = applyYards(gameState.yardLine, actualYards);

    gameState.yardLine = nextYardLine;

    gameState.yardsToGo -= actualYards;



    if (gameState.yardsToGo <= 0) {

      gameState.down = 1;

      gameState.yardsToGo = seriesYardsToGo(nextYardLine);

    } else if (downAtPlay === 4) {

      const spot = nextYardLine;

      changePossession({ yardLine: spot });

      possessionChanged = true;

    } else {

      gameState.down += 1;

    }

  }



  let displayOutcome = outcomeText;

  const offenseCard = playerOnOffense ? playerCard : opponentCard;

  const defenseCard = playerOnOffense ? opponentCard : playerCard;



  if (!result.isTurnover && isTouchdown(nextYardLine)) {

    addScore(gameState.ballTeam, 7);

    changePossessionAtOwn25();

    possessionChanged = true;

    displayOutcome = outcomeText.replace(/\.$/, " for a touchdown.");

  }



  const opponentTeamKey = offenseTeamKey === "offenseTeam" ? "defenseTeam" : "offenseTeam";



  gameState.lastResult = {

    ...appliedResult,

    outcomeText: displayOutcome,

    message: displayOutcome,

    playerCard,

    opponentCard,

    offenseCard,

    defenseCard,

    playerOnOffense,

    possessionChanged,

    opponentTeamName: getTeamDisplayName(opponentTeamKey),

    kind: "scrimmage",

  };



  completePlay(displayOutcome, { possessionChanged });

}



function completePlay(message, { possessionChanged }) {

  gameState.playNumber += 1;



  if (gameState.playNumber === PLAYS_PER_GAME / 2) {

    const receivingTeam = gameState.openingBallTeam === "offenseTeam"

      ? "defenseTeam"

      : "offenseTeam";

    gameState.ballTeam = receivingTeam;

    syncDirectionFromBallTeam();

    resetSeriesAt(own25YardLine());

    message += " Halftime.";

  }



  if (gameState.playNumber >= PLAYS_PER_GAME) {

    gameState.gameOver = true;

    message += " Game over.";

  }



  const situation = gameState.pendingPlaySituation ?? capturePlaySituation();

  gameState.log.unshift({

    clock: situation.clock,

    score: situation.score,

    ballSpot: situation.ballSpot,

    down: situation.down,

    yardsToGo: situation.yardsToGo,

    yardLine: situation.yardLine,

    result: message,

  });



  if (gameState.lastResult) {

    gameState.lastResult.message = message;

    gameState.lastResult.possessionChanged = possessionChanged || gameState.lastResult.possessionChanged;

  }



  renderAll();

}



function populateTeamSelects() {

  const offenseSelect = document.getElementById("offense-team");

  const defenseSelect = document.getElementById("defense-team");



  decks.forEach((deck) => {

    const label = deck.nickname

      ? `${deck.team} (${deck.nickname})`

      : deck.team;



    const offenseOption = document.createElement("option");

    offenseOption.value = deck.team;

    offenseOption.textContent = label;

    offenseSelect.appendChild(offenseOption);



    const defenseOption = document.createElement("option");

    defenseOption.value = deck.team;

    defenseOption.textContent = label;

    defenseSelect.appendChild(defenseOption);

  });



  const fullDecks = decks.filter((deck) => getAllDeckCards(deck).length >= 3);

  const offenseDefault = fullDecks[0]?.team ?? decks[0]?.team;

  const defenseDefault = fullDecks[1]?.team ?? decks[1]?.team;



  if (offenseDefault) {

    offenseSelect.value = offenseDefault;

  }

  if (defenseDefault) {

    defenseSelect.value = defenseDefault;

  }

}



function renderYardMarkers() {

  const markersEl = document.getElementById("yard-markers");

  if (!markersEl || markersEl.dataset.ready === "true") {

    return;

  }



  markersEl.innerHTML = FIELD_YARD_MARKERS.map((marker) => (

    `<span class="yard-marker" style="left: ${marker.yard}%">${marker.label}</span>`

  )).join("");

  markersEl.dataset.ready = "true";

}



function renderField() {

  renderYardMarkers();

  const ball = document.getElementById("ball-marker");

  const yardLabel = document.getElementById("yard-line-label");

  const downLabel = document.getElementById("down-distance");

  const possessionLabel = document.getElementById("possession-label");

  const clockLabel = document.getElementById("clock-label");

  const scoreOffenseName = document.getElementById("score-offense-name");

  const scoreDefenseName = document.getElementById("score-defense-name");

  const scoreOffense = document.getElementById("score-offense");

  const scoreDefense = document.getElementById("score-defense");



  if (clockLabel) {

    clockLabel.textContent = getGameClock().label;

  }



  if (!gameState || !ball) {

    return;

  }



  const endzoneLeft = document.getElementById("endzone-left");

  const endzoneRight = document.getElementById("endzone-right");

  const directionArrow = document.getElementById("direction-arrow");

  if (endzoneLeft && endzoneRight) {

    endzoneLeft.textContent = gameState.offenseTeam;

    endzoneRight.textContent = gameState.defenseTeam;

  }



  if (directionArrow) {

    const team = gameState.ballTeam === "offenseTeam"

      ? gameState.offenseTeam

      : gameState.defenseTeam;

    directionArrow.textContent = gameState.direction === 1

      ? `${team} →`

      : `← ${team}`;

  }



  ball.style.left = `${gameState.yardLine}%`;

  const field = formatBallSpot();

  yardLabel.textContent = `${field.spot} · ${field.toGoText}`;

  downLabel.textContent = `${gameState.down} & ${gameState.yardsToGo}`;



  if (possessionLabel) {

    const team = gameState.ballTeam === "offenseTeam"

      ? gameState.offenseTeam

      : gameState.defenseTeam;

    const role = userOnOffense() ? "on offense" : "on defense";

    possessionLabel.textContent = `${gameState.offenseTeam} ${role} · ${team} has the ball`;

  }



  if (scoreOffenseName && scoreDefenseName && scoreOffense && scoreDefense) {

    scoreOffenseName.textContent = gameState.offenseTeam;

    scoreDefenseName.textContent = gameState.defenseTeam;

    scoreOffense.textContent = gameState.score.offenseTeam;

    scoreDefense.textContent = gameState.score.defenseTeam;

  }

}



function renderStats() {

  const statsEl = document.getElementById("team-stats");

  if (!statsEl || !gameState) {

    return;

  }



  statsEl.innerHTML = `

    ${renderTeamStatsBlock(gameState.offenseTeam, gameState.stats.offenseTeam)}

    ${renderTeamStatsBlock(gameState.defenseTeam, gameState.stats.defenseTeam)}

  `;

}



const DEFENSE_GRID_ROWS = [

  ["LP", "LP", "LP"],

  ["SP", "MP", "SP"],

  ["OR", "IR", "OR"],

];



const YARD_LADDER_COLORS = ["BLU", "GRN", "YLW", "RED"];



function buildCardFaceHtml(card, deckTeam) {

  const yardLadder = YARD_LADDER_COLORS.map((color) => {

    const value = card.ratings[color];

    return `<div class="yard-ladder-cell color-${color}"><strong>${value}</strong></div>`;

  }).join("");



  const gridRows = DEFENSE_GRID_ROWS.map((row) => {

    const cells = row.map((playType) => {

      const color = card.outcomes[playType] ?? "RED";

      return `<span class="defense-grid-cell color-${color}" title="${playType} → ${color}">${playType}</span>`;

    }).join("");

    return `<div class="defense-grid-row">${cells}</div>`;

  }).join("");



  const topBar = getCardTopBarInfo(card, deckTeam);

  const playTypeLabel = getPlayTypeLabel(card);



  return `

    ${topBar ? `<div class="card-top-bar card-top-bar-${topBar.variant}">${topBar.label}</div>` : ""}

    <div class="card-player-bar">${card.team} · ${card.position}</div>

    <div class="card-player-name">${card.player}</div>

    <div class="card-face">

      <div class="yard-ladder">${yardLadder}</div>

      <div class="defense-grid">${gridRows}</div>

    </div>

    <div class="card-footer">${playTypeLabel}</div>

  `;

}



function renderOpponentCard() {

  const areaEl = document.getElementById("opponent-card-area");

  if (!areaEl) {

    return;

  }



  areaEl.innerHTML = "";

  const opponentCard = gameState?.lastResult?.opponentCard;



  if (!gameState || gameState.gameOver || gameState.phase !== "result" || !opponentCard) {

    return;

  }



  const side = opponentCard.isOffense ? "OFF" : "DEF";

  const sideClass = opponentCard.isOffense ? "card-side-off" : "card-side-def";



  areaEl.innerHTML = `

    <div class="opponent-card card card-static">

      <div class="card-top">

        <span class="card-type">${opponentCard.type}</span>

        <span class="card-side ${sideClass}">${side}</span>

      </div>

      ${buildCardFaceHtml(opponentCard, gameState.defenseTeam)}

    </div>

  `;

}



function renderHand() {

  const handEl = document.getElementById("hand");

  const fourthDownEl = document.getElementById("fourth-down-picker");

  handEl.innerHTML = "";

  fourthDownEl.innerHTML = "";



  if (!gameState || gameState.gameOver) {

    return;

  }



  if (gameState.phase === "fourth-down") {

    const heading = document.createElement("p");

    heading.className = "play-type-heading";

    heading.textContent = `4th & ${gameState.yardsToGo} from ${formatBallSpot().spot} — choose:`;

    fourthDownEl.appendChild(heading);



    const buttons = document.createElement("div");

    buttons.className = "play-type-buttons";



    const puntBtn = document.createElement("button");

    puntBtn.type = "button";

    puntBtn.className = "play-type-btn";

    puntBtn.textContent = "Punt";

    puntBtn.addEventListener("click", () => chooseFourthDown("punt"));

    buttons.appendChild(puntBtn);



    const fgBtn = document.createElement("button");

    fgBtn.type = "button";

    fgBtn.className = "play-type-btn";

    fgBtn.textContent = canAttemptFieldGoal()

      ? `Field Goal (${yardsToEndzone(gameState.yardLine)} yd)`

      : "Field Goal (out of range)";

    fgBtn.disabled = !canAttemptFieldGoal();

    fgBtn.addEventListener("click", () => chooseFourthDown("fg"));

    buttons.appendChild(fgBtn);



    const goBtn = document.createElement("button");

    goBtn.type = "button";

    goBtn.className = "play-type-btn";

    goBtn.textContent = "Go for it";

    goBtn.addEventListener("click", () => chooseFourthDown("go"));

    buttons.appendChild(goBtn);



    fourthDownEl.appendChild(buttons);

    return;

  }



  gameState.hand.forEach((card) => {

    const isSelected = gameState.selectedCard?.id === card.id;

    const side = card.isOffense ? "OFF" : "DEF";

    const sideClass = card.isOffense ? "card-side-off" : "card-side-def";

    const ideal = (userOnOffense() && card.isOffense)

      || (!userOnOffense() && card.isDefense);

    const button = document.createElement("button");

    button.type = "button";

    button.className = `card${isSelected ? " card-selected" : ""}${ideal ? "" : " card-suboptimal"}`;

    button.disabled = gameState.phase !== "choose";

    button.innerHTML = `

      <div class="card-top">

        <span class="card-type">${card.type}</span>

        <span class="card-side ${sideClass}">${side}</span>

      </div>

      ${buildCardFaceHtml(card, gameState.offenseTeam)}

    `;

    button.addEventListener("click", () => chooseCard(card.id));

    handEl.appendChild(button);

  });

}



function renderResult() {

  const resultEl = document.getElementById("result");

  const nextPlayBtn = document.getElementById("next-play");



  if (!gameState) {

    return;

  }



  if (gameState.gameOver) {

    resultEl.innerHTML = `<p><strong>Game over.</strong> ${gameState.offenseTeam} ${gameState.score.offenseTeam} – ${gameState.score.defenseTeam} ${gameState.defenseTeam}</p>`;

    nextPlayBtn.disabled = true;

    return;

  }



  if (!gameState.lastResult) {

    const situation = gameState.pendingPlaySituation ?? capturePlaySituation();

    let hint = gameState.phase === "fourth-down"

      ? "Choose punt, field goal, or go for it."

      : !userOnOffense()

        ? "Pick a card to defend."

        : "Pick a card to run your play.";



    if (gameState.statusNote) {

      hint = gameState.statusNote;

      gameState.statusNote = null;

    }



    resultEl.innerHTML = formatResultHtml({ situation, hint });

    nextPlayBtn.disabled = true;

    return;

  }



  const { lastResult } = gameState;

  const outcomeText = lastResult.outcomeText ?? lastResult.message;



  resultEl.innerHTML = formatResultHtml({

    offenseCard: lastResult.offenseCard,

    defenseCard: lastResult.defenseCard,

    outcomeText,

  });

  nextPlayBtn.disabled = false;

}



function renderLog() {

  const logEl = document.getElementById("play-log");

  logEl.innerHTML = "";



  if (!gameState) {

    return;

  }



  gameState.log.forEach((entry) => {

    const item = document.createElement("li");

    item.textContent = formatLogEntry(entry);

    logEl.appendChild(item);

  });

}



function renderAll() {

  renderField();

  renderStats();

  renderHand();

  renderOpponentCard();

  renderResult();

  renderLog();

}



function bindEvents() {

  document.getElementById("start-game").addEventListener("click", () => {

    const offenseTeam = document.getElementById("offense-team").value;

    const defenseTeam = document.getElementById("defense-team").value;

    initGame(offenseTeam, defenseTeam);

  });



  document.getElementById("next-play").addEventListener("click", () => {

    if (!gameState?.gameOver) {

      beginPlaySequence();

    }

  });

}



async function boot() {

  await loadData();

  populateTeamSelects();

  bindEvents();

  renderYardMarkers();

}



boot().catch((error) => {

  console.error(error);

});



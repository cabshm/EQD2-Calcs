const els = {
  oar: document.getElementById("oarSelect"),
  interval: document.getElementById("timeSelect"),
  limit: document.getElementById("limit"),
  recovery: document.getElementById("recovery"),
  dose1: document.getElementById("dose1"),
  fx1: document.getElementById("fx1"),
  dose2: document.getElementById("dose2"),
  fx2: document.getElementById("fx2"),
  ab: document.getElementById("ab"),
  eqd21: document.getElementById("eqd21"),
  eqd21corr: document.getElementById("eqd21corr"),
  eqd22: document.getElementById("eqd22"),
  total: document.getElementById("total"),
  reserve: document.getElementById("reserve"),
  reserveBox: document.getElementById("reserveBox"),
  reserveStatus: document.getElementById("reserveStatus"),
  error: document.getElementById("error"),
  summary: document.getElementById("summary"),
  clearBtn: document.getElementById("clearBtn"),
  copyBtn: document.getElementById("copyBtn")
};

OAR_DATA.forEach((row) => {
  const opt = document.createElement("option");
  opt.value = row.OAR;
  opt.text = row.OAR;
  els.oar.appendChild(opt);
});

function round(x) {
  return Number(x).toFixed(2);
}

function getNumber(value) {
  return String(value).trim() === "" ? NaN : Number(value);
}

function findRecovery(row, intervalKey) {
  if (!row) return 0;

  if (row[intervalKey] !== undefined && row[intervalKey] !== null && row[intervalKey] !== "") {
    return row[intervalKey];
  }

  const target = String(intervalKey).trim();
  for (const key of Object.keys(row)) {
    if (String(key).trim() === target) {
      return row[key];
    }
  }

  return 0;
}

const neuralOars = new Set([
  "Brachial Plexus",
  "Brainstem",
  "Cauda Equina",
  "Optic Chiasm",
  "Optic Nerve",
  "Sacral Plexus",
  "Spinal Cord"
]);

function updateSuggestion() {

  const row = OAR_DATA.find((x) => x.OAR === els.oar.value);
  if (!row) return;

  els.limit.value = row["D0.1cc EQD2 limit"] ?? "";
  els.ab.value = neuralOars.has(row.OAR) ? 2 : 3;
  updateRecovery();
}

function updateRecovery() {
  const row = OAR_DATA.find((x) => x.OAR === els.oar.value);
  els.recovery.value = els.interval.value ? findRecovery(row, els.interval.value) : "";

  compute();
}

function compute() {

  const d1 = getNumber(els.dose1.value);
  const f1 = getNumber(els.fx1.value);
  const d2 = getNumber(els.dose2.value);
  const f2 = getNumber(els.fx2.value);
  const ab = getNumber(els.ab.value);
  const rec = getNumber(els.recovery.value);
  const limit = getNumber(els.limit.value);

  const incomplete = [els.oar, els.interval, els.dose1, els.fx1, els.dose2, els.fx2, els.ab, els.recovery, els.limit]
    .some((field) => field.value === "");
  if (incomplete || ![d1, f1, d2, f2, ab, rec, limit].every(Number.isFinite) ||
      d1 < 0 || d2 < 0 || limit < 0 || ab <= 0 || rec < 0 || rec > 100 ||
      !Number.isInteger(f1) || !Number.isInteger(f2) || f1 < 1 || f2 < 1) {
    for (const output of [els.eqd21, els.eqd21corr, els.eqd22, els.total, els.reserve]) {
      output.textContent = "—";
    }
    delete els.reserveBox.dataset.state;
    els.reserveStatus.textContent = "";
    els.error.textContent = "Enter nonnegative doses and limit, positive whole fraction counts, a positive α/β ratio, and a TRF from 0 to 100%.";
    els.error.hidden = incomplete;
    els.summary.textContent = "";
    els.copyBtn.disabled = true;
    return;
  }

  els.error.hidden = true;
  els.copyBtn.disabled = false;

  const dpf1 = d1 / f1;
  const dpf2 = d2 / f2;

  const bed1 = d1 * (1 + dpf1 / ab);
  const bed2 = d2 * (1 + dpf2 / ab);

  const eqd21 = bed1 / (1 + 2 / ab);
  const eqd22 = bed2 / (1 + 2 / ab);

  const corrected = eqd21 * (1 - rec / 100);
  const total = corrected + eqd22;

  const reserve = limit - total;

  els.eqd21.innerText = round(eqd21) + " Gy";
  els.eqd21corr.innerText = round(corrected) + " Gy";
  els.eqd22.innerText = round(eqd22) + " Gy";
  els.total.innerText = round(total) + " Gy";

  const hasReserve = reserve > 0;
  const reserveAmount = hasReserve && reserve < 0.005 ? "<0.01 Gy" : round(reserve) + " Gy";
  const reserveStatus = hasReserve ? "Reserve available" : "No reserve";
  els.reserve.textContent = reserveAmount;
  els.reserveStatus.textContent = reserveStatus;
  els.reserveBox.dataset.state = hasReserve ? "positive" : "none";

  els.summary.textContent =
`OAR: ${els.oar.value}
Time since previous treatment: ${els.interval.options[els.interval.selectedIndex].text}
D0.1cc EQD2 limit: ${round(limit)} Gy
Time Recovery Factor: ${round(rec)}%

Course 1 physical D0.1cc: ${round(d1)} Gy in ${f1} fractions
Course 1 EQD2: ${round(eqd21)} Gy
Course 1 D0.1cc EQD2 after TRF: ${round(corrected)} Gy

Course 2 physical D0.1cc: ${round(d2)} Gy in ${f2} fractions
Course 2 EQD2: ${round(eqd22)} Gy

Total EQD2: ${round(total)} Gy
Remaining EQD2 D0.1cc reserve: ${reserveAmount} (${reserveStatus})`;
}

els.oar.addEventListener("change", updateSuggestion);
els.interval.addEventListener("change", updateRecovery);

document.querySelectorAll("input").forEach((input) => {
  input.addEventListener("input", compute);
});

els.copyBtn.addEventListener("click", async () => {

  await navigator.clipboard.writeText(els.summary.textContent);

  const oldText = els.copyBtn.innerText;
  els.copyBtn.innerText = "Copied";

  setTimeout(() => {
    els.copyBtn.innerText = oldText;
  }, 1200);

});

els.clearBtn.addEventListener("click", () => {
  for (const field of [els.oar, els.interval, els.limit, els.recovery, els.dose1, els.fx1, els.dose2, els.fx2, els.ab]) {
    field.value = "";
  }
  compute();
  els.summary.closest("details").open = false;
  els.oar.focus();
});

els.oar.selectedIndex = 1;
els.interval.selectedIndex = 1;
updateSuggestion();
#!/usr/bin/env node
/**
 * Max-capacity original NGN-style bank expansion.
 * Inspired by free Nurseslabs topic coverage + Open RN (CC BY) NGN clinical-judgment
 * teaching patterns — original stems only; not verbatim copies.
 * Appends to existing youtube-ngn-batch-*.json until uniqueness exhausts or HARD_CAP.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'backend/prisma/data');
const MOBILE = path.join(ROOT, 'nclex-rn-prep/data/bank');
const BATCH_SIZE = 500;
/** Soft quality ceiling: beyond this, file size / reviewability degrade. */
const HARD_CAP = 10000;
const MAX_CONSEC_SKIPS = 8000;
const JACCARD_LIMIT = 0.9;

const CATEGORIES = [
  'fundamentals',
  'ethics',
  'psychiatric',
  'pharmacology',
  'cardiac',
  'respiratory',
  'neuro',
  'endocrine',
  'renal',
  'maternity',
  'peds',
  'eye',
];

const FORMATS = ['standard', 'sata', 'ordered', 'bowtie', 'trend'];

const SYSTEM_BY_CATEGORY = {
  fundamentals: 'fundamentals',
  ethics: 'fundamentals',
  psychiatric: 'psychiatric',
  pharmacology: 'pharmacology',
  cardiac: 'med_surg',
  respiratory: 'med_surg',
  neuro: 'med_surg',
  endocrine: 'med_surg',
  renal: 'med_surg',
  maternity: 'maternity',
  peds: 'fundamentals',
  eye: 'med_surg',
};

const AGES = [
  18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 64, 68, 71, 75, 79, 82, 86, 90,
];
const SEXES = ['female', 'male', 'adult'];
const SETTINGS = [
  'ED',
  'med-surg floor',
  'telemetry',
  'ICU step-down',
  'PACU',
  'clinic',
  'home health',
  'LTC',
  'postpartum unit',
  'L&D',
  'peds unit',
  'psych unit',
  'outpatient infusion',
  'rehab unit',
];
const DIFFS = ['easy', 'medium', 'hard'];

/** Expanded topic pools inspired by Nurseslabs/Open RN subject maps (original wording). */
const CLINICAL = {
  fundamentals: {
    conditions: [
      'fall risk',
      'pressure injury risk',
      'contact precautions',
      'airborne isolation',
      'blood transfusion',
      'enteral feeding',
      'indwelling catheter care',
      'sterile dressing change',
      'restraints per protocol',
      'hand hygiene failure risk',
      'aspiration precautions',
      'mobility assist',
    ],
    findings: [
      'attempting to climb over side rails',
      'nonblanchable sacral redness',
      'fever/chills 12 min into transfusion',
      'residual 250 mL before tube feed',
      'cloudy urine and new fever',
      'SpO₂ drop when lying flat after meals',
    ],
    actions: [
      'keep call light in reach and clear pathways',
      'stop transfusion; NS with new tubing; notify',
      'offload pressure and reassess skin',
      'maintain aspiration precautions and HOB elevation',
      'use aseptic technique and document',
    ],
    distractors: [
      'leave four side rails up for convenience',
      'continue transfusion to finish the unit',
      'massage a deep purple pressure area hard',
      'skip hand hygiene between clients',
    ],
    monitors: ['fall risk score', 'skin integrity', 'VS during transfusion', 'I&O'],
  },
  ethics: {
    conditions: [
      'informed refusal',
      'LEP consent need',
      'HIPAA elevator breach',
      'advance directive conflict',
      'mandatory reporting concern',
      'conscientious objection handoff',
      'surrogate decision-maker dispute',
    ],
    findings: [
      'capable adult refuses indicated transfusion',
      'consent form in English only for Spanish speaker',
      'coworker names a client’s diagnosis in public',
      'family demands full code against written AD',
    ],
    actions: [
      'respect refusal; notify provider; document',
      'obtain qualified medical interpreter',
      'redirect and report privacy breach per policy',
      'advocate for documented client wishes',
    ],
    distractors: [
      'let a minor child interpret surgical consent',
      'override capable adult for family preference',
      'post case details on social media',
      'hide refusal from the chart',
    ],
    monitors: ['consent quality', 'interpreter use', 'privacy compliance', 'AD alignment'],
  },
  psychiatric: {
    conditions: [
      'acute mania',
      'panic attack',
      'SI with plan',
      'alcohol withdrawal',
      'acute psychosis',
      'severe depression with anergia',
      'PTSD flashback',
      'anorexia refeeding risk',
    ],
    findings: [
      'no sleep 36h; intrusive; refusing meds',
      'hyperventilation; “heart will stop”',
      'states plan and has means',
      'tremor, diaphoresis, HR 120 after last drink',
      'responding to unseen stimuli; escalating voice',
    ],
    actions: [
      'reduce stimuli; brief 1:1 structure',
      'ask directly about SI/plan/means',
      'start observation precautions; remove means',
      'guide paced breathing with short phrases',
      'notify for withdrawal protocol',
    ],
    distractors: [
      'leave high-risk client alone to reflect',
      'argue that hallucinations are fake',
      'force large group meeting in mania',
      'shame the client for suicidal thoughts',
    ],
    monitors: ['safety behaviors', 'CIWA if ordered', 'agitation', 'sleep/intake'],
  },
  pharmacology: {
    conditions: [
      'heparin drip',
      'warfarin education',
      'enoxaparin postop',
      'opioid PCA',
      'vancomycin infusion',
      'insulin administration',
      'digoxin therapy',
      'lithium therapy',
      'aminoglycoside course',
      'chemo neutropenia precautions',
    ],
    findings: [
      'critical aPTT with oozing',
      'INR 4.8 with bruising',
      'RR 8; pinpoint pupils',
      'flushing/itching during vancomycin',
      'ANC 400 with fever 38.3°C',
    ],
    actions: [
      'hold/stop per protocol; notify provider',
      'support airway; prepare naloxone if ordered',
      'slow infusion; follow reaction protocol',
      'report fever promptly in neutropenia',
      'verify rights and labs before dose',
    ],
    distractors: [
      'increase heparin when aPTT already critical',
      'give extra insulin for symptomatic hypo',
      'double missed antibiotic dose without guidance',
      'ignore bleeding on anticoagulants',
    ],
    monitors: ['aPTT/INR', 'RR/LOC', 'infusion site', 'ANC/fever'],
  },
  cardiac: {
    conditions: [
      'ADHF',
      'STEMI',
      'AF with RVR',
      'symptomatic bradycardia',
      'tamponade',
      'endocarditis',
      'hypertensive emergency',
      'post-cath limb ischemia',
    ],
    findings: [
      'pink frothy sputum; SpO₂ 86%',
      'crushing pain; diaphoresis',
      'HR 148 irregular; dizzy',
      'muffled sounds; JVD; hypotension',
      'cool pulseless cath leg',
    ],
    actions: [
      'upright + oxygen; notify/RRT',
      '12-lead ECG; continuous monitoring',
      'prepare ordered rate/rhythm therapy',
      'report limb ischemia immediately',
    ],
    distractors: [
      'ambulate during active chest pain',
      'lay flat in pulmonary edema',
      'force oral fluids in ADHF',
      'delay ECG for meal tray',
    ],
    monitors: ['SpO₂', 'BP/mentation', 'rhythm', 'distal pulses'],
  },
  respiratory: {
    conditions: [
      'PE',
      'COPD exacerbation',
      'pneumonia',
      'asthma attack',
      'pneumothorax',
      'aspiration risk',
      'ARDS evolving',
      'epiglottitis (adult/peds overlap teaching)',
    ],
    findings: [
      'sudden dyspnea SpO₂ 88%',
      'wheeze + accessory use',
      'unilateral absent sounds',
      'worsening SpO₂ trend over 3h',
    ],
    actions: [
      'oxygen to target; reassess work of breathing',
      'high Fowler/tripod',
      'ordered bronchodilators',
      'NPO until swallow screen if indicated',
      'escalate for decompensation',
    ],
    distractors: [
      'leave hypoxic client to chart',
      'ambulate at SpO₂ 86%',
      'flat positioning in severe dyspnea',
      'tongue-blade exam if epiglottitis suspected',
    ],
    monitors: ['SpO₂ trend', 'RR/effort', 'mentation', 'ABG if ordered'],
  },
  neuro: {
    conditions: [
      'ischemic stroke',
      'rising ICP',
      'status risk seizure',
      'autonomic dysreflexia',
      'myasthenia crisis',
      'spinal shock teaching',
      'meningitis precautions',
    ],
    findings: [
      'sudden aphasia + unilateral weakness',
      'declining LOC; pupil change',
      'pounding HA + HTN after SCI',
      'seizure continuing >5 min',
    ],
    actions: [
      'last known well; stroke protocol',
      'HOB ~30°; head midline',
      'sit up; check bladder for AD',
      'protect airway; time seizure; notify',
    ],
    distractors: [
      'oral fluids before swallow screen',
      'Trendelenburg for all ICP',
      'restrain seizing limbs tightly',
      'ignore severe HA in SCI',
    ],
    monitors: ['LOC/pupils', 'airway', 'BP', 'seizure timing'],
  },
  endocrine: {
    conditions: [
      'hypoglycemia',
      'DKA',
      'HHS',
      'thyroid storm',
      'myxedema',
      'SIADH',
      'DI',
      'adrenal crisis',
    ],
    findings: [
      'glucose 44; diaphoretic; conscious',
      'glucose 480; Kussmaul; fruity breath',
      'polyuria; Na rising post-head injury',
      'fever; HR 140; agitation; hyperthyroid history',
    ],
    actions: [
      '15 g fast carbs if safe to swallow',
      'ordered IV fluids/insulin per protocol',
      'monitor neuro with Na shifts',
      'notify for endocrine emergency orders',
    ],
    distractors: [
      'extra insulin for symptomatic hypo',
      'free water restriction in DI without orders',
      'ignore rising glucose trend for a week',
    ],
    monitors: ['glucose', 'LOC', 'electrolytes', 'fluid balance'],
  },
  renal: {
    conditions: [
      'hyperkalemia CKD',
      'AKI oliguria',
      'fluid overload pre-dialysis',
      'AV fistula steal/clot concern',
      'post-obstructive diuresis',
      'peritoneal dialysis peritonitis signs',
      'contrast nephropathy risk',
    ],
    findings: [
      'K 6.5; peaked T waves',
      'oliguria; Cr rising',
      'no thrill/bruit',
      'cloudy PD effluent; abdominal pain',
      'gain >2.5 kg/48h + crackles',
    ],
    actions: [
      'notify; cardiac monitor; prepare K-lowering therapy',
      'protect fistula arm',
      'report PD infection signs',
      'assess fluid overload; notify',
    ],
    distractors: [
      'bananas during hyperkalemia',
      'BP cuff on fistula arm routinely',
      'ignore cloudy PD drainage',
    ],
    monitors: ['K/ECG', 'UOP', 'weight', 'fistula thrill'],
  },
  maternity: {
    conditions: [
      'late decelerations',
      'PPH',
      'preeclampsia with severe features',
      'shoulder dystocia drills teaching',
      'mastitis',
      'newborn hypothermia',
      'magnesium sulfate therapy',
      'preterm labor',
    ],
    findings: [
      'late decels with contractions',
      'pad saturated ≤15 min; lightheaded',
      'BP 170/110; HA; visual changes',
      'boggy fundus; heavy lochia',
      'absent DTRs on magnesium',
    ],
    actions: [
      'left lateral; oxygen; stop oxytocin if infusing',
      'fundal massage; call for help',
      'notify for severe preeclampsia',
      'hold magnesium per protocol if toxicity; support airway',
    ],
    distractors: [
      'increase oxytocin during late decels',
      'delay fundal massage to chart',
      'ignore HA after 20 weeks with HTN',
    ],
    monitors: ['FHR', 'fundus/lochia', 'BP/reflexes', 'Mg toxicity signs'],
  },
  peds: {
    conditions: [
      'asthma exacerbation',
      'dehydration',
      'suspected epiglottitis',
      'febrile seizure teaching',
      'medication weight-based dosing',
      'RSV bronchiolitis',
      'foreign body aspiration',
      'safe sleep education',
    ],
    findings: [
      'retractions; SpO₂ 90%',
      'sunken fontanel; few wet diapers',
      'drooling; tripoding; distress',
      'caregiver unsure of mg/kg dose',
    ],
    actions: [
      'upright; ordered nebulizer/oxygen',
      'keep calm; do not agitate airway; notify urgently',
      'teach rear-facing car seat / safe sleep',
      'double-check weight-based high-alert meds',
    ],
    distractors: [
      'tongue blade if epiglottitis suspected',
      'prone sleep with loose blankets',
      'aspirin for viral fever in child',
      'prop bottle in crib',
    ],
    monitors: ['work of breathing', 'hydration', 'temp', 'med response'],
  },
  eye: {
    conditions: [
      'acute angle-closure glaucoma',
      'retinal detachment',
      'chemical splash',
      'post-cataract restrictions',
      'orbital cellulitis red flags',
      'central retinal artery occlusion timing',
      'conjunctivitis contagion teaching',
    ],
    findings: [
      'sudden severe eye pain; halos; nausea',
      'curtain over vision; flashes/floaters',
      'alkali splash to cornea',
      'vision drop + pain after eye surgery',
    ],
    actions: [
      'treat as emergency; notify urgently',
      'immediate saline irrigation for chemical exposure',
      'teach activity restrictions post-cataract as ordered',
      'avoid sharing eye drops; hand hygiene',
    ],
    distractors: [
      'delay irrigation to patch both eyes first',
      'heavy lifting day after cataract surgery',
      'share eye-drop bottle among family',
    ],
    monitors: ['pain/vision', 'irrigation response', 'IOP if ordered', 'infection signs'],
  },
};

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
function shuffle(rng, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function normalizeStem(s) {
  return s
    .toLowerCase()
    .replace(/\d+/g, '#')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function fingerprint(s) {
  return createHash('sha1').update(normalizeStem(s)).digest('hex');
}
function jaccardTokens(a, b) {
  const ta = new Set(normalizeStem(a).split(' ').filter((w) => w.length > 3));
  const tb = new Set(normalizeStem(b).split(' ').filter((w) => w.length > 3));
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / (ta.size + tb.size - inter);
}
function mapSystemApi(system) {
  return system === 'med_surg' ? 'med-surg' : system;
}

function weightedCategory(rng, counts) {
  // Prefer underrepresented categories (inverse frequency).
  const weights = CATEGORIES.map((c) => {
    const n = counts[c] || 1;
    return 1 / Math.sqrt(n);
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = rng() * sum;
  for (let i = 0; i < CATEGORIES.length; i++) {
    r -= weights[i];
    if (r <= 0) return CATEGORIES[i];
  }
  return pick(rng, CATEGORIES);
}

function weightedFormat(rng, counts) {
  // Boost non-standard while keeping standard majority healthy.
  const base = { standard: 1.0, sata: 1.35, ordered: 1.4, bowtie: 1.45, trend: 1.45 };
  const weights = FORMATS.map((f) => {
    const n = counts[f] || 1;
    return base[f] / Math.sqrt(n);
  });
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = rng() * sum;
  for (let i = 0; i < FORMATS.length; i++) {
    r -= weights[i];
    if (r <= 0) return FORMATS[i];
  }
  return pick(rng, FORMATS);
}

function buildStandard(rng, category, idNum) {
  const c = CLINICAL[category];
  const age = pick(rng, AGES);
  const sex = pick(rng, SEXES);
  const setting = pick(rng, SETTINGS);
  const condition = pick(rng, c.conditions);
  const finding = pick(rng, c.findings);
  const correct = pick(rng, c.actions);
  const wrongs = shuffle(rng, c.distractors).slice(0, 3);
  while (wrongs.length < 3) wrongs.push(pick(rng, c.distractors));
  const choices = shuffle(rng, [correct, ...wrongs.slice(0, 3)]);
  const correctIndex = choices.indexOf(correct);
  const stems = [
    `A ${age}-year-old ${sex} client on the ${setting} with ${condition} develops ${finding}. Which action should the nurse take first?`,
    `While caring for a ${age}-year-old client with ${condition} in the ${setting}, the nurse notes ${finding}. What is the priority intervention?`,
    `The nurse reviews a ${age}-year-old ${sex} client admitted for ${condition}. Assessment shows ${finding}. Which response is most appropriate?`,
    `In the ${setting}, a ${age}-year-old client with ${condition} reports/shows ${finding}. Which nursing action is best?`,
  ];
  return {
    id: `q-ngn-${String(idNum).padStart(5, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'standard',
    stem: pick(rng, stems),
    choices,
    correctIndex,
    correctIndexes: [correctIndex],
    rationale: `Priority care for ${condition} with ${finding}: ${correct}. Competing options delay safety or increase risk.`,
    difficulty: pick(rng, DIFFS),
    sourceInspiration: 'nurseslabs-openrn-themes',
  };
}

function buildSata(rng, category, idNum) {
  const c = CLINICAL[category];
  const age = pick(rng, AGES);
  const condition = pick(rng, c.conditions);
  const corrects = shuffle(rng, [...c.actions]).slice(0, 3);
  const wrongs = shuffle(rng, [...c.distractors]).slice(0, 2);
  const choices = shuffle(rng, [...corrects, ...wrongs]);
  const correctIndexes = choices
    .map((ch, i) => (corrects.includes(ch) ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b);
  return {
    id: `q-ngn-${String(idNum).padStart(5, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'sata',
    stem: `A ${age}-year-old client with ${condition} requires nursing interventions. Which actions are appropriate? Select all that apply.`,
    choices,
    correctIndex: correctIndexes[0] ?? 0,
    correctIndexes,
    rationale: `Appropriate actions for ${condition}: ${corrects.join('; ')}.`,
    difficulty: pick(rng, DIFFS),
    sourceInspiration: 'nurseslabs-openrn-themes',
  };
}

function buildOrdered(rng, category, idNum) {
  const packs = [
    [
      'Ensure immediate safety / call for help if needed',
      'Complete focused ABC assessment',
      'Perform the priority intervention',
      'Notify the provider and reassess',
      'Document the episode and response',
    ],
    [
      'Stop the offending infusion/product',
      'Maintain IV access with compatible fluids per protocol',
      'Notify provider (and blood bank if transfusion)',
      'Monitor VS and complete required specimens/documentation',
    ],
    [
      'Introduce self, role, and location (ISBARR)',
      'State the situation and client identifiers',
      'Provide concise background',
      'Share assessment and concern',
      'Request action and read back orders',
    ],
    [
      'Confirm hypoglycemia symptoms and glucose',
      'Treat with ~15 g fast carbohydrate if conscious',
      'Recheck glucose in ~15 minutes',
      'Give sustaining snack if meal delayed',
    ],
  ];
  const steps = pick(rng, packs);
  const shuffled = shuffle(rng, steps);
  const correctIndexes = steps.map((s) => shuffled.indexOf(s));
  const age = pick(rng, AGES);
  const condition = pick(rng, CLINICAL[category].conditions);
  return {
    id: `q-ngn-${String(idNum).padStart(5, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'ordered',
    stem: `A ${age}-year-old client with ${condition} needs a sequenced response. Place the nursing actions in the correct order.`,
    choices: shuffled,
    correctIndex: correctIndexes[0],
    correctIndexes,
    rationale: `Safe sequence: ${steps.join(' → ')}.`,
    difficulty: pick(rng, ['medium', 'hard']),
    sourceInspiration: 'nurseslabs-openrn-themes',
  };
}

function buildBowtie(rng, category, idNum) {
  const c = CLINICAL[category];
  const condition = pick(rng, c.conditions);
  const decoyConds = shuffle(
    rng,
    CATEGORIES.filter((x) => x !== category).flatMap((cat) => CLINICAL[cat].conditions)
  ).slice(0, 2);
  const actionsCorrect = shuffle(rng, c.actions).slice(0, 2);
  const actionsWrong = shuffle(rng, c.distractors).slice(0, 2);
  const monitorsCorrect = shuffle(rng, c.monitors).slice(0, 2);
  const monitorsWrong = ['cafeteria dessert preference', 'favorite TV channel', 'shoe size', 'hair style'];
  const conditionOptions = shuffle(rng, [
    `[Condition] ${condition}`,
    ...decoyConds.map((d) => `[Condition] ${d}`),
  ]).slice(0, 3);
  if (!conditionOptions.some((x) => x.includes(condition))) conditionOptions[0] = `[Condition] ${condition}`;
  const actionOptions = shuffle(rng, [
    ...actionsCorrect.map((a) => `[Action] ${a}`),
    ...actionsWrong.map((a) => `[Action] ${a}`),
  ]);
  const monitorOptions = shuffle(rng, [
    ...monitorsCorrect.map((m) => `[Monitor] ${m}`),
    ...monitorsWrong.slice(0, 2).map((m) => `[Monitor] ${m}`),
  ]);
  const choices = [...conditionOptions, ...actionOptions, ...monitorOptions];
  const correctIndexes = [];
  choices.forEach((ch, i) => {
    if (ch === `[Condition] ${condition}`) correctIndexes.push(i);
    if (actionsCorrect.some((a) => ch === `[Action] ${a}`)) correctIndexes.push(i);
    if (monitorsCorrect.some((m) => ch === `[Monitor] ${m}`)) correctIndexes.push(i);
  });
  const age = pick(rng, AGES);
  const finding = pick(rng, c.findings);
  return {
    id: `q-ngn-${String(idNum).padStart(5, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'bowtie',
    stem: `A ${age}-year-old client presents with ${finding}. Complete the bow-tie for this ${category} scenario: 1 condition, 2 actions, 2 monitors.`,
    choices,
    correctIndex: correctIndexes[0] ?? 0,
    correctIndexes: correctIndexes.sort((a, b) => a - b),
    rationale: `Condition ${condition}; actions ${actionsCorrect.join('; ')}; monitors ${monitorsCorrect.join('; ')}.`,
    difficulty: 'hard',
    sourceInspiration: 'nurseslabs-openrn-themes',
  };
}

function buildTrend(rng, category, idNum) {
  const age = pick(rng, AGES);
  const patterns = [
    {
      table: '08:00 HR 96 RR 20 SpO₂ 95%\n09:00 HR 112 RR 24 SpO₂ 91%\n10:00 HR 128 RR 30 SpO₂ 87%',
      correct: 'Escalate oxygen per protocol and notify provider of deterioration',
      wrongs: ['Continue routine rounding only', 'Ambulate to raise SpO₂', 'Defer assessment to tomorrow'],
      rationale: 'Worsening HR/RR with falling SpO₂ is a deteriorating oxygenation trend.',
    },
    {
      table: 'Day1 76.2 kg → Day2 77.0 kg → Day3 78.1 kg with new orthopnea',
      correct: 'Assess fluid overload and notify provider of weight-gain trend',
      wrongs: ['Ignore as expected', 'Add salt to diet', 'Stop daily weights'],
      rationale: 'Rising weight plus orthopnea suggests fluid retention.',
    },
    {
      table: 'K+ 5.0 → 5.6 → 6.4 with peaked T waves',
      correct: 'Notify urgently; maintain cardiac monitoring; prepare ordered treatment',
      wrongs: ['Give banana', 'Recheck next week only', 'Stop telemetry'],
      rationale: 'Rising potassium with ECG changes is an emergency trend.',
    },
    {
      table: 'Glucose 200 → 248 → 310 mg/dL fasting over 3 days',
      correct: 'Give insulin per ordered parameters and report upward trend',
      wrongs: ['Wait a week', 'Replace insulin with herbs', 'Ignore if asymptomatic'],
      rationale: 'Progressive hyperglycemia needs protocol coverage and notification.',
    },
    {
      table: 'Temp 37.3°C → 38.1°C → 39.0°C postoperatively',
      correct: 'Assess wound/IV sites and notify provider of rising fever',
      wrongs: ['Assume benign and skip assessment', 'Bundle in blankets; delay VS', 'Discharge now'],
      rationale: 'Escalating postoperative fever needs infection workup cues.',
    },
    {
      table: 'Pain 3/10 → 6/10 → 9/10 with cast tightness and cool toes',
      correct: 'Notify provider immediately for possible compartment syndrome',
      wrongs: ['Apply ice and reassess tomorrow', 'Encourage ambulation', 'Remove cast yourself without orders'],
      rationale: 'Rising pain with perfusion changes is a surgical emergency trend.',
    },
  ];
  const p = pick(rng, patterns);
  const choices = shuffle(rng, [p.correct, ...p.wrongs]);
  const correctIndex = choices.indexOf(p.correct);
  return {
    id: `q-ngn-${String(idNum).padStart(5, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'trend',
    stem: `A ${age}-year-old client on a ${category} pathway has this trend:\n${p.table}\nWhich nursing action is the priority?`,
    choices,
    correctIndex,
    correctIndexes: [correctIndex],
    rationale: p.rationale,
    difficulty: pick(rng, ['medium', 'hard']),
    sourceInspiration: 'nurseslabs-openrn-themes',
  };
}

const builders = {
  standard: buildStandard,
  sata: buildSata,
  ordered: buildOrdered,
  bowtie: buildBowtie,
  trend: buildTrend,
};

function loadExisting() {
  const items = [];
  if (!fs.existsSync(OUT)) return items;
  for (const f of fs.readdirSync(OUT).filter((x) => /^youtube-ngn-batch-\d+\.json$/.test(x)).sort()) {
    items.push(...JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')));
  }
  return items;
}

function writeAllBatches(allItems) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(MOBILE, { recursive: true });
  // remove old batches
  for (const dir of [OUT, MOBILE]) {
    for (const f of fs.readdirSync(dir).filter((x) => /^youtube-ngn-batch-\d+\.json$/.test(x))) {
      fs.unlinkSync(path.join(dir, f));
    }
  }
  const batchFiles = [];
  for (let b = 0; b < Math.ceil(allItems.length / BATCH_SIZE); b++) {
    const slice = allItems.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
    const name = `youtube-ngn-batch-${b + 1}.json`;
    fs.writeFileSync(path.join(OUT, name), JSON.stringify(slice));
    fs.writeFileSync(
      path.join(MOBILE, name),
      JSON.stringify(slice.map((q) => ({ ...q, system: mapSystemApi(q.system) })))
    );
    batchFiles.push({ name, count: slice.length, batch: b + 1 });
  }
  return batchFiles;
}

function main() {
  const existing = loadExisting();
  const rng = mulberry32(20261202 + existing.length);
  const seenFp = new Set();
  const recent = [];
  const formatCounts = {};
  const categoryCounts = {};

  for (const q of existing) {
    seenFp.add(fingerprint(q.stem + '|' + (q.choices || []).join('|')));
    recent.push(q.stem);
    formatCounts[q.format] = (formatCounts[q.format] || 0) + 1;
    categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
  }

  const all = [...existing];
  let consecSkips = 0;
  let skippedNearDup = 0;
  let skippedFail = 0;
  let attempts = 0;
  let nextId = all.length + 1;

  while (all.length < HARD_CAP && consecSkips < MAX_CONSEC_SKIPS) {
    attempts++;
    const format = weightedFormat(rng, formatCounts);
    const category = weightedCategory(rng, categoryCounts);
    let q;
    try {
      q = builders[format](rng, category, nextId);
    } catch {
      skippedFail++;
      consecSkips++;
      continue;
    }
    const fp = fingerprint(q.stem + '|' + q.choices.join('|'));
    if (seenFp.has(fp)) {
      skippedNearDup++;
      consecSkips++;
      continue;
    }
    let tooClose = false;
    for (let i = recent.length - 1; i >= Math.max(0, recent.length - 300); i--) {
      if (jaccardTokens(q.stem, recent[i]) >= JACCARD_LIMIT) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) {
      skippedNearDup++;
      consecSkips++;
      continue;
    }

    seenFp.add(fp);
    recent.push(q.stem);
    all.push(q);
    formatCounts[format] = (formatCounts[format] || 0) + 1;
    categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    nextId++;
    consecSkips = 0;

    if (all.length % 500 === 0) {
      console.error(`progress ${all.length}/${HARD_CAP}`);
    }
  }

  const batchFiles = writeAllBatches(all);
  const stopReason =
    all.length >= HARD_CAP
      ? 'hard_cap'
      : consecSkips >= MAX_CONSEC_SKIPS
        ? 'uniqueness_exhausted'
        : 'unknown';

  const meta = {
    generatedAt: new Date().toISOString(),
    total: all.length,
    previous: existing.length,
    added: all.length - existing.length,
    hardCap: HARD_CAP,
    stopReason,
    skippedNearDup,
    skippedFail,
    attempts,
    consecSkipsAtStop: consecSkips,
    formatCounts,
    categoryCounts,
    batchFiles,
    sources: [
      'Nurseslabs free NCLEX/nursing test banks (topic inspiration; not copied)',
      'Open RN textbooks CC BY 4.0 NGN-style activities (clinical judgment patterns; not copied)',
    ],
  };
  fs.writeFileSync(path.join(OUT, 'youtube-ngn-meta.json'), JSON.stringify(meta, null, 2));
  console.log(JSON.stringify(meta, null, 2));
}

main();

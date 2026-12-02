#!/usr/bin/env node
/**
 * Dual expansion:
 *  (1) Open RN–adapted NCLEX/NGN items from Open RN textbook clinical themes
 *      (WTCS Pressbooks / OpenRN; chapter activities often CC BY-NC 4.0 —
 *       adapted originals with attribution; not verbatim H5P dumps).
 *  (2) Original Nurseslabs-topic-inspired items (no Nurseslabs verbatim copy).
 *
 * Dedupes against existing youtube-ngn-batch-*.json + prior openrn/nurseslabs batches.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'backend/prisma/data');
const MOBILE = path.join(ROOT, 'nclex-rn-prep/data/bank');
const BATCH = 500;
const JACCARD = 0.88;
const OPENRN_TARGET = 1500;
const NL_TARGET = 2000;
const MAX_CONSEC = 6000;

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
const SYSTEM = {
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
const AGES = [19, 23, 28, 34, 41, 47, 52, 58, 63, 69, 74, 81, 86];
const SEXES = ['female', 'male', 'adult'];
const SETTINGS = [
  'med-surg unit',
  'telemetry',
  'ED',
  'clinic',
  'LTC',
  'home health',
  'psych unit',
  'L&D',
  'peds floor',
  'ICU step-down',
];
const DIFFS = ['easy', 'medium', 'hard'];

/** Open RN curriculum theme pools (Fundamentals, Pharm, MH, Skills, Health Alterations). */
const OPENRN = {
  fundamentals: {
    conditions: [
      'ineffective breathing pattern with pneumonia',
      'sensory deficit risk',
      'postop delirium risk',
      'anxiety before diagnostic testing',
      'impaired mobility after hip surgery',
      'fall risk with orthostatic symptoms',
      'skin integrity risk with edema',
      'fluid volume overload cues',
    ],
    findings: [
      'crackles, SpO₂ 91% on room air, RR 28',
      'weight up 10 lb / 3 weeks; ankle edema 2+',
      'POD2 agitation after previously mild forgetfulness',
      'dry mouth, diaphoretic, BP 180/96, pacing',
      'dizziness on standing; cool clammy skin',
    ],
    actions: [
      'cluster relevant cues and escalate oxygenation support as ordered',
      'validate subjective/objective data before planning',
      'use least restrictive delirium safety measures first',
      'reduce environmental distractions; use therapeutic communication',
      'teach activity pacing and daily weights as ordered',
    ],
    distractors: [
      'ignore family secondary data as irrelevant',
      'titrate vasoactive IV drips as a student without supervision',
      'discuss identifiable client details loudly in the breakroom',
      'restrain first for any confusion without assessment',
    ],
    monitors: ['SpO₂/RR trend', 'weight/edema', 'mentation', 'orthostatic BP'],
  },
  ethics: {
    conditions: [
      'HIPAA breakroom disclosure',
      'student scope of practice conflict',
      'consent with limited English proficiency',
      'advance directive vs family request',
      'mandatory reporting suspicion',
    ],
    findings: [
      'staff discussing private client details off the unit',
      'asked to titrate critical meds beyond student role',
      'family demands full code against written AD',
      'consent form only in English for LEP client',
    ],
    actions: [
      'redirect conversation; report privacy breach per policy',
      'decline out-of-scope action; notify instructor/charge',
      'advocate for documented client wishes',
      'obtain qualified medical interpreter',
    ],
    distractors: [
      'join the gossip to fit in',
      'perform the out-of-scope titration anyway',
      'let a child interpret surgical consent',
      'post de-identified-enough details on social media',
    ],
    monitors: ['privacy compliance', 'scope adherence', 'interpreter use', 'AD alignment'],
  },
  psychiatric: {
    conditions: [
      'moderate Alzheimer agitation',
      'acute mania',
      'panic attack',
      'SI with plan',
      'alcohol withdrawal',
      'therapeutic communication need',
    ],
    findings: [
      'yelling, cane waving after environmental trigger',
      'no sleep 36h; intrusive; pressured speech',
      'hyperventilation; fear of dying',
      'states plan and has means',
      'tremor, diaphoresis, HR 120',
    ],
    actions: [
      'identify/remove triggers; calm low-stimulus approach',
      'ask directly about SI/plan/means; maintain safety',
      'guide paced breathing with short phrases',
      'notify for withdrawal protocol / observation',
    ],
    distractors: [
      'argue that memories of deceased spouse are false in crisis',
      'force large group activity during mania',
      'leave high-risk client alone “to reflect”',
      'shame the client for suicidal thoughts',
    ],
    monitors: ['agitation triggers', 'safety behaviors', 'CIWA if ordered', 'sleep/intake'],
  },
  pharmacology: {
    conditions: [
      'furosemide + hypokalemia',
      'metoprolol teaching',
      'heparin safety',
      'opioid PCA sedation',
      'insulin peak hypoglycemia risk',
      'digoxin toxicity cues',
      'vancomycin infusion reaction',
      'warfarin INR elevation',
    ],
    findings: [
      'K 3.4 on daily loop diuretic',
      'RR 8; pinpoint pupils on PCA',
      'INR 4.0 with bruising',
      'halos, anorexia, HR 52 on digoxin',
      'flushing/itching mid-vancomycin',
    ],
    actions: [
      'hold/clarify dose; notify provider; follow protocol',
      'support airway; prepare naloxone if ordered',
      'stop/slow infusion per reaction protocol',
      'reinforce lab monitoring and bleeding precautions',
    ],
    distractors: [
      'double missed warfarin without guidance',
      'give extra insulin for symptomatic hypo',
      'ignore critical INR',
      'encourage high-K salt substitute freely on ACEI+spironolactone without review',
    ],
    monitors: ['K/ECG', 'RR/LOC', 'INR/aPTT', 'glucose'],
  },
  cardiac: {
    conditions: [
      'chronic HF exacerbation (Open RN Ms. J–type cues)',
      'STEMI pathway',
      'AF with RVR',
      'post-cath limb ischemia',
      'hypertensive urgency/emergency',
      'infective endocarditis teaching',
    ],
    findings: [
      'orthopnea, +10 lb, basilar crackles, SpO₂ 91%',
      'crushing pain; diaphoresis',
      'HR 148 irregular; dizzy',
      'cool pulseless cath-side limb',
    ],
    actions: [
      'upright positioning; oxygen to goal; notify',
      '12-lead ECG; continuous monitoring',
      'report limb ischemia immediately',
      'daily weights and sodium teaching when stable',
    ],
    distractors: [
      'ambulate during active chest pain',
      'flat positioning in pulmonary edema',
      'force oral fluids in ADHF',
    ],
    monitors: ['SpO₂', 'weight', 'rhythm', 'distal pulses'],
  },
  respiratory: {
    conditions: [
      'pneumonia oxygenation failure',
      'COPD exacerbation',
      'PE',
      'asthma attack',
      'tracheostomy suction readiness',
      'aspiration precautions',
    ],
    findings: [
      'scattered crackles; needs 4 L NC for SpO₂ 94%',
      'sudden dyspnea SpO₂ 88%',
      'wheeze + accessory use',
      'unilateral absent sounds',
    ],
    actions: [
      'optimize positioning/oxygen; reassess work of breathing',
      'ordered bronchodilators',
      'NPO until swallow screen if indicated',
      'escalate for decompensation',
    ],
    distractors: [
      'leave hypoxic client to finish charting first',
      'tongue-blade exam if epiglottitis suspected',
      'flat positioning in severe dyspnea',
    ],
    monitors: ['SpO₂ trend', 'RR/effort', 'mentation', 'ABG if ordered'],
  },
  neuro: {
    conditions: [
      'delirium vs dementia differentiation',
      'rising ICP',
      'ischemic stroke window',
      'seizure safety',
      'autonomic dysreflexia',
      'meningitis precautions',
    ],
    findings: [
      'acute fluctuating confusion POD2',
      'declining LOC; pupil change',
      'sudden aphasia + unilateral weakness',
      'seizure >5 minutes',
    ],
    actions: [
      'collect additional delirium cues; treat causes',
      'stroke protocol / last known well',
      'protect airway; time seizure; notify',
      'HOB ~30°; head midline for ICP risk',
    ],
    distractors: [
      'oral fluids before swallow screen post-stroke',
      'restrain seizing limbs tightly',
      'assume all confusion is chronic dementia without assessment',
    ],
    monitors: ['LOC/pupils', 'airway', 'safety', 'seizure timing'],
  },
  endocrine: {
    conditions: [
      'hypoglycemia',
      'DKA',
      'HHS',
      'thyroid storm',
      'SIADH',
      'DI',
      'metformin teaching with illness',
    ],
    findings: [
      'glucose 44; diaphoretic; conscious',
      'glucose 480; Kussmaul; fruity breath',
      'polyuria; rising Na after head injury',
      'fever; HR 140; agitation; hyperthyroid history',
    ],
    actions: [
      '15 g carbs if safe swallow; recheck',
      'ordered IV fluids/insulin protocol',
      'notify endocrine emergency',
      'monitor neuro with Na shifts',
    ],
    distractors: [
      'extra insulin for symptomatic hypo',
      'free water restriction in DI without orders',
    ],
    monitors: ['glucose', 'LOC', 'electrolytes', 'fluid balance'],
  },
  renal: {
    conditions: [
      'renal colic pain priority',
      'hyperkalemia CKD',
      'AKI oliguria',
      'AV fistula protection',
      'PD peritonitis signs',
      'contrast nephropathy risk',
    ],
    findings: [
      'flank pain with nausea; temp 100°F',
      'K 6.5; peaked T waves',
      'oliguria; Cr rising',
      'cloudy PD effluent; abdominal pain',
    ],
    actions: [
      'manage pain per protocol; notify',
      'cardiac monitor; prepare K-lowering therapy',
      'protect fistula arm',
      'report PD infection signs',
    ],
    distractors: [
      'bananas during hyperkalemia',
      'BP cuff routinely on fistula arm',
      'ignore cloudy PD drainage',
    ],
    monitors: ['pain', 'K/ECG', 'UOP', 'fistula thrill'],
  },
  maternity: {
    conditions: [
      'late decelerations',
      'PPH',
      'preeclampsia with severe features',
      'magnesium toxicity',
      'newborn hypothermia',
      'mastitis teaching',
    ],
    findings: [
      'late decels with contractions',
      'pad saturated ≤15 min; lightheaded',
      'BP 170/110; HA; visual changes',
      'absent DTRs on magnesium',
    ],
    actions: [
      'left lateral; oxygen; stop oxytocin if infusing',
      'fundal massage; call for help',
      'notify for severe features',
      'hold Mg per protocol if toxicity; support airway',
    ],
    distractors: [
      'increase oxytocin during late decels',
      'delay fundal massage to chart',
    ],
    monitors: ['FHR', 'fundus/lochia', 'BP/reflexes', 'Mg toxicity signs'],
  },
  peds: {
    conditions: [
      'pediatric asthma exacerbation',
      'dehydration',
      'suspected epiglottitis',
      'weight-based high-alert dosing',
      'safe sleep education',
      'RSV bronchiolitis',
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
      'double-check weight-based meds',
      'teach safe sleep / car seat basics',
    ],
    distractors: [
      'tongue blade if epiglottitis suspected',
      'prone sleep with loose blankets',
      'aspirin for viral fever in child',
    ],
    monitors: ['work of breathing', 'hydration', 'temp', 'med response'],
  },
  eye: {
    conditions: [
      'acute angle-closure glaucoma',
      'retinal detachment',
      'chemical splash',
      'post-cataract restrictions',
      'macular degeneration teaching',
      'orbital cellulitis red flags',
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
      'reinforce activity restrictions as ordered',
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

/** Nurseslabs topic-map inspired pools (original wording; topics only). */
const NURSESLABS = {
  fundamentals: {
    conditions: [
      'blood transfusion reaction',
      'contact precautions',
      'airborne isolation',
      'sterile field break',
      'restraint renewal',
      'enteral feeding residual',
      'pressure injury stage assessment',
      'hand hygiene audit failure',
    ],
    findings: [
      'fever/chills 12 min into transfusion',
      'nonblanchable sacral redness',
      'residual 250 mL before feed',
      'attempting to climb side rails',
    ],
    actions: [
      'stop transfusion; NS new tubing; notify',
      'offload pressure; reassess skin',
      'maintain aspiration precautions; HOB up',
      'keep call light reachable; clear path',
    ],
    distractors: [
      'continue transfusion to finish the unit',
      'massage deep purple pressure area hard',
      'leave four side rails up for convenience',
    ],
    monitors: ['VS during transfusion', 'skin integrity', 'fall risk', 'I&O'],
  },
  ethics: OPENRN.ethics,
  psychiatric: {
    conditions: [
      'therapeutic communication barrier',
      'involuntary hold safety',
      'PTSD flashback',
      'anorexia refeeding risk',
      'acute psychosis',
      'severe depression with anergia',
    ],
    findings: [
      'responding to unseen stimuli; escalating voice',
      'client silent; poor intake 3 days',
      'flashback after loud noise',
    ],
    actions: [
      'present reality calmly without arguing delusions',
      'maintain observation; remove means',
      'offer presence; short concrete statements',
    ],
    distractors: [
      'challenge hallucinations as fake loudly',
      'promise secrecy about active SI plan',
    ],
    monitors: ['safety', 'intake', 'agitation', 'sleep'],
  },
  pharmacology: OPENRN.pharmacology,
  cardiac: OPENRN.cardiac,
  respiratory: OPENRN.respiratory,
  neuro: OPENRN.neuro,
  endocrine: OPENRN.endocrine,
  renal: OPENRN.renal,
  maternity: OPENRN.maternity,
  peds: OPENRN.peds,
  eye: OPENRN.eye,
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
  const weights = CATEGORIES.map((c) => 1 / Math.sqrt(counts[c] || 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = rng() * sum;
  for (let i = 0; i < CATEGORIES.length; i++) {
    r -= weights[i];
    if (r <= 0) return CATEGORIES[i];
  }
  return pick(rng, CATEGORIES);
}
function weightedFormat(rng, counts) {
  const base = { standard: 1.0, sata: 1.4, ordered: 1.45, bowtie: 1.5, trend: 1.5 };
  const weights = FORMATS.map((f) => base[f] / Math.sqrt(counts[f] || 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  let r = rng() * sum;
  for (let i = 0; i < FORMATS.length; i++) {
    r -= weights[i];
    if (r <= 0) return FORMATS[i];
  }
  return pick(rng, FORMATS);
}

function buildStandard(rng, pool, category, id, prefix, source) {
  const c = pool[category];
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
  ];
  return {
    id: `${prefix}-${String(id).padStart(5, '0')}`,
    system: SYSTEM[category],
    category,
    format: 'standard',
    stem: pick(rng, stems),
    choices,
    correctIndex,
    correctIndexes: [correctIndex],
    rationale: `Priority care for ${condition} with ${finding}: ${correct}.`,
    difficulty: pick(rng, DIFFS),
    sourceInspiration: source,
  };
}

function buildSata(rng, pool, category, id, prefix, source) {
  const c = pool[category];
  const age = pick(rng, AGES);
  const condition = pick(rng, c.conditions);
  const corrects = shuffle(rng, [...c.actions]).slice(0, Math.min(3, c.actions.length));
  const wrongs = shuffle(rng, [...c.distractors]).slice(0, 2);
  const choices = shuffle(rng, [...corrects, ...wrongs]);
  const correctIndexes = choices
    .map((ch, i) => (corrects.includes(ch) ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b);
  return {
    id: `${prefix}-${String(id).padStart(5, '0')}`,
    system: SYSTEM[category],
    category,
    format: 'sata',
    stem: `A ${age}-year-old client with ${condition} requires nursing interventions. Which actions are appropriate? Select all that apply.`,
    choices,
    correctIndex: correctIndexes[0] ?? 0,
    correctIndexes,
    rationale: `Appropriate actions: ${corrects.join('; ')}.`,
    difficulty: pick(rng, DIFFS),
    sourceInspiration: source,
  };
}

function buildOrdered(rng, pool, category, id, prefix, source) {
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
  const condition = pick(rng, pool[category].conditions);
  return {
    id: `${prefix}-${String(id).padStart(5, '0')}`,
    system: SYSTEM[category],
    category,
    format: 'ordered',
    stem: `A ${age}-year-old client with ${condition} needs a sequenced response. Place the nursing actions in the correct order.`,
    choices: shuffled,
    correctIndex: correctIndexes[0],
    correctIndexes,
    rationale: `Safe sequence: ${steps.join(' → ')}.`,
    difficulty: pick(rng, ['medium', 'hard']),
    sourceInspiration: source,
  };
}

function buildBowtie(rng, pool, category, id, prefix, source) {
  const c = pool[category];
  const condition = pick(rng, c.conditions);
  const decoyConds = shuffle(
    rng,
    CATEGORIES.filter((x) => x !== category).flatMap((cat) => pool[cat].conditions)
  ).slice(0, 2);
  const actionsCorrect = shuffle(rng, c.actions).slice(0, 2);
  const actionsWrong = shuffle(rng, c.distractors).slice(0, 2);
  const monitorsCorrect = shuffle(rng, c.monitors).slice(0, 2);
  const monitorsWrong = ['cafeteria dessert preference', 'favorite TV channel', 'shoe size'];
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
    id: `${prefix}-${String(id).padStart(5, '0')}`,
    system: SYSTEM[category],
    category,
    format: 'bowtie',
    stem: `A ${age}-year-old client presents with ${finding}. Complete the bow-tie for this ${category} scenario: 1 condition, 2 actions, 2 monitors.`,
    choices,
    correctIndex: correctIndexes[0] ?? 0,
    correctIndexes: correctIndexes.sort((a, b) => a - b),
    rationale: `Condition ${condition}; actions ${actionsCorrect.join('; ')}; monitors ${monitorsCorrect.join('; ')}.`,
    difficulty: 'hard',
    sourceInspiration: source,
  };
}

function buildTrend(rng, pool, category, id, prefix, source) {
  const age = pick(rng, AGES);
  const patterns = [
    {
      table: '08:00 SpO₂ 95% RR 20\n09:00 SpO₂ 91% RR 24\n10:00 SpO₂ 87% RR 30',
      correct: 'Escalate oxygen per protocol and notify provider of deterioration',
      wrongs: ['Continue routine rounding only', 'Ambulate to raise SpO₂', 'Defer assessment to tomorrow'],
      rationale: 'Worsening oxygenation trend requires escalation.',
    },
    {
      table: 'Day1 76.2 kg → Day2 77.1 kg → Day3 78.3 kg with new orthopnea',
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
    id: `${prefix}-${String(id).padStart(5, '0')}`,
    system: SYSTEM[category],
    category,
    format: 'trend',
    stem: `A ${age}-year-old client on a ${category} pathway has this trend:\n${p.table}\nWhich nursing action is the priority?`,
    choices,
    correctIndex,
    correctIndexes: [correctIndex],
    rationale: p.rationale,
    difficulty: pick(rng, ['medium', 'hard']),
    sourceInspiration: source,
  };
}

const builders = {
  standard: buildStandard,
  sata: buildSata,
  ordered: buildOrdered,
  bowtie: buildBowtie,
  trend: buildTrend,
};

/** Hand-adapted Open RN scenario items (from published chapter text). */
function openRnHandItems(startId) {
  const items = [];
  let id = startId;
  const push = (q) => {
    items.push({
      ...q,
      id: `q-openrn-${String(id++).padStart(5, '0')}`,
      sourceInspiration: 'open-rn-cc-by-nc-adapted',
    });
  };

  push({
    system: 'med_surg',
    category: 'cardiac',
    format: 'sata',
    stem:
      'A 74-year-old client with heart failure history is admitted with shortness of breath, ankle swelling, and fatigue. Weight is up 10 lb in 3 weeks. Vitals: BP 162/96, HR 88, SpO₂ 91% on room air, RR 28. Exam shows bilateral basilar crackles and 2+ pitting ankle edema; K+ is 3.4 mEq/L on daily furosemide. Which findings are priority relevant cues the nurse should recognize? Select all that apply.',
    choices: [
      'Weight gain of 10 lb in 3 weeks',
      'SpO₂ 91% on room air with RR 28',
      'Bilateral basilar crackles and 2+ pitting edema',
      'Serum potassium 3.4 mEq/L while on a loop diuretic',
      'Favorite television channel preference',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 2, 3],
    rationale:
      'Adapted from Open RN Nursing Fundamentals HF scenario cues (Ms. J–type): fluid overload, hypoxemia, and hypokalemia on diuretic therapy are clinically significant; entertainment preference is not.',
    difficulty: 'medium',
  });
  // fix correctIndexes after shuffle? keep stable order above with correctIndexes matching
  items[items.length - 1].correctIndexes = [0, 1, 2, 3];

  push({
    system: 'med_surg',
    category: 'cardiac',
    format: 'standard',
    stem:
      'A 74-year-old client with chronic heart failure reports orthopnea and a 10-lb weight gain. SpO₂ is 91% on room air with bilateral crackles. Which nursing action is the priority?',
    choices: [
      'Place the client upright and apply oxygen per protocol while notifying the provider',
      'Encourage ambulation in the hallway to improve stamina',
      'Restrict assessment to ankle measurements only',
      'Offer a high-sodium snack to improve appetite',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale: 'Open RN–adapted HF priority: improve oxygenation and escalate for fluid overload.',
    difficulty: 'medium',
  });

  push({
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'standard',
    stem:
      'A nursing student in the CCU is told by a nurse to increase a vasoactive IV infusion if systolic BP drops below 90 mm Hg while the nurse steps away. What is the appropriate student response?',
    choices: [
      'Decline; titration of this medication is outside the student role and notify the instructor',
      'Increase the drip immediately whenever SBP is <90',
      'Ask a visitor to watch the monitor instead',
      'Change the ordered parameters without notifying anyone',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale: 'Open RN Fundamentals scope-of-practice learning activity: students must not take actions outside their role.',
    difficulty: 'easy',
  });

  push({
    system: 'fundamentals',
    category: 'ethics',
    format: 'standard',
    stem:
      'During a breakroom lunch, a staff nurse loudly discusses identifiable client care details. What should the nursing student do first?',
    choices: [
      'Redirect the conversation and report the privacy breach per facility policy',
      'Join the discussion to show unit culture fit',
      'Post a summary online with only the room number',
      'Ignore the issue because breakrooms are private',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale: 'Open RN–adapted HIPAA learning activity: protect privacy and escalate.',
    difficulty: 'easy',
  });

  push({
    system: 'med_surg',
    category: 'neuro',
    format: 'standard',
    stem:
      'A 77-year-old client who was functionally independent with mild forgetfulness becomes severely confused and agitated on postoperative day 2 after hip replacement. Which condition should the nurse suspect first?',
    choices: [
      'Acute delirium (until proven otherwise)',
      'Expected uncomplicated recovery without further assessment',
      'Longstanding stable dementia as the only explanation',
      'Normal grief solely from missing home',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale: 'Open RN–adapted Clara scenario: acute fluctuating postop change suggests delirium.',
    difficulty: 'medium',
  });

  push({
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'sata',
    stem:
      'An 82-year-old memory-care resident with moderate Alzheimer disease becomes anxious and waves a cane threateningly after a loud stimulus. Which nursing actions are appropriate? Select all that apply.',
    choices: [
      'Assess for and remove environmental triggers',
      'Use a calm, low-stimulus therapeutic approach',
      'Maintain staff and client safety',
      'Argue that the client’s memories are incorrect',
      'Leave the client alone in a locked room without observation',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 2],
    rationale: 'Open RN–adapted Betty scenario: safety, trigger removal, therapeutic approach; avoid arguing and unsafe isolation.',
    difficulty: 'medium',
  });

  push({
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'ordered',
    stem:
      'A 57-year-old client awaiting diagnostic tests is pacing, fidgeting, tachypneic (RR 30), hypertensive (180/96), diaphoretic, and repeatedly asking how long the tests will take. Place the nursing actions in the best initial sequence.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    rationale: '',
    difficulty: 'medium',
  });
  {
    const steps = [
      'Ensure immediate safety and remain with the client',
      'Perform a focused assessment of ABCs and anxiety cues',
      'Use therapeutic communication to explore understanding and fears',
      'Implement calming interventions and notify the provider as needed',
      'Document findings, interventions, and response',
    ];
    const q = items[items.length - 1];
    // leave in correct order for ordered? App expects shuffled choices + correctIndexes mapping to order
    const shuffled = [...steps].reverse();
    q.choices = shuffled;
    q.correctIndexes = steps.map((s) => shuffled.indexOf(s));
    q.correctIndex = q.correctIndexes[0];
    q.rationale = `Open RN–adapted Mark S. anxiety scenario sequence: ${steps.join(' → ')}.`;
  }

  push({
    system: 'med_surg',
    category: 'respiratory',
    format: 'standard',
    stem:
      'An 83-year-old client with worsening pneumonia has scattered crackles, diminished breath sounds, and requires 4 L O₂ via nasal cannula to keep SpO₂ at 94%. The priority nursing focus for Ineffective Breathing Pattern is to:',
    choices: [
      'Optimize positioning and oxygen therapy while monitoring work of breathing',
      'Discourage coughing to keep the client quiet',
      'Keep the head of bed flat for comfort',
      'Delay reassessment until the next scheduled rounds only',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale: 'Open RN–adapted Mrs. Jones pneumonia oxygenation priority.',
    difficulty: 'medium',
  });

  push({
    system: 'med_surg',
    category: 'renal',
    format: 'standard',
    stem:
      'A client arrives to the ED with renal calculi, moderate-to-severe flank pain, nausea, and temperature 100°F (37.8°C). Which nursing priority is most appropriate initially?',
    choices: [
      'Manage pain while continuing assessment and notifying the provider',
      'Focus only on dietary teaching before analgesia',
      'Encourage delayed voiding to rest the bladder',
      'Ignore fever because stones are never associated with infection risk',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale: 'Open RN / NCLEX-style renal colic priority adapted from common Open RN test-bank themes: analgesia and ongoing assessment.',
    difficulty: 'medium',
  });

  push({
    system: 'med_surg',
    category: 'pharmacology',
    format: 'trend',
    stem:
      'A client on daily furosemide and metoprolol for heart failure has this potassium trend:\nDay1 K+ 3.9 → Day2 K+ 3.6 → Day3 K+ 3.3 with new muscle cramps.\nWhich action is the priority?',
    choices: [
      'Notify the provider of the downward K+ trend and hold/clarify diuretic per protocol',
      'Encourage unlimited bananas and skip notification',
      'Stop telemetry because cramps are benign',
      'Double the next furosemide dose',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale: 'Open RN pharmacology/HF theme: falling potassium on loop diuretics needs escalation.',
    difficulty: 'hard',
  });

  return items;
}

function loadExistingStems() {
  const stems = [];
  const fps = new Set();
  const formatCounts = {};
  const categoryCounts = {};
  if (!fs.existsSync(OUT)) return { stems, fps, formatCounts, categoryCounts, count: 0 };
  const files = fs
    .readdirSync(OUT)
    .filter((f) => /^(youtube-ngn|openrn|nurseslabs-inspired)-batch-\d+\.json$/.test(f));
  let count = 0;
  for (const f of files) {
    const arr = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'));
    for (const q of arr) {
      count++;
      stems.push(q.stem);
      fps.add(fingerprint(q.stem + '|' + (q.choices || []).join('|')));
      formatCounts[q.format] = (formatCounts[q.format] || 0) + 1;
      categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
    }
  }
  return { stems, fps, formatCounts, categoryCounts, count };
}

function isNearDup(stem, choices, fps, recent) {
  const fp = fingerprint(stem + '|' + choices.join('|'));
  if (fps.has(fp)) return true;
  for (let i = recent.length - 1; i >= Math.max(0, recent.length - 400); i--) {
    if (jaccardTokens(stem, recent[i]) >= JACCARD) return true;
  }
  return false;
}

function generateStream({
  label,
  pool,
  source,
  prefix,
  target,
  rng,
  fps,
  recent,
  formatCounts,
  categoryCounts,
  startId,
  seedHand = [],
}) {
  const out = [...seedHand];
  for (const q of seedHand) {
    fps.add(fingerprint(q.stem + '|' + q.choices.join('|')));
    recent.push(q.stem);
    formatCounts[q.format] = (formatCounts[q.format] || 0) + 1;
    categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
  }
  let consec = 0;
  let skippedNear = 0;
  let skippedFail = 0;
  let nextId = startId + seedHand.length;
  while (out.length < target && consec < MAX_CONSEC) {
    const format = weightedFormat(rng, formatCounts);
    const category = weightedCategory(rng, categoryCounts);
    let q;
    try {
      q = builders[format](rng, pool, category, nextId, prefix, source);
    } catch {
      skippedFail++;
      consec++;
      continue;
    }
    if (isNearDup(q.stem, q.choices, fps, recent)) {
      skippedNear++;
      consec++;
      continue;
    }
    fps.add(fingerprint(q.stem + '|' + q.choices.join('|')));
    recent.push(q.stem);
    out.push(q);
    formatCounts[format] = (formatCounts[format] || 0) + 1;
    categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    nextId++;
    consec = 0;
  }
  return {
    label,
    items: out,
    skippedNear,
    skippedFail,
    stopReason: out.length >= target ? 'target' : 'uniqueness_exhausted',
  };
}

function writeSeries(prefix, items) {
  // remove old series files
  for (const dir of [OUT, MOBILE]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir).filter((x) => x.startsWith(`${prefix}-batch-`) && x.endsWith('.json'))) {
      fs.unlinkSync(path.join(dir, f));
    }
  }
  const batchFiles = [];
  for (let b = 0; b < Math.ceil(items.length / BATCH); b++) {
    const slice = items.slice(b * BATCH, (b + 1) * BATCH);
    const name = `${prefix}-batch-${b + 1}.json`;
    fs.writeFileSync(path.join(OUT, name), JSON.stringify(slice));
    fs.writeFileSync(
      path.join(MOBILE, name),
      JSON.stringify(slice.map((q) => ({ ...q, system: mapSystemApi(q.system) })))
    );
    batchFiles.push({ name, count: slice.length });
  }
  return batchFiles;
}

function countsOf(items) {
  const formatCounts = {};
  const categoryCounts = {};
  for (const q of items) {
    formatCounts[q.format] = (formatCounts[q.format] || 0) + 1;
    categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
  }
  return { formatCounts, categoryCounts };
}

function main() {
  const existing = loadExistingStems();
  const fps = existing.fps;
  const recent = [...existing.stems];
  // global format/category for weighting underrepresented overall
  const formatCounts = { ...existing.formatCounts };
  const categoryCounts = { ...existing.categoryCounts };

  const hand = openRnHandItems(1);
  // filter hand against existing
  const handKept = [];
  for (const q of hand) {
    if (isNearDup(q.stem, q.choices, fps, recent)) continue;
    handKept.push(q);
  }

  const open = generateStream({
    label: 'openrn',
    pool: OPENRN,
    source: 'open-rn-cc-by-nc-adapted',
    prefix: 'q-openrn',
    target: OPENRN_TARGET,
    rng: mulberry32(20261202),
    fps,
    recent,
    formatCounts,
    categoryCounts,
    startId: 1,
    seedHand: handKept,
  });

  const nl = generateStream({
    label: 'nurseslabs-inspired',
    pool: NURSESLABS,
    source: 'nurseslabs-topic-inspired-original',
    prefix: 'q-nlins',
    target: NL_TARGET,
    rng: mulberry32(20261203),
    fps,
    recent,
    formatCounts,
    categoryCounts,
    startId: 1,
    seedHand: [],
  });

  const openBatches = writeSeries('openrn', open.items);
  const nlBatches = writeSeries('nurseslabs-inspired', nl.items);

  const meta = {
    generatedAt: new Date().toISOString(),
    previousJsonBankApprox: existing.count,
    openRn: {
      fetchedInteractiveH5P: 0,
      note:
        'Open RN NGN H5P activities are interactive embeds; items are CC BY-NC–adapted originals from Open RN textbook clinical themes plus hand-adapted chapter scenarios (Fundamentals HF/scope/HIPAA/delirium/Alzheimer/anxiety/pneumonia).',
      added: open.items.length,
      skippedNearDup: open.skippedNear,
      skippedFail: open.skippedFail,
      stopReason: open.stopReason,
      handAdaptedKept: handKept.length,
      ...countsOf(open.items),
      batchFiles: openBatches,
      attribution:
        'Adapted from Open RN / WTCS Pressbooks nursing OER (often CC BY-NC 4.0). Not affiliated with Open RN.',
    },
    nurseslabsInspired: {
      added: nl.items.length,
      skippedNearDup: nl.skippedNear,
      skippedFail: nl.skippedFail,
      stopReason: nl.stopReason,
      ...countsOf(nl.items),
      batchFiles: nlBatches,
      note: 'Original items inspired by Nurseslabs topic coverage; no Nurseslabs verbatim republication.',
    },
    combinedAdded: open.items.length + nl.items.length,
    newJsonBankEstimate: existing.count + open.items.length + nl.items.length,
  };
  fs.writeFileSync(path.join(OUT, 'openrn-nurseslabs-meta.json'), JSON.stringify(meta, null, 2));
  console.log(JSON.stringify(meta, null, 2));
}

main();

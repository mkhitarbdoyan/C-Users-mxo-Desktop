#!/usr/bin/env node
/**
 * Generates ~1500 original NGN-style NCLEX practice items inspired by common
 * YouTube NCLEX/NGN teaching themes (bow-tie center→actions→monitors, trend
 * recognition, SATA option-by-option, ordered safety sequences, prioritization).
 * Not affiliated with NCSBN. Not verbatim copies of any video.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const TARGET = 1500;
const BATCH_SIZE = 500;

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

/** Approximate NCSBN-weighted share across available TopicCategory enums. */
const CATEGORY_QUOTAS = {
  fundamentals: 250,
  ethics: 80,
  psychiatric: 135,
  pharmacology: 240,
  cardiac: 120,
  respiratory: 120,
  neuro: 100,
  endocrine: 100,
  renal: 90,
  maternity: 100,
  peds: 100,
  eye: 65,
};

const FORMAT_QUOTAS = {
  standard: 630,
  sata: 270,
  ordered: 150,
  bowtie: 225,
  trend: 225,
};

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

const AGES = [19, 22, 28, 34, 41, 47, 52, 58, 63, 67, 72, 78, 84];
const SEXES = ['female', 'male'];
const SETTINGS = [
  'emergency department',
  'medical-surgical unit',
  'telemetry unit',
  'ICU step-down',
  'clinic visit',
  'home health visit',
  'postpartum unit',
  'pediatric unit',
  'psychiatric unit',
  'perioperative area',
];
const DIFFS = ['easy', 'medium', 'hard'];

const CLINICAL = {
  cardiac: {
    conditions: [
      'acute decompensated heart failure',
      'STEMI',
      'unstable angina',
      'atrial fibrillation with RVR',
      'symptomatic bradycardia',
      'hypertensive urgency',
      'cardiac tamponade',
      'infective endocarditis',
    ],
    findings: [
      'crackles and orthopnea',
      'crushing chest pain with diaphoresis',
      'irregular pulse of 142/min and dizziness',
      'muffled heart sounds with JVD and hypotension',
      'new murmur and splinter hemorrhages',
      'weight gain of 2.5 kg in 48 hours',
    ],
    actions: [
      'place upright and apply oxygen per protocol',
      'obtain 12-lead ECG and continuous monitoring',
      'notify provider and prepare ordered therapies',
      'hold digoxin for apical pulse <60 and notify',
      'assess for bleeding while on anticoagulants',
    ],
    distractors: [
      'encourage vigorous ambulation during chest pain',
      'lay the client flat to rest the heart',
      'force oral fluids during acute pulmonary edema',
      'stop cardiac monitoring to reduce anxiety',
    ],
    monitors: ['SpO₂ and work of breathing', 'blood pressure and mentation', 'cardiac rhythm', 'urine output and daily weight'],
  },
  respiratory: {
    conditions: [
      'acute pulmonary embolism',
      'COPD exacerbation',
      'pneumonia with hypoxia',
      'asthma exacerbation',
      'tension pneumothorax',
      'aspiration risk after stroke',
    ],
    findings: [
      'sudden dyspnea and SpO₂ 88% on room air',
      'wheezing with accessory muscle use',
      'unilateral absent breath sounds after central line',
      'productive cough and fever with rising RR',
    ],
    actions: [
      'apply oxygen and reassess work of breathing',
      'place in high Fowler or tripod position',
      'prepare for ordered bronchodilators',
      'keep NPO until swallow screen if aspiration risk',
      'call rapid response for acute decompensation',
    ],
    distractors: [
      'leave the hypoxic client to finish charting',
      'encourage ambulation during SpO₂ 86%',
      'lay flat during severe dyspnea',
      'hold oxygen because COPD “always runs low” without an order',
    ],
    monitors: ['SpO₂ trend', 'respiratory rate and effort', 'mental status', 'ABG results when ordered'],
  },
  neuro: {
    conditions: ['acute ischemic stroke', 'increased ICP', 'seizure', 'myasthenia crisis', 'spinal cord injury autonomic dysreflexia'],
    findings: [
      'sudden unilateral weakness and aphasia',
      'declining LOC with pupil change',
      'tonic-clonic activity lasting 3 minutes',
      'pounding headache and hypertension after SCI',
    ],
    actions: [
      'determine last known well and activate stroke protocol',
      'protect airway and time the seizure',
      'keep HOB ~30° with head midline',
      'sit upright and check for bladder distention in SCI',
      'report neuro decline immediately',
    ],
    distractors: [
      'give oral fluids before swallow screen',
      'ambulate a new stroke client to “test gait”',
      'force Trendelenburg for all neuro clients',
      'restrain seizure limbs tightly',
    ],
    monitors: ['LOC and pupils', 'airway patency', 'blood pressure', 'seizure duration'],
  },
  endocrine: {
    conditions: ['hypoglycemia', 'DKA', 'HHS', 'myxedema coma', 'thyroid storm', 'SIADH', 'diabetes insipidus'],
    findings: [
      'glucose 48 mg/dL with diaphoresis',
      'glucose 420 with Kussmaul respirations',
      'polyuria and rising sodium after head injury',
      'fever, tachycardia, and agitation with hyperthyroidism',
    ],
    actions: [
      'treat hypoglycemia with 15 g fast carbs if conscious',
      'start ordered IV fluids/insulin per DKA protocol',
      'hold sulfonylurea if NPO and notify provider',
      'monitor neuro status with sodium shifts',
    ],
    distractors: [
      'give extra insulin for symptomatic hypoglycemia',
      'force free water restriction in DI without orders',
      'ignore upward glucose trends for a week',
    ],
    monitors: ['capillary glucose', 'LOC', 'electrolytes', 'fluid balance'],
  },
  renal: {
    conditions: ['hyperkalemia in CKD', 'AKI', 'fluid overload on dialysis day', 'AV fistula complications', 'post-obstructive uropathy'],
    findings: [
      'K+ 6.4 with peaked T waves',
      'oliguria and rising creatinine',
      'no thrill/bruit in AV fistula',
      'weight gain and crackles before dialysis',
    ],
    actions: [
      'notify provider and continue cardiac monitoring',
      'prepare ordered potassium-lowering therapy',
      'protect fistula arm from BP/venipuncture',
      'assess fluid status and report gains >2 kg/48h',
    ],
    distractors: [
      'encourage bananas during hyperkalemia',
      'draw labs from the fistula casually',
      'stop monitoring because “CKD always has high K”',
    ],
    monitors: ['K+ and ECG', 'urine output', 'daily weight', 'fistula thrill/bruit'],
  },
  pharmacology: {
    conditions: [
      'warfarin therapy',
      'heparin infusion',
      'enoxaparin after ortho surgery',
      'opioid PCA',
      'vancomycin infusion',
      'insulin administration',
      'aminoglycoside therapy',
    ],
    findings: [
      'aPTT critically high with oozing',
      'new petechiae on warfarin',
      'RR 8 with pinpoint pupils on opioids',
      'red man syndrome during vancomycin',
    ],
    actions: [
      'stop heparin per protocol and notify provider',
      'hold opioid and support airway; prepare naloxone if ordered',
      'slow vancomycin and notify for reaction protocol',
      'verify rights and peak/trough timing',
    ],
    distractors: [
      'increase heparin when aPTT is already critical',
      'give IM vitamin K for heparin overdose without an order',
      'double antibiotic dose after one missed time',
    ],
    monitors: ['bleeding signs', 'aPTT/INR', 'respiratory rate', 'infusion site'],
  },
  psychiatric: {
    conditions: ['acute mania', 'panic attack', 'suicidal ideation with plan', 'alcohol withdrawal', 'acute psychosis'],
    findings: [
      'no sleep for 40 hours and intrusive behavior',
      'hyperventilation and fear of dying',
      'stated plan and access to means',
      'tremors, sweating, and rising HR after last drink',
    ],
    actions: [
      'provide low-stimulus environment',
      'ask directly about suicide plan/intent/means',
      'implement observation precautions',
      'guide paced breathing with short phrases',
      'notify provider for withdrawal protocol',
    ],
    distractors: [
      'leave a high-risk client alone to “reflect”',
      'argue that voices are not real during agitation',
      'force a large group meeting during mania',
    ],
    monitors: ['safety behaviors', 'CIWA if ordered', 'sleep and intake', 'agitation level'],
  },
  maternity: {
    conditions: ['late decelerations in labor', 'postpartum hemorrhage', 'preeclampsia', 'mastitis teaching', 'newborn hypothermia risk'],
    findings: [
      'FHR late decelerations',
      'pad saturated in 15 minutes with lightheadedness',
      'BP 168/110 with headache and visual changes',
      'boggy fundus after delivery',
    ],
    actions: [
      'reposition left lateral and apply oxygen',
      'fundal massage and assess lochia',
      'notify provider of severe preeclampsia signs',
      'support skin-to-skin and dry the newborn',
    ],
    distractors: [
      'increase oxytocin during late decelerations',
      'delay fundal massage for documentation',
      'ignore headache in hypertension after 20 weeks',
    ],
    monitors: ['FHR pattern', 'lochia and fundus', 'BP and reflexes', 'newborn temperature'],
  },
  peds: {
    conditions: ['pediatric asthma exacerbation', 'dehydration', 'febrile seizure teaching', 'medication safety', 'epiglottitis precautions'],
    findings: [
      'retractions and SpO₂ 90%',
      'fewer wet diapers and sunken fontanel',
      'drooling and tripoding in a toddler',
      'caregiver unsure about weight-based dosing',
    ],
    actions: [
      'sit upright and give ordered nebulizer',
      'notify provider for suspected epiglottitis; keep child calm',
      'teach rear-facing car seat use',
      'use weight-based dosing and double-check high-alert meds',
    ],
    distractors: [
      'inspect the throat with a tongue blade if epiglottitis suspected',
      'prop bottles in the crib',
      'give aspirin for viral fever in children',
    ],
    monitors: ['work of breathing', 'hydration status', 'temperature', 'medication response'],
  },
  eye: {
    conditions: ['acute angle-closure glaucoma', 'retinal detachment', 'chemical splash to eye', 'post-cataract care', 'conjunctivitis teaching'],
    findings: [
      'sudden severe eye pain, halos, nausea',
      'curtain over visual field with flashes',
      'chemical burn to cornea',
      'new vision decrease after eye surgery',
    ],
    actions: [
      'treat as emergency and notify provider urgently',
      'irrigate chemical exposure with saline immediately',
      'teach no heavy lifting after cataract surgery as ordered',
      'avoid rubbing the operative eye',
    ],
    distractors: [
      'patch both eyes and delay irrigation after chemical splash',
      'have the client bend forward repeatedly after cataract surgery',
      'share eye drops bottle between family members',
    ],
    monitors: ['pain and vision changes', 'pupil response', 'irrigation effectiveness', 'IOP when ordered'],
  },
  fundamentals: {
    conditions: ['fall risk', 'infection prevention', 'pressure injury prevention', 'blood transfusion safety', 'airway obstruction'],
    findings: [
      'confused older adult climbing over rails',
      'fever after central line day 3',
      'Stage 1 redness over sacrum',
      'fever/chills 10 minutes into transfusion',
    ],
    actions: [
      'keep call light in reach and clear pathways',
      'stop transfusion and keep IV open with NS new tubing',
      'reposition and offload pressure',
      'perform hand hygiene and aseptic technique',
    ],
    distractors: [
      'leave all four side rails up for convenience',
      'continue transfusion through a reaction “to finish the unit”',
      'massage a deep tissue pressure injury aggressively',
    ],
    monitors: ['fall incidents', 'VS during transfusion', 'skin integrity', 'infection signs'],
  },
  ethics: {
    conditions: ['informed refusal', 'interpreter need', 'confidentiality breach', 'capacity conflict with family', 'mandatory reporting'],
    findings: [
      'competent client refuses transfusion',
      'consent discussion in English only for LEP client',
      'coworker discusses diagnoses in elevator',
      'family demands treatment client refuses',
    ],
    actions: [
      'respect autonomous refusal and notify provider',
      'use qualified medical interpreter',
      'redirect and report privacy breach per policy',
      'advocate for the capable client’s stated wishes',
    ],
    distractors: [
      'let a minor child interpret surgical consent',
      'override a capable adult for family preference',
      'post client details on social media for “awareness”',
    ],
    monitors: ['documentation of refusal', 'interpreter use', 'privacy practices', 'care aligned with advance directives'],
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

function buildStandard(rng, category, n) {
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
  const stemVariants = [
    `A ${age}-year-old ${sex} client in the ${setting} with ${condition} shows ${finding}. Which nursing action should the nurse take first?`,
    `The nurse cares for a ${age}-year-old ${sex} client with ${condition} who develops ${finding}. What is the priority intervention?`,
    `During a ${setting} encounter, a ${age}-year-old client with ${condition} presents with ${finding}. Which action is most appropriate?`,
  ];
  const stem = pick(rng, stemVariants);
  return {
    id: `q-ngn-${String(n).padStart(4, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'standard',
    stem,
    choices,
    correctIndex,
    correctIndexes: [correctIndex],
    rationale: `For ${condition}, prioritize safety and ABCs: ${correct}. Distractors delay care or worsen risk when ${finding} is present.`,
    difficulty: pick(rng, DIFFS),
  };
}

function buildSata(rng, category, n) {
  const c = CLINICAL[category];
  const age = pick(rng, AGES);
  const condition = pick(rng, c.conditions);
  const corrects = shuffle(rng, c.actions).slice(0, 3);
  const wrongs = shuffle(rng, c.distractors).slice(0, 2);
  const choices = shuffle(rng, [...corrects, ...wrongs]);
  const correctIndexes = choices
    .map((ch, i) => (corrects.includes(ch) ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b);
  const stem = `A ${age}-year-old client with ${condition} needs nursing care. Which actions are appropriate? Select all that apply.`;
  return {
    id: `q-ngn-${String(n).padStart(4, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'sata',
    stem,
    choices,
    correctIndex: correctIndexes[0] ?? 0,
    correctIndexes,
    rationale: `Select interventions that protect safety for ${condition}: ${corrects.join('; ')}. Avoid actions that increase harm.`,
    difficulty: pick(rng, DIFFS),
  };
}

function buildOrdered(rng, category, n) {
  const templates = {
    default: [
      'Ensure scene/client safety and call for help if needed',
      'Perform focused assessment / ABCs',
      'Implement the priority intervention',
      'Notify the provider and reassess response',
      'Document findings and actions',
    ],
    transfusion: [
      'Stop the transfusion',
      'Keep IV open with normal saline using new tubing',
      'Notify provider and blood bank',
      'Monitor VS and complete reaction protocol specimens/documentation',
    ],
    isbarr: [
      'Introduce self, role, and location',
      'State situation (client and concern)',
      'Provide relevant background',
      'Share assessment and concern',
      'Make request and read back orders',
    ],
    hypo: [
      'Confirm symptoms and check glucose',
      'Give ~15 g fast-acting carbohydrate if conscious',
      'Recheck glucose in ~15 minutes',
      'Provide follow-up snack if next meal delayed',
    ],
  };
  const key =
    category === 'pharmacology' && rng() > 0.5
      ? 'transfusion'
      : category === 'fundamentals' && rng() > 0.5
        ? 'isbarr'
        : category === 'endocrine'
          ? 'hypo'
          : 'default';
  const steps = templates[key];
  const shuffled = shuffle(rng, steps);
  const correctIndexes = steps.map((s) => shuffled.indexOf(s));
  const age = pick(rng, AGES);
  const condition = pick(rng, CLINICAL[category].conditions);
  return {
    id: `q-ngn-${String(n).padStart(4, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'ordered',
    stem: `A ${age}-year-old client with ${condition} requires a sequenced nursing response (${key === 'default' ? 'priority sequence' : key}). Place the actions in the correct order.`,
    choices: shuffled,
    correctIndex: correctIndexes[0],
    correctIndexes,
    rationale: `Correct sequence protects safety first, then assessment/intervention, notification, and documentation (${steps.join(' → ')}).`,
    difficulty: pick(rng, ['medium', 'hard']),
  };
}

function buildBowtie(rng, category, n) {
  const c = CLINICAL[category];
  const condition = pick(rng, c.conditions);
  const otherConditions = shuffle(
    rng,
    CATEGORIES.filter((x) => x !== category).flatMap((cat) => CLINICAL[cat].conditions)
  ).slice(0, 2);
  const actionsCorrect = shuffle(rng, c.actions).slice(0, 2);
  const actionsWrong = shuffle(rng, c.distractors).slice(0, 2);
  const monitorsCorrect = shuffle(rng, c.monitors).slice(0, 2);
  const monitorsWrong = ['appetite at breakfast only', 'hair texture', 'preferred TV channel', 'shoe size'];
  const conditionOptions = shuffle(rng, [
    `[Condition] ${condition}`,
    ...otherConditions.map((x) => `[Condition] ${x}`),
  ]).slice(0, 3);
  // ensure correct condition present
  if (!conditionOptions.some((x) => x.includes(condition))) {
    conditionOptions[0] = `[Condition] ${condition}`;
  }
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
    id: `q-ngn-${String(n).padStart(4, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'bowtie',
    stem: `A ${age}-year-old client presents with ${finding}. Suspected clinical picture relates to ${category} care. Complete the bow-tie: select 1 condition, 2 actions, and 2 parameters to monitor.`,
    choices,
    correctIndex: correctIndexes[0] ?? 0,
    correctIndexes: correctIndexes.sort((a, b) => a - b),
    rationale: `Identify ${condition} first, then actions (${actionsCorrect.join('; ')}) and monitors (${monitorsCorrect.join('; ')}).`,
    difficulty: 'hard',
  };
}

function buildTrend(rng, category, n) {
  const age = pick(rng, AGES);
  const patterns = [
    {
      table: '08:00 HR 98 RR 20 SpO₂ 95%\n09:00 HR 110 RR 24 SpO₂ 92%\n10:00 HR 126 RR 28 SpO₂ 88%',
      correct: 'Escalate oxygen per protocol and notify the provider of the deteriorating trend',
      wrongs: [
        'Continue routine rounding only because each value is “nearly normal”',
        'Ambulate in the hallway to improve saturation',
        'Hold all assessments until tomorrow’s chest x-ray',
      ],
      rationale: 'Worsening HR/RR with falling SpO₂ signals deteriorating oxygenation — trends outweigh isolated mild abnormalities.',
    },
    {
      table: 'Day1 weight 78.0 kg\nDay2 78.7 kg\nDay3 79.6 kg with new orthopnea',
      correct: 'Assess for fluid overload and notify the provider of the weight-gain trend',
      wrongs: [
        'Document as expected and take no action',
        'Encourage high-sodium snacks',
        'Stop daily weights to avoid alarm',
      ],
      rationale: 'Rising weight with orthopnea suggests fluid retention requiring assessment and notification.',
    },
    {
      table: 'K+ Day1 5.1 → Day2 5.7 → Day3 6.3 with peaked T waves',
      correct: 'Notify provider urgently and maintain cardiac monitoring while preparing ordered treatment',
      wrongs: [
        'Give a banana for potassium support',
        'Recheck labs next week only',
        'Discontinue telemetry',
      ],
      rationale: 'Upward potassium trend with ECG changes is an emergency.',
    },
    {
      table: 'Glucose fasting 210 → 245 → 285 mg/dL over 3 days',
      correct: 'Administer insulin per ordered parameters and report the upward trend',
      wrongs: [
        'Ignore if no ketones today',
        'Replace insulin with herbs',
        'Wait another week without action',
      ],
      rationale: 'Progressive hyperglycemia needs protocol insulin coverage and provider communication.',
    },
    {
      table: 'Temp 37.4°C → 38.2°C → 39.1°C postoperatively',
      correct: 'Assess wound/IV sites and notify provider of rising fever trend',
      wrongs: [
        'Assume benign fever and skip assessment',
        'Bundle in blankets and delay vitals',
        'Discharge home immediately',
      ],
      rationale: 'Escalating postoperative fever requires infection assessment and notification.',
    },
  ];
  const p = pick(rng, patterns);
  const choices = shuffle(rng, [p.correct, ...p.wrongs]);
  const correctIndex = choices.indexOf(p.correct);
  return {
    id: `q-ngn-${String(n).padStart(4, '0')}`,
    system: SYSTEM_BY_CATEGORY[category],
    category,
    format: 'trend',
    stem: `A ${age}-year-old client on a ${category} pathway has this trend:\n${p.table}\nWhich nursing action is the priority?`,
    choices,
    correctIndex,
    correctIndexes: [correctIndex],
    rationale: p.rationale,
    difficulty: pick(rng, ['medium', 'hard']),
  };
}

function allocateSlots() {
  const slots = [];
  const formatPool = [];
  for (const [format, count] of Object.entries(FORMAT_QUOTAS)) {
    for (let i = 0; i < count; i++) formatPool.push(format);
  }
  // shuffle formats with fixed seed
  const rng = mulberry32(42);
  const formats = shuffle(rng, formatPool);

  const catPool = [];
  for (const [cat, count] of Object.entries(CATEGORY_QUOTAS)) {
    for (let i = 0; i < count; i++) catPool.push(cat);
  }
  const cats = shuffle(mulberry32(99), catPool);

  const n = Math.min(formats.length, cats.length, TARGET);
  for (let i = 0; i < n; i++) {
    slots.push({ format: formats[i], category: cats[i] });
  }
  return slots;
}

function main() {
  const existing = JSON.parse(fs.readFileSync('/tmp/existing_stems.json', 'utf8'));
  const seenFp = new Set(existing.map(fingerprint));
  const recentStems = [...existing];
  const rng = mulberry32(20261202);
  const slots = allocateSlots();
  const items = [];
  let skippedNearDup = 0;
  let skippedFail = 0;
  let n = 1;

  const builders = {
    standard: buildStandard,
    sata: buildSata,
    ordered: buildOrdered,
    bowtie: buildBowtie,
    trend: buildTrend,
  };

  let attempts = 0;
  const maxAttempts = TARGET * 80;
  /** Remaining slots per format — consume exactly to hit quotas when possible. */
  const formatRemaining = { ...FORMAT_QUOTAS };
  const catRemaining = { ...CATEGORY_QUOTAS };
  const formatKeys = Object.keys(FORMAT_QUOTAS);
  const catKeys = Object.keys(CATEGORY_QUOTAS);

  while (items.length < TARGET && attempts < maxAttempts) {
    attempts++;
    const availableFormats = formatKeys.filter((f) => formatRemaining[f] > 0);
    const availableCats = catKeys.filter((c) => catRemaining[c] > 0);
    if (!availableFormats.length || !availableCats.length) break;
    const format = pick(rng, availableFormats);
    const category = pick(rng, availableCats);
    const builder = builders[format];
    let q;
    try {
      q = builder(rng, category, n);
    } catch (e) {
      skippedFail++;
      continue;
    }
    const fp = fingerprint(q.stem + '|' + q.choices.join('|'));
    if (seenFp.has(fp)) {
      skippedNearDup++;
      continue;
    }
    // near-duplicate check against last 200 stems
    let tooClose = false;
    for (let i = recentStems.length - 1; i >= Math.max(0, recentStems.length - 200); i--) {
      if (jaccardTokens(q.stem, recentStems[i]) >= 0.86) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) {
      skippedNearDup++;
      continue;
    }
    seenFp.add(fp);
    recentStems.push(q.stem);
    items.push(q);
    formatRemaining[format]--;
    catRemaining[category]--;
    n++;
  }

  // Write batches of 500
  const outDir = path.join(ROOT, 'backend/prisma/data');
  fs.mkdirSync(outDir, { recursive: true });
  const mobileDir = path.join(ROOT, 'nclex-rn-prep/data/bank');
  fs.mkdirSync(mobileDir, { recursive: true });

  const batchFiles = [];
  for (let b = 0; b < Math.ceil(items.length / BATCH_SIZE); b++) {
    const slice = items.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
    const backendName = `youtube-ngn-batch-${b + 1}.json`;
    const mobileName = `youtube-ngn-batch-${b + 1}.json`;
    const backendPath = path.join(outDir, backendName);
    const mobilePath = path.join(mobileDir, mobileName);
    fs.writeFileSync(backendPath, JSON.stringify(slice, null, 0));
    const mobileSlice = slice.map((q) => ({
      ...q,
      system: mapSystemApi(q.system),
    }));
    fs.writeFileSync(mobilePath, JSON.stringify(mobileSlice, null, 0));
    batchFiles.push({ backendName, mobileName, count: slice.length, batch: b + 1 });
  }

  const formatCounts = {};
  const categoryCounts = {};
  for (const q of items) {
    formatCounts[q.format] = (formatCounts[q.format] || 0) + 1;
    categoryCounts[q.category] = (categoryCounts[q.category] || 0) + 1;
  }

  const meta = {
    generatedAt: new Date().toISOString(),
    total: items.length,
    target: TARGET,
    skippedNearDup,
    skippedFail,
    attempts,
    formatCounts,
    categoryCounts,
    batchFiles,
    sources: [
      'https://www.youtube.com/watch?v=OsQ3nqixomU (bow-tie strategy)',
      'https://www.youtube.com/watch?v=V_5xgAx-07Q (clinical judgment / trends)',
      'https://www.youtube.com/watch?v=uYgAbP_Ta0Q (NGN RN practice themes)',
      'https://www.youtube.com/watch?v=6nRYtCoFvgc (SATA practice themes)',
      'https://www.youtube.com/watch?v=Tz8iiFcK23s (bow-tie live review themes)',
      'https://www.youtube.com/watch?v=30GkjAvKxeQ (physiological adaptation themes)',
      'https://www.youtube.com/watch?v=kvYiYZNsoCw (mental health practice themes)',
      'https://www.youtube.com/watch?v=4BCHxfcAczo (health promotion / risk reduction themes)',
    ],
  };
  fs.writeFileSync(path.join(outDir, 'youtube-ngn-meta.json'), JSON.stringify(meta, null, 2));
  console.log(JSON.stringify(meta, null, 2));
}

main();

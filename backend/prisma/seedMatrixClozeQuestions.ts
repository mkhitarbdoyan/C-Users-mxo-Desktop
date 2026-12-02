import type { Difficulty, NursingSystem, QuestionFormat, TopicCategory } from '@prisma/client';

export type MatrixGrid = {
  rows: string[];
  columns: string[];
  /** Each pair is [rowIndex, columnIndex] that should be selected. */
  correctCells: [number, number][];
};

export type ClozeBlank = {
  options: string[];
  correctIndex: number;
};

export type ClozeData = {
  /** Sentence with {{0}}, {{1}}, … placeholders for blanks. */
  template: string;
  blanks: ClozeBlank[];
};

export type MatrixClozeSeedQuestion = {
  id: string;
  system: NursingSystem;
  category: TopicCategory;
  format: QuestionFormat;
  stem: string;
  choices: string[];
  correctIndex: number;
  correctIndexes: number[];
  matrixGrid?: MatrixGrid | null;
  clozeData?: ClozeData | null;
  rationale: string;
  difficulty: Difficulty;
};

/**
 * Original matrix + cloze NGN scaffolding items.
 * Not affiliated with NCSBN; for practice only.
 */
export const MATRIX_CLOZE_QUESTIONS: MatrixClozeSeedQuestion[] = [
  // ——— MATRIX (20) ———
  {
    id: 'q-matrix-01',
    system: 'med_surg',
    category: 'cardiac',
    format: 'matrix',
    stem: 'A client with acute decompensated heart failure has pink frothy sputum and SpO₂ 88%. For each nursing action, indicate whether it is Indicated or Not indicated.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Place the client in high Fowler position',
        'Encourage immediate ambulation in the hallway',
        'Apply oxygen per protocol and notify the provider',
        'Force oral fluids to thin secretions',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale:
      'Upright positioning and oxygen with escalation are indicated in pulmonary edema; ambulation and forcing fluids worsen overload/hypoxia.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-02',
    system: 'med_surg',
    category: 'respiratory',
    format: 'matrix',
    stem: 'A client develops sudden dyspnea and SpO₂ 86% after surgery. Match each finding/action row to the correct clinical judgment column.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Sudden dyspnea with falling SpO₂',
        'Encourage ambulation now to raise SpO₂',
        'Apply oxygen and escalate assessment',
        'Assume anxiety only without SpO₂ check',
      ],
      columns: ['Priority cue / action', 'Unsafe / delay'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Hypoxemia cues need oxygen and escalation; delaying for ambulation or assuming anxiety is unsafe.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-03',
    system: 'med_surg',
    category: 'neuro',
    format: 'matrix',
    stem: 'A client arrives with sudden aphasia and unilateral weakness 45 minutes after last known well. For each action, select Indicated or Not indicated.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Activate stroke protocol / note last known well',
        'Give oral water to calm the client',
        'Maintain NPO until swallow screen',
        'Delay neurologic checks until after lunch',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Stroke pathway and aspiration precautions are indicated; oral fluids and delayed checks are not.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-04',
    system: 'pharmacology',
    category: 'pharmacology',
    format: 'matrix',
    stem: 'A client on a heparin drip has a critical aPTT and oozing from IV sites. Classify each action.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Hold/stop per protocol and notify the provider',
        'Increase the heparin rate to “catch therapeutic range”',
        'Maintain cardiac/bleeding observation',
        'Encourage IM injections for pain',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Critical aPTT with bleeding needs hold/notify and monitoring—not dose escalation or IM injections.',
    difficulty: 'hard',
  },
  {
    id: 'q-matrix-05',
    system: 'maternity',
    category: 'maternity',
    format: 'matrix',
    stem: 'A laboring client on oxytocin develops recurrent late decelerations. For each action, select Indicated or Not indicated.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Reposition to left lateral',
        'Increase the oxytocin infusion rate',
        'Stop oxytocin per protocol and apply oxygen',
        'Ignore tracing until the next contraction pattern review tomorrow',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Intrauterine resuscitation steps are indicated; increasing oxytocin or delaying response is not.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-06',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'matrix',
    stem: 'A client states a suicide plan and has means. Classify each nursing action.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Ask directly about plan/means and initiate observation',
        'Leave the client alone to “think it over”',
        'Remove harmful means from the environment',
        'Promise secrecy about the plan to build trust',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Direct assessment, observation, and means restriction are indicated; isolation and secrecy promises are not.',
    difficulty: 'hard',
  },
  {
    id: 'q-matrix-07',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'matrix',
    stem: 'A client develops fever and chills 12 minutes into a blood transfusion. Match actions to Indicated / Not indicated.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Stop the transfusion and keep IV open with NS via new tubing',
        'Finish the remaining unit quickly',
        'Notify the provider and blood bank per protocol',
        'Discard all bags/tubing without labeling for return',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Stop, maintain access, notify, and preserve products for investigation—do not finish the unit.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-08',
    system: 'med_surg',
    category: 'endocrine',
    format: 'matrix',
    stem: 'A conscious client has glucose 44 mg/dL with diaphoresis. Classify each action.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Give ~15 g fast carbohydrate if safe to swallow',
        'Administer additional mealtime insulin now',
        'Recheck glucose in about 15 minutes',
        'Leave without recheck because symptoms “always pass”',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Treat hypoglycemia and recheck; giving more insulin or skipping recheck is contraindicated.',
    difficulty: 'easy',
  },
  {
    id: 'q-matrix-09',
    system: 'med_surg',
    category: 'renal',
    format: 'matrix',
    stem: 'A client with CKD has K+ 6.5 mEq/L and peaked T waves. For each action, select Indicated or Not indicated.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Notify urgently and maintain cardiac monitoring',
        'Offer a banana to “balance electrolytes”',
        'Prepare ordered potassium-lowering therapy',
        'Discontinue telemetry as “anxiety artifact”',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Hyperkalemia with ECG changes is an emergency—notify, monitor, treat; do not add potassium.',
    difficulty: 'hard',
  },
  {
    id: 'q-matrix-10',
    system: 'fundamentals',
    category: 'peds',
    format: 'matrix',
    stem: 'A toddler is drooling, tripoding, and in distress; epiglottitis is suspected. Classify actions.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Keep the child calm; do not agitate the airway',
        'Use a tongue blade to visualize the throat',
        'Notify the provider urgently / prepare airway support',
        'Force the child flat for a full oral exam',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Avoid airway instrumentation; escalate urgently while keeping the child calm.',
    difficulty: 'hard',
  },
  {
    id: 'q-matrix-11',
    system: 'med_surg',
    category: 'eye',
    format: 'matrix',
    stem: 'A client reports sudden curtain-like vision loss with flashes/floaters. Classify each action.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Treat as an ophthalmic emergency and notify urgently',
        'Schedule a routine eye exam in 3 months only',
        'Instruct to avoid rubbing/pressing the eye',
        'Apply a tight bilateral pressure patch without assessment',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Retinal detachment cues need urgent evaluation—not delayed routine scheduling.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-12',
    system: 'fundamentals',
    category: 'ethics',
    format: 'matrix',
    stem: 'A capable adult refuses a recommended blood transfusion. For each response, select Appropriate or Not appropriate.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Respect the refusal, notify the provider, and document',
        'Override the refusal because the family insists',
        'Ensure the client understands risks/benefits with clarification',
        'Hide the refusal from the medical record',
      ],
      columns: ['Appropriate', 'Not appropriate'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Informed refusal by a capable adult must be respected and documented—not overridden or hidden.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-13',
    system: 'med_surg',
    category: 'cardiac',
    format: 'matrix',
    stem: 'After cardiac catheterization, the access-site limb is cool and pulseless. Classify actions.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Report limb ischemia to the provider immediately',
        'Encourage the client to walk to restore circulation',
        'Keep the limb immobilized per protocol while escalating',
        'Apply a heating pad tightly over the puncture site',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Acute limb ischemia after cath is an emergency—notify and protect the limb; do not ambulate or heat aggressively.',
    difficulty: 'hard',
  },
  {
    id: 'q-matrix-14',
    system: 'pharmacology',
    category: 'pharmacology',
    format: 'matrix',
    stem: 'A client on PCA morphine has RR 8 and pinpoint pupils. Classify each action.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Support airway and stop/hold opioid per protocol',
        'Prepare naloxone if ordered/available per protocol',
        'Encourage deep sedation to “rest through it”',
        'Leave to finish charting before reassessment',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 0],
        [2, 1],
        [3, 1],
      ],
    },
    rationale: 'Opioid-induced respiratory depression needs airway support and reversal readiness—not more sedation or delay.',
    difficulty: 'hard',
  },
  {
    id: 'q-matrix-15',
    system: 'maternity',
    category: 'maternity',
    format: 'matrix',
    stem: 'A postpartum client saturates a pad in 10 minutes and feels lightheaded. Classify actions.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Perform fundal massage and call for help',
        'Delay assessment to finish shift report first',
        'Assess lochia and vital signs while mobilizing help',
        'Encourage ambulation to the bathroom alone now',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'PPH needs immediate fundal massage, assessment, and help—not delay or unsupervised ambulation.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-16',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'matrix',
    stem: 'A client in acute mania has not slept for 36 hours and is intrusive. Classify interventions.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Reduce stimuli and offer structured brief interactions',
        'Force attendance at a loud group party',
        'Offer high-calorie finger foods/fluids as appropriate',
        'Argue at length to “correct” grandiose beliefs',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Low-stimulus structure and nutrition support help; stimulating groups and arguing worsen mania.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-17',
    system: 'med_surg',
    category: 'respiratory',
    format: 'matrix',
    stem: 'A client with COPD exacerbation uses accessory muscles and has SpO₂ 88% on baseline O₂. Classify actions.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Upright/tripod positioning and reassess work of breathing',
        'Give ordered bronchodilators',
        'Lay the client flat to “rest the lungs”',
        'Leave hypoxic to complete unrelated teaching first',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 0],
        [2, 1],
        [3, 1],
      ],
    },
    rationale: 'Positioning and bronchodilators are indicated; flat positioning and delay are not.',
    difficulty: 'medium',
  },
  {
    id: 'q-matrix-18',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'matrix',
    stem: 'A client is on contact precautions for C. difficile. Classify each practice.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Gown and gloves for room entry as required',
        'Use alcohol rub alone after stool care (skip soap/water when indicated)',
        'Dedicate equipment or clean per policy',
        'Share the bedside commode with the roommate freely',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Contact precautions and soap/water when indicated matter for C. diff; shared commodes and alcohol-only are wrong.',
    difficulty: 'easy',
  },
  {
    id: 'q-matrix-19',
    system: 'med_surg',
    category: 'endocrine',
    format: 'matrix',
    stem: 'A client with DKA has glucose 480 mg/dL, Kussmaul respirations, and fruity breath. Classify actions.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Initiate ordered IV fluids/insulin protocol',
        'Give subcutaneous sliding-scale only and discharge',
        'Monitor electrolytes and mentation',
        'Restrict all monitoring to daily weights alone',
      ],
      columns: ['Indicated', 'Not indicated'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'DKA needs protocol fluids/insulin and close monitoring—not outpatient sliding-scale alone.',
    difficulty: 'hard',
  },
  {
    id: 'q-matrix-20',
    system: 'fundamentals',
    category: 'ethics',
    format: 'matrix',
    stem: 'Staff discuss identifiable client details loudly in a public breakroom. Classify responses.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    matrixGrid: {
      rows: [
        'Redirect the conversation and report per policy',
        'Join to build unit camaraderie',
        'Remind peers of HIPAA/privacy obligations',
        'Post a “de-identified enough” summary on social media',
      ],
      columns: ['Appropriate', 'Not appropriate'],
      correctCells: [
        [0, 0],
        [1, 1],
        [2, 0],
        [3, 1],
      ],
    },
    rationale: 'Privacy breaches need interruption and reporting—not participation or social posting.',
    difficulty: 'easy',
  },

  // ——— CLOZE (20) ———
  {
    id: 'q-cloze-01',
    system: 'med_surg',
    category: 'cardiac',
    format: 'cloze',
    stem: 'Complete the sentence for priority pulmonary edema care.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'For acute pulmonary edema, the nurse should first place the client in {{0}} and apply {{1}} while notifying the provider.',
      blanks: [
        {
          options: ['supine position', 'high Fowler position', 'Trendelenburg position'],
          correctIndex: 1,
        },
        {
          options: ['oxygen per protocol', 'a high-sodium snack', 'sequential ambulation orders'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Upright positioning and oxygen are first-line supportive actions in ADHF/pulmonary edema.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-02',
    system: 'med_surg',
    category: 'respiratory',
    format: 'cloze',
    stem: 'Complete the sentence for suspected PE deterioration.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'With sudden dyspnea and SpO₂ 86%, the priority is to {{0}} and {{1}} rather than encourage ambulation.',
      blanks: [
        {
          options: ['apply oxygen to target', 'start hallway walking', 'remove all monitoring'],
          correctIndex: 0,
        },
        {
          options: ['escalate assessment/notify', 'defer VS until tomorrow', 'force oral fluids'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Hypoxemia requires oxygen and escalation—not ambulation or deferred assessment.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-03',
    system: 'med_surg',
    category: 'neuro',
    format: 'cloze',
    stem: 'Complete the sentence for acute stroke precautions.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'After sudden aphasia and unilateral weakness, keep the client {{0}} until swallow evaluation and activate {{1}}.',
      blanks: [
        {
          options: ['NPO', 'on a full liquid tray', 'drinking thin water freely'],
          correctIndex: 0,
        },
        {
          options: ['the stroke protocol', 'routine dental cleaning', 'unsupervised hallway ambulation'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Aspiration risk and time-sensitive stroke pathways drive NPO and protocol activation.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-04',
    system: 'pharmacology',
    category: 'pharmacology',
    format: 'cloze',
    stem: 'Complete the sentence for digoxin toxicity response.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'With anorexia, visual halos, and apical HR 52 on digoxin, the nurse should {{0}} and {{1}}.',
      blanks: [
        {
          options: ['withhold the dose', 'give an extra dose', 'crush and double the tablet'],
          correctIndex: 0,
        },
        {
          options: ['notify the provider', 'document only at discharge', 'start vigorous exercise'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Toxicity cues + bradycardia → hold digoxin and notify.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-05',
    system: 'maternity',
    category: 'maternity',
    format: 'cloze',
    stem: 'Complete the sentence for late decelerations.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'With recurrent late decelerations on oxytocin, the nurse should {{0}} and {{1}}.',
      blanks: [
        {
          options: ['stop oxytocin per protocol', 'increase oxytocin', 'ignore the tracing'],
          correctIndex: 0,
        },
        {
          options: ['reposition laterally and apply oxygen', 'keep the client fully supine', 'discourage provider notification'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Intrauterine resuscitation: stop oxytocin (if ordered), lateral position, oxygen, notify.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-06',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'cloze',
    stem: 'Complete the sentence for suicide risk response.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'When a client reports a suicide plan with means, the nurse must {{0}} and {{1}}.',
      blanks: [
        {
          options: ['initiate observation precautions', 'leave the client alone', 'promise total secrecy'],
          correctIndex: 0,
        },
        {
          options: ['remove access to means', 'provide unrestricted pass immediately', 'argue that feelings are invalid'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Safety first: observation and means restriction.',
    difficulty: 'hard',
  },
  {
    id: 'q-cloze-07',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'cloze',
    stem: 'Complete the sentence for transfusion reaction.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'If fever and chills begin during transfusion, {{0}} and keep the vein open with {{1}}.',
      blanks: [
        {
          options: ['stop the transfusion', 'speed the infusion', 'add another unit'],
          correctIndex: 0,
        },
        {
          options: ['normal saline via new tubing', 'the same blood tubing only', 'D5W through the blood set'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Stop product, maintain NS access with new tubing, notify.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-08',
    system: 'med_surg',
    category: 'endocrine',
    format: 'cloze',
    stem: 'Complete the sentence for conscious hypoglycemia.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'For glucose 44 mg/dL in a conscious client who can swallow, give {{0}} and recheck in about {{1}}.',
      blanks: [
        {
          options: ['~15 g fast carbohydrate', 'extra mealtime insulin', 'a high-fat meal only'],
          correctIndex: 0,
        },
        {
          options: ['15 minutes', '12 hours', '3 days'],
          correctIndex: 0,
        },
      ],
    },
    rationale: '15-15 rule for conscious hypoglycemia.',
    difficulty: 'easy',
  },
  {
    id: 'q-cloze-09',
    system: 'med_surg',
    category: 'renal',
    format: 'cloze',
    stem: 'Complete the sentence for AV fistula protection.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'On the fistula arm, the nurse should {{0}} and routinely assess for {{1}}.',
      blanks: [
        {
          options: ['avoid BP cuffs and venipuncture', 'prefer BP cuffs only there', 'start IVs without assessment'],
          correctIndex: 0,
        },
        {
          options: ['thrill/bruit', 'shoe size changes', 'favorite TV channel'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Protect the access arm; monitor thrill/bruit.',
    difficulty: 'easy',
  },
  {
    id: 'q-cloze-10',
    system: 'fundamentals',
    category: 'peds',
    format: 'cloze',
    stem: 'Complete the sentence for suspected pediatric epiglottitis.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'If epiglottitis is suspected, {{0}} and {{1}}.',
      blanks: [
        {
          options: ['avoid tongue-blade inspection', 'force a throat culture now', 'lay the child flat for exam'],
          correctIndex: 0,
        },
        {
          options: ['keep the child calm and notify urgently', 'send the child to play unsupervised', 'give aspirin for viral fever routinely'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Do not agitate the airway; escalate urgently.',
    difficulty: 'hard',
  },
  {
    id: 'q-cloze-11',
    system: 'med_surg',
    category: 'eye',
    format: 'cloze',
    stem: 'Complete the sentence for chemical eye splash.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'After an alkali splash to the eye, begin {{0}} immediately and {{1}}.',
      blanks: [
        {
          options: ['copious saline irrigation', 'bilateral tight patching first', 'delay until photography'],
          correctIndex: 0,
        },
        {
          options: ['seek urgent ophthalmic evaluation', 'share leftover eye drops with family', 'rub the cornea vigorously'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Irrigate first; urgent specialty care follows.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-12',
    system: 'fundamentals',
    category: 'ethics',
    format: 'cloze',
    stem: 'Complete the sentence for LEP consent.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'For surgical consent with a Spanish-speaking client, use a {{0}} and avoid relying on {{1}}.',
      blanks: [
        {
          options: ['qualified medical interpreter', 'random visitor in the lobby', 'machine translation alone without confirmation'],
          correctIndex: 0,
        },
        {
          options: ['a minor child as interpreter', 'teach-back when appropriate', 'written materials in the client’s language when available'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Qualified interpreters protect informed consent; minors should not interpret.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-13',
    system: 'med_surg',
    category: 'cardiac',
    format: 'cloze',
    stem: 'Complete the sentence for STEMI priorities.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'With crushing chest pain and diaphoresis, obtain a {{0}} promptly and maintain {{1}}.',
      blanks: [
        {
          options: ['12-lead ECG', 'cafeteria meal tray', 'routine audiology consult'],
          correctIndex: 0,
        },
        {
          options: ['continuous cardiac monitoring', 'unsupervised gym exercise', 'complete NPO for 3 days without orders'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'ECG and monitoring are immediate ACS priorities.',
    difficulty: 'easy',
  },
  {
    id: 'q-cloze-14',
    system: 'pharmacology',
    category: 'pharmacology',
    format: 'cloze',
    stem: 'Complete the sentence for vancomycin infusion reaction.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'If flushing and itching occur mid-vancomycin infusion, {{0}} and follow {{1}}.',
      blanks: [
        {
          options: ['slow/stop per protocol', 'bolus the remaining dose', 'ignore symptoms'],
          correctIndex: 0,
        },
        {
          options: ['the reaction protocol and notify', 'a plan to double future doses', 'immediate-only documentation next week'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Red-man–type reactions need rate adjustment/stop per protocol and notification.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-15',
    system: 'maternity',
    category: 'maternity',
    format: 'cloze',
    stem: 'Complete the sentence for magnesium toxicity.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'Absent DTRs on magnesium sulfate suggest toxicity; the nurse should {{0}} and support {{1}}.',
      blanks: [
        {
          options: ['hold magnesium per protocol and notify', 'increase the magnesium rate', 'give an extra bolus without orders'],
          correctIndex: 0,
        },
        {
          options: ['airway/ventilation as needed', 'unrestricted ambulation alone', 'high-dose opioids for sleep'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Hold Mg, notify, prepare calcium gluconate per protocol, protect airway.',
    difficulty: 'hard',
  },
  {
    id: 'q-cloze-16',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'cloze',
    stem: 'Complete the sentence for panic attack support.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'During a panic attack with hyperventilation, use {{0}} and avoid {{1}}.',
      blanks: [
        {
          options: ['short, calm coaching for paced breathing', 'lengthy debates about irrationality', 'forced large-group confrontation'],
          correctIndex: 0,
        },
        {
          options: ['leaving the client alone in distress', 'staying present', 'simple grounding cues'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Brief supportive presence and breathing coaching help; isolation worsens panic.',
    difficulty: 'easy',
  },
  {
    id: 'q-cloze-17',
    system: 'med_surg',
    category: 'neuro',
    format: 'cloze',
    stem: 'Complete the sentence for rising ICP positioning.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'For rising ICP risk, keep the head {{0}} and avoid {{1}}.',
      blanks: [
        {
          options: ['midline with HOB about 30°', 'sharply flexed with chin on chest', 'hanging dependent off the bed'],
          correctIndex: 0,
        },
        {
          options: ['clustering stimulating care without pauses', 'quiet environment', 'monitoring pupils/LOC'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Neutral head, modest HOB elevation; reduce noxious stimulation clustering.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-18',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'cloze',
    stem: 'Complete the sentence for fall prevention.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'For a high fall-risk client, keep the {{0}} within reach and {{1}}.',
      blanks: [
        {
          options: ['call light', 'unlocked bed exit alarm disabled', 'cluttered pathway'],
          correctIndex: 0,
        },
        {
          options: ['clear pathways of obstacles', 'raise all four side rails for convenience alone', 'remove non-skid footwear'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Call light access and clear paths reduce falls; restraint-like rail use is not a convenience default.',
    difficulty: 'easy',
  },
  {
    id: 'q-cloze-19',
    system: 'med_surg',
    category: 'renal',
    format: 'cloze',
    stem: 'Complete the sentence for PD peritonitis cues.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'Cloudy PD effluent with abdominal pain should be {{0}} and the nurse should {{1}}.',
      blanks: [
        {
          options: ['treated as a possible infection cue', 'ignored as normal dialysate', 'encouraged without reporting'],
          correctIndex: 0,
        },
        {
          options: ['notify the provider promptly', 'increase dwell without assessment', 'share effluent bags between clients'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Cloudy effluent + pain → report possible peritonitis.',
    difficulty: 'medium',
  },
  {
    id: 'q-cloze-20',
    system: 'fundamentals',
    category: 'peds',
    format: 'cloze',
    stem: 'Complete the sentence for safe sleep teaching.',
    choices: [],
    correctIndex: 0,
    correctIndexes: [],
    clozeData: {
      template:
        'Teach caregivers to place infants {{0}} for sleep and avoid {{1}}.',
      blanks: [
        {
          options: ['on the back on a firm surface', 'prone with loose blankets', 'on soft pillows in side-lying'],
          correctIndex: 0,
        },
        {
          options: ['soft bedding and overheating risks', 'a bare crib mattress', 'room-sharing without bed-sharing when recommended'],
          correctIndex: 0,
        },
      ],
    },
    rationale: 'Back-to-sleep on a firm surface; avoid soft bedding hazards.',
    difficulty: 'easy',
  },
];

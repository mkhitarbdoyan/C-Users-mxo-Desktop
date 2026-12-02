import type { Difficulty, NursingSystem, QuestionFormat, TopicCategory } from '@prisma/client';

/**
 * Original NCLEX-style practice items inspired by themes commonly taught in
 * public YouTube NCLEX reviews (psych safety, health promotion levels,
 * management of care / ISBARR, NGN bow-tie & trend reasoning, physiological
 * adaptation priorities). Not copied from any video or commercial Q-bank.
 * Not affiliated with NCSBN.
 */
export type YoutubeInspiredSeedQuestion = {
  id: string;
  system: NursingSystem;
  category: TopicCategory;
  format: QuestionFormat;
  stem: string;
  choices: string[];
  correctIndex: number;
  correctIndexes: number[];
  rationale: string;
  difficulty: Difficulty;
};

export const YOUTUBE_INSPIRED_QUESTIONS: YoutubeInspiredSeedQuestion[] = [
  // —— Psychosocial integrity ——
  {
    id: 'q-yt-psy-01',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'standard',
    stem: 'A 34-year-old client admitted for acute mania has not slept in 40 hours, paces the unit, interrupts peers, and refuses medication, saying staff are “trying to control” them. Which intervention is the priority now?',
    choices: [
      'Encourage attendance at a large community meeting for socialization',
      'Provide a calm, low-stimulus environment and brief structured one-to-one contact',
      'Confront the client about poor insight and long-term medication nonadherence',
      'Allow unrestricted day-room activity without limits to “burn off energy”',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'In acute mania, reduce stimulation and use short, structured contact to support safety and rest. Groups and confrontation escalate agitation; unlimited activity increases exhaustion and risk.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-psy-02',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'standard',
    stem: 'A client with panic disorder is hyperventilating, trembling, and saying “My heart is going to stop,” and cannot follow long instructions. What should the nurse do first?',
    choices: [
      'Give a detailed handout on cognitive-behavioral therapy techniques',
      'Guide slow breathing with short, simple phrases and stay present',
      'Explore childhood trauma while the attack is peaking',
      'Select a benzodiazepine from floor stock without an order',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'During panic, use brief directions and paced breathing to reduce physiologic arousal. Teaching and deep psych exploration wait until the client can process; RNs give meds only with valid orders.',
    difficulty: 'easy',
  },
  {
    id: 'q-yt-psy-03',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'sata',
    stem: 'A client with major depression states, “Everyone would be better off without me,” and has a vague plan. Which nursing actions are appropriate? Select all that apply.',
    choices: [
      'Ask directly about suicidal thoughts, plan, intent, and means',
      'Implement continuous observation per protocol until risk is clarified',
      'Remove potentially harmful objects from the environment',
      'Reassure the client that “things always get better overnight” and leave them alone',
      'Collaborate on a safety plan and notify the provider',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 2, 4],
    rationale:
      'Suicidal statements require direct assessment, protective observation, means restriction, provider notification, and a safety plan. False reassurance and leaving the client alone are unsafe.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-psy-04',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'ordered',
    stem: 'A client becomes increasingly agitated on a mental health unit and begins threatening peers. Place the nurse’s actions in the correct priority order.',
    choices: [
      'Attempt verbal de-escalation with a calm, clear limit',
      'Ensure staff assistance and a safe distance from potential weapons/objects',
      'Move other clients away and call for help per protocol',
      'Document the episode and complete required incident reporting after safety is restored',
    ],
    correctIndex: 1,
    correctIndexes: [1, 2, 0, 3],
    rationale:
      'Protect the environment and summon help, then attempt de-escalation if safe; documentation follows once people are protected.',
    difficulty: 'hard',
  },

  // —— Health promotion ——
  {
    id: 'q-yt-hp-01',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'standard',
    stem: 'A healthy college student feels overwhelmed by finals but has no history of depression. Which suggestion is primary prevention for mental health?',
    choices: [
      'Refer immediately to psychiatry for antidepressant therapy',
      'Administer a depression screening questionnaire today',
      'Teach stress-management skills such as paced breathing and time blocking',
      'Recommend withdrawing from all courses for the semester',
    ],
    correctIndex: 2,
    correctIndexes: [2],
    rationale:
      'Primary prevention stops problems before they start (skills teaching). Screening is secondary; medication referral assumes disease; blanket withdrawal is not first-line health promotion.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-hp-02',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'standard',
    stem: 'A 52-year-old client asks about cancer screening. Which statement shows correct understanding of health maintenance?',
    choices: [
      '“I will discuss colon cancer screening options with my provider at this age.”',
      '“Screening is only needed if I already have symptoms.”',
      '“Once I have one normal test, I never need another.”',
      '“Health promotion visits are only for childhood vaccines.”',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale:
      'Age-appropriate screening discussions (e.g., colorectal) are core health maintenance; waiting for symptoms misses prevention goals.',
    difficulty: 'easy',
  },
  {
    id: 'q-yt-hp-03',
    system: 'maternity',
    category: 'maternity',
    format: 'sata',
    stem: 'The nurse teaches a pregnant client at 28 weeks about health promotion. Which instructions are appropriate? Select all that apply.',
    choices: [
      'Report decreased fetal movement promptly',
      'Avoid alcohol and recreational drugs',
      'Start isotretinoin for acne without telling the obstetric provider',
      'Keep prenatal appointments and take prescribed prenatal vitamins',
      'Lie flat on the back for long periods after 20 weeks to improve circulation',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 3],
    rationale:
      'Kick counts/reporting, substance avoidance, and prenatal care/vitamins support maternal-fetal health. Isotretinoin is teratogenic; prolonged supine positioning can reduce venous return.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-hp-04',
    system: 'fundamentals',
    category: 'peds',
    format: 'standard',
    stem: 'Parents of a 2-month-old ask which action best promotes infant safety at home. Which response is best?',
    choices: [
      'Place the infant prone with loose blankets for deeper sleep',
      'Use a rear-facing car seat correctly installed for every ride',
      'Prop the bottle so the infant can feed alone in the crib',
      'Heat formula in the microwave until steaming hot',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Correct rear-facing car seats prevent crash injury. Prone/loose bedding raise SIDS risk; propped bottles and microwaved formula are unsafe.',
    difficulty: 'easy',
  },

  // —— Safe & effective care environment ——
  {
    id: 'q-yt-sec-01',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'ordered',
    stem: 'A home health nurse must call the provider using ISBARR about a new wound change. Place the communication steps in order.',
    choices: [
      'Introduce self, role, and that the call is from the client’s home',
      'State the situation: client identity and new wound drainage concern',
      'Give background: recent surgery date and relevant allergies',
      'Share assessment findings and the concern for infection',
      'Make a clear request (e.g., same-day evaluation / wound culture) and read back new orders',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 2, 3, 4],
    rationale:
      'ISBARR flows introduction → situation → background → assessment → request/read-back so critical details are not missed.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-sec-02',
    system: 'fundamentals',
    category: 'ethics',
    format: 'standard',
    stem: 'Which task is appropriate to delegate to a trained assistive personnel for a stable medical-surgical client?',
    choices: [
      'Teaching the client how to inject insulin for the first time',
      'Obtaining a routine morning blood pressure and reporting abnormal values',
      'Assessing whether crackles indicate pulmonary edema',
      'Titrating IV nitroglycerin based on chest pain',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'AP may collect routine vital signs and report findings. Teaching, clinical assessment, and IV titration remain RN responsibilities.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-sec-03',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'sata',
    stem: 'Which actions help prevent falls for an older adult on a medical unit? Select all that apply.',
    choices: [
      'Keep the call light within reach and respond promptly',
      'Ensure non-skid footwear when ambulating',
      'Leave all four side rails up at all times as a convenience',
      'Clear pathways of clutter and wipe spills immediately',
      'Place frequently used items within easy reach',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 3, 4],
    rationale:
      'Access, footwear, clear paths, and reachable items reduce falls. Four side rails can be a restraint and may increase climb-over injury risk.',
    difficulty: 'easy',
  },
  {
    id: 'q-yt-sec-04',
    system: 'fundamentals',
    category: 'fundamentals',
    format: 'standard',
    stem: 'Before hanging a unit of packed RBCs, which nursing action is essential?',
    choices: [
      'Warm the blood in a microwave to body temperature',
      'Verify client identity and blood product compatibility with a second qualified nurse per policy',
      'Add the blood to an existing dextrose infusion to “save a line”',
      'Skip baseline vital signs if the client “feels fine”',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Two-nurse verification of identity/compatibility and baseline VS are required. Never microwave blood or co-infuse with incompatible solutions.',
    difficulty: 'medium',
  },

  // —— Physiological integrity ——
  {
    id: 'q-yt-phys-01',
    system: 'med_surg',
    category: 'respiratory',
    format: 'standard',
    stem: 'A client with tense ascites from cirrhosis has dyspnea, SpO₂ 90% on room air, HR 108, and BP 92/58. Which action should the nurse take first?',
    choices: [
      'Elevate the head of the bed / place in high Fowler position',
      'Apply tight lower-extremity compression stockings immediately',
      'Measure abdominal girth once and leave the client flat',
      'Encourage ambulation in the hallway to reduce fluid',
    ],
    correctIndex: 0,
    correctIndexes: [0],
    rationale:
      'Upright positioning improves diaphragmatic excursion when ascites impairs breathing. Stockings/flat positioning and ambulation do not fix acute dyspnea/hypoxia first.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-phys-02',
    system: 'med_surg',
    category: 'respiratory',
    format: 'standard',
    stem: 'Six hours after hip arthroplasty, a client develops sudden pleuritic pain, SpO₂ 86% on 2 L NC, HR 124, and BP 88/54. What is the priority nursing action?',
    choices: [
      'Encourage incentive spirometry and leave to chart',
      'Increase oxygen per protocol, stay with the client, and prepare to notify the provider/rapid response',
      'Dangle the client at the bedside to “open the lungs”',
      'Apply a heating pad to the operative hip and reassess in an hour',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Post-op sudden hypoxia with chest pain suggests PE — support oxygenation, do not leave the client, and escalate care immediately.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-phys-03',
    system: 'med_surg',
    category: 'renal',
    format: 'standard',
    stem: 'A client with CKD has potassium trending 5.1 → 5.6 → 6.2 mEq/L over three days and new peaked T waves. Which action is priority?',
    choices: [
      'Encourage a banana smoothie for “natural electrolytes”',
      'Notify the provider promptly and continue cardiac monitoring while preparing ordered treatments',
      'Document and recheck potassium next week',
      'Stop all cardiac monitoring to reduce anxiety',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Rising K+ with ECG changes is an emergency. Notify, monitor, and prepare potassium-lowering therapy/dialysis as ordered—not potassium-rich foods or delayed follow-up.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-phys-04',
    system: 'pharmacology',
    category: 'pharmacology',
    format: 'sata',
    stem: 'Which teaching points are correct for a client newly prescribed enoxaparin after orthopedic surgery? Select all that apply.',
    choices: [
      'Inject into the abdomen subcutaneously; do not rub the site afterward',
      'Report unusual bleeding, dark stools, or severe headache',
      'Stop the injections the day swelling feels better, even if the prescription continues',
      'Use a soft toothbrush and electric razor while on therapy',
      'Take an extra dose if one injection was missed earlier in the morning',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 3],
    rationale:
      'SQ abdominal technique without rubbing, bleeding precautions, and soft/electric grooming reduce harm. Do not self-stop early or double-dose without guidance.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-phys-05',
    system: 'med_surg',
    category: 'endocrine',
    format: 'ordered',
    stem: 'A conscious client with diabetes has glucose 48 mg/dL, diaphoresis, and shakiness. Place the nursing actions in order.',
    choices: [
      'Confirm symptoms and obtain a fingerstick glucose if not already done',
      'Give about 15 g of fast-acting carbohydrate',
      'Recheck glucose in about 15 minutes and retreat per protocol if still low',
      'Once stable, give a snack with complex carbohydrate/protein if the next meal is delayed',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 2, 3],
    rationale:
      'Rule of 15: confirm, treat with fast carbs, recheck, then sustain with food—glucagon is for severe altered consciousness.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-phys-06',
    system: 'med_surg',
    category: 'fundamentals',
    format: 'sata',
    stem: 'A client in a long-leg cast reports increasing pain. Which findings suggest compartment syndrome needing immediate notification? Select all that apply.',
    choices: [
      'Pain out of proportion, worse with passive stretch',
      'New paresthesias in the toes',
      'Warm toes with strong pulses and capillary refill of 2 seconds only, without other changes',
      'Pallor and weakening distal pulses',
      'Cast feels tighter and the foot is cooler than the other',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 3, 4],
    rationale:
      'Pain, paresthesia, pallor/pulselessness, coolness, and tightness are red flags. Isolated normal perfusion without other signs is not compartment syndrome.',
    difficulty: 'hard',
  },

  // —— Trend (NGN-style) ——
  {
    id: 'q-yt-trend-01',
    system: 'med_surg',
    category: 'respiratory',
    format: 'trend',
    stem: 'A client with pneumonia has these vitals:\n08:00 — HR 98, RR 20, SpO₂ 95%, BP 138/82\n09:00 — HR 110, RR 24, SpO₂ 92%, BP 134/80\n10:00 — HR 124, RR 28, SpO₂ 88%, BP 130/78\nWhich nursing action is the highest priority?',
    choices: [
      'Encourage oral fluids and continue routine hourly rounding only',
      'Apply/ escalate oxygen per protocol and notify the provider of the worsening trend',
      'Hold all antibiotics until a repeat chest x-ray is done tomorrow',
      'Ambulate the client in the hall to improve saturation',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Rising HR/RR with falling SpO₂ shows progressive hypoxia — oxygenate and escalate; delayed imaging or ambulation worsens risk.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-trend-02',
    system: 'med_surg',
    category: 'cardiac',
    format: 'trend',
    stem: 'A client with heart failure has morning weights:\nDay 1 — 78.0 kg\nDay 2 — 78.6 kg\nDay 3 — 79.5 kg\nThe client reports new orthopnea. What should the nurse do?',
    choices: [
      'Document as expected diuretic effect and take no action',
      'Assess for fluid overload (lungs, edema, SpO₂) and notify the provider of the weight gain trend',
      'Encourage high-sodium snacks to stimulate thirst',
      'Stop daily weights to avoid alarming the client',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Gain of >2 kg in ~48 hours plus orthopnea suggests fluid retention needing assessment and provider notification.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-trend-03',
    system: 'med_surg',
    category: 'endocrine',
    format: 'trend',
    stem: 'Fasting glucose values for a client with type 2 diabetes:\nDay 1 — 210 mg/dL\nDay 2 — 245 mg/dL\nDay 3 — 280 mg/dL\nWhich action is most appropriate?',
    choices: [
      'Ignore the trend if the client has no ketones today',
      'Administer insulin per ordered parameters and report the upward trend to the provider',
      'Replace all insulin with herbal supplements',
      'Wait one more week before any intervention',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Progressive hyperglycemia needs ordered insulin coverage and provider communication to prevent acute crises.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-trend-04',
    system: 'med_surg',
    category: 'fundamentals',
    format: 'trend',
    stem: 'Postoperative temperatures:\n08:00 — 37.4°C\n12:00 — 38.3°C\n16:00 — 39.0°C\nWhich intervention is the priority?',
    choices: [
      'Assume “atelectasis fever” and avoid assessment',
      'Assess the wound/IV sites and notify the provider of the rising fever trend',
      'Bundle the client in extra blankets and postpone vital signs',
      'Discharge home because fever means healing',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Escalating fever needs infection workup cues and provider notification—not dismissal or delayed monitoring.',
    difficulty: 'medium',
  },

  // —— Bow-tie (NGN-style; labeled choice pools) ——
  {
    id: 'q-yt-bow-01',
    system: 'med_surg',
    category: 'respiratory',
    format: 'bowtie',
    stem: 'A 67-year-old post-op client has sudden dyspnea, SpO₂ 89% on room air, HR 118, BP 96/58, and anxiety with chest tightness. Complete the bow-tie: choose 1 condition, 2 actions, and 2 parameters to monitor.',
    choices: [
      '[Condition] Acute pulmonary embolism',
      '[Condition] Seasonal allergic rhinitis',
      '[Condition] Simple muscle strain',
      '[Action] Apply supplemental oxygen and support airway/breathing',
      '[Action] Prepare for urgent diagnostic evaluation per protocol (e.g., CT pulmonary angiogram) and notify provider',
      '[Action] Encourage independent hallway ambulation now',
      '[Action] Apply a warm compress to the chest wall only',
      '[Monitor] Oxygen saturation trend',
      '[Monitor] Respiratory rate and work of breathing',
      '[Monitor] Appetite percentage at breakfast',
      '[Monitor] Skin turgor alone',
    ],
    correctIndex: 0,
    correctIndexes: [0, 3, 4, 7, 8],
    rationale:
      'Sudden hypoxia + tachycardia + chest tightness postop points to PE. Prioritize oxygen, escalate/diagnostics, and monitor SpO₂ and breathing effort—not ambulation or unrelated comfort measures.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-bow-02',
    system: 'med_surg',
    category: 'cardiac',
    format: 'bowtie',
    stem: 'A client with known HF reports sudden severe dyspnea, pink frothy sputum, SpO₂ 85%, and crackles throughout. Complete the bow-tie: 1 condition, 2 actions, 2 monitors.',
    choices: [
      '[Condition] Acute pulmonary edema / left-sided failure exacerbation',
      '[Condition] Uncomplicated constipation',
      '[Condition] Mild seasonal allergies',
      '[Action] Place upright and apply oxygen per protocol',
      '[Action] Notify provider / rapid response and prepare ordered diuretic/vasodilator therapy',
      '[Action] Force oral fluids to “thin secretions”',
      '[Action] Lay the client flat to rest',
      '[Monitor] SpO₂ and respiratory effort',
      '[Monitor] Blood pressure and mental status',
      '[Monitor] Stool frequency only',
      '[Monitor] Hair growth',
    ],
    correctIndex: 0,
    correctIndexes: [0, 3, 4, 7, 8],
    rationale:
      'Frothy sputum + diffuse crackles + hypoxia = pulmonary edema. Upright + O₂, escalate care, monitor oxygenation and perfusion—not flattening or forcing fluids.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-bow-03',
    system: 'med_surg',
    category: 'endocrine',
    format: 'bowtie',
    stem: 'A client with type 1 diabetes is found drowsy with glucose 42 mg/dL and diaphoresis. Complete the bow-tie: 1 condition, 2 actions, 2 monitors.',
    choices: [
      '[Condition] Severe hypoglycemia',
      '[Condition] Hyperosmolar hyperglycemia without symptoms',
      '[Condition] Allergic rhinitis',
      '[Action] Treat per protocol (fast carbs if able to swallow safely, or glucagon/IV dextrose if not)',
      '[Action] Recheck glucose after treatment and stay with the client',
      '[Action] Give additional NPH insulin immediately',
      '[Action] Leave the client alone to sleep it off',
      '[Monitor] Level of consciousness',
      '[Monitor] Repeat capillary glucose',
      '[Monitor] Hearing acuity',
      '[Monitor] Hair texture',
    ],
    correctIndex: 0,
    correctIndexes: [0, 3, 4, 7, 8],
    rationale:
      'Symptomatic low glucose is hypoglycemia—treat appropriately, reassess glucose/LOC, never give more insulin or leave the client unattended.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-bow-04',
    system: 'psychiatric',
    category: 'psychiatric',
    format: 'bowtie',
    stem: 'A client on an inpatient unit states a plan to overdose tonight and has hidden pills. Complete the bow-tie: 1 condition, 2 actions, 2 monitors.',
    choices: [
      '[Condition] Acute suicide risk with plan and means',
      '[Condition] Stable resolved grief with no safety concerns',
      '[Condition] Mild caffeine sensitivity',
      '[Action] Initiate continuous observation / suicide precautions per protocol',
      '[Action] Remove means and notify the provider/team immediately',
      '[Action] Leave the client private for “reflection time” unsupervised',
      '[Action] Argue that suicide is selfish',
      '[Monitor] Ongoing statements of intent and mood/behavior changes',
      '[Monitor] Adherence to precautions and environmental safety checks',
      '[Monitor] Preferred cafeteria dessert',
      '[Monitor] Fashion preferences',
    ],
    correctIndex: 0,
    correctIndexes: [0, 3, 4, 7, 8],
    rationale:
      'Plan + means = high suicide risk. Continuous observation, means removal, team notification, and monitoring of intent/safety—not isolation or shaming.',
    difficulty: 'hard',
  },

  // —— Extra coverage: neuro / maternity ordered / pharm standard ——
  {
    id: 'q-yt-phys-07',
    system: 'med_surg',
    category: 'neuro',
    format: 'sata',
    stem: 'Which interventions help manage a client with suspected increased ICP? Select all that apply.',
    choices: [
      'Keep head of bed about 30° with head midline',
      'Avoid clustering care that triggers prolonged Valsalva',
      'Encourage forceful coughing exercises hourly',
      'Report declining LOC or new pupil changes immediately',
      'Lay the client Trendelenburg to “increase brain blood flow”',
    ],
    correctIndex: 0,
    correctIndexes: [0, 1, 3],
    rationale:
      'HOB elevation, midline head, avoiding Valsalva clustering, and reporting neuro decline protect perfusion. Coughing drills and Trendelenburg can raise ICP.',
    difficulty: 'hard',
  },
  {
    id: 'q-yt-sec-05',
    system: 'fundamentals',
    category: 'ethics',
    format: 'standard',
    stem: 'A nurse is assigned four clients. Who should the nurse assess first?',
    choices: [
      'A client requesting a routine snack refill',
      'A post-op client with new confusion, RR 30, and SpO₂ 86%',
      'A client needing scheduled oral vitamins',
      'A stable client waiting for discharge teaching on a new inhaler',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'ABCs and acute change (hypoxia/altered mentation) outrank routine comfort, vitamins, and teaching.',
    difficulty: 'medium',
  },
  {
    id: 'q-yt-phys-08',
    system: 'pharmacology',
    category: 'pharmacology',
    format: 'standard',
    stem: 'A client on a heparin infusion has aPTT reported critically above the therapeutic range and oozing at IV sites. What should the nurse do first?',
    choices: [
      'Increase the heparin rate to “catch up” to the protocol',
      'Stop the infusion per protocol, assess the client, and notify the provider',
      'Give IM vitamin K immediately without an order',
      'Ignore oozing because aPTT elevation is expected',
    ],
    correctIndex: 1,
    correctIndexes: [1],
    rationale:
      'Supratherapeutic aPTT with bleeding → stop heparin per protocol, assess, notify. Do not increase the rate; protamine (not IM vitamin K) is the heparin reversal when ordered.',
    difficulty: 'hard',
  },
];

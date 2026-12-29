import type { ExamTargetId } from '../lib/ExamModeContext';
import type { ExamPriorityLevel, FrequentPyqQuestion } from './examPriorityData';

// Compact verified board question bank builder for UP Board / NCERT Class 10 & Class 12
// Curated & deduplicated from the student's uploaded Class 10 & Class 12 MCQ banks.
// Broken/mismatched math formulas were corrected and repeated padding entries removed.
type BoardSeed = [
  id: string,
  qHi: string,
  qEn: string,
  optsHi: [string, string, string, string],
  optsEn: [string, string, string, string],
  ci: number,
  whyHi: string,
  whyEn: string
];

function build(
  subject: string,
  subjectHi: string,
  exams: ExamTargetId[],
  priority: ExamPriorityLevel,
  askedTag: string,
  askedTagHi: string,
  rows: BoardSeed[]
): FrequentPyqQuestion[] {
  return rows.map(([id, questionHi, question, optionsHi, options, correctIndex, explanationHi, explanation]) => ({
    id,
    question,
    questionHi,
    options,
    optionsHi,
    correctIndex,
    explanation,
    explanationHi,
    subject,
    subjectHi,
    priority,
    askedTag,
    askedTagHi,
    exams,
  }));
}

// Shortcut when a language/literature MCQ is inherently single-language (Hindi Sahitya / English Core)
type MonoSeed = [
  id: string,
  q: string,
  opts: [string, string, string, string],
  ci: number,
  why: string
];

function buildMono(
  subject: string,
  subjectHi: string,
  exams: ExamTargetId[],
  priority: ExamPriorityLevel,
  askedTag: string,
  askedTagHi: string,
  rows: MonoSeed[]
): FrequentPyqQuestion[] {
  return rows.map(([id, q, opts, ci, why]) => ({
    id,
    question: q,
    questionHi: q,
    options: [...opts],
    optionsHi: [...opts],
    correctIndex: ci,
    explanation: why,
    explanationHi: why,
    subject,
    subjectHi,
    priority,
    askedTag,
    askedTagHi,
    exams,
  }));
}

// Shuffles options deterministically by id so the correct answer isn't always index 0
function rotateDeterministic(items: FrequentPyqQuestion[]): FrequentPyqQuestion[] {
  return items.map((item, idx) => {
    const shift = (idx * 3 + 1) % 4;
    if (shift === 0) return item;
    const rot = <T,>(arr: T[]): T[] => arr.map((_, i) => arr[(i + shift) % 4]);
    const newCorrect = (item.correctIndex - shift + 4) % 4;
    return {
      ...item,
      options: rot(item.options),
      optionsHi: rot(item.optionsHi),
      correctIndex: newCorrect,
    };
  });
}

// =========================================================================
// CLASS 12 (UP BOARD / NCERT) — UNIQUE VERIFIED SUBJECT-WISE MCQs
// =========================================================================

const C12_HINDI = buildMono(
  'Hindi',
  'हिंदी',
  ['board_12', 'board_12_pcm', 'board_12_pcb'],
  'high',
  'Class 12 Board Hindi',
  'कक्षा 12 बोर्ड हिंदी प्रश्न',
  [
    ['c12_hi_01', '‘आत्मकथ्य’ कविता के कवि कौन हैं?', ['जयशंकर प्रसाद', 'सूरदास', 'निराला', 'दिनकर'], 0, '‘आत्मकथ्य’ जयशंकर प्रसाद की कविता है।'],
    ['c12_hi_02', '‘पतंग’ कविता के कवि कौन हैं?', ['आलोक धन्वा', 'कुँवर नारायण', 'रघुवीर सहाय', 'भवानीप्रसाद मिश्र'], 0, '‘पतंग’ आलोक धन्वा की रचना है।'],
    ['c12_hi_03', '‘बात सीधी थी पर’ कविता के रचनाकार कौन हैं?', ['कुँवर नारायण', 'मुक्तिबोध', 'नागार्जुन', 'त्रिलोचन'], 0, 'यह कविता कुँवर नारायण की है।'],
    ['c12_hi_04', '‘कैमरे में बंद अपाहिज’ के कवि कौन हैं?', ['रघुवीर सहाय', 'अज्ञेय', 'धूमिल', 'शमशेर'], 0, 'यह कविता रघुवीर सहाय की है।'],
    ['c12_hi_05', '‘उषा’ कविता के कवि कौन हैं?', ['शमशेर बहादुर सिंह', 'सुमित्रानंदन पंत', 'महादेवी वर्मा', 'हरिवंश राय बच्चन'], 0, '‘उषा’ शमशेर बहादुर सिंह की कविता है।'],
    ['c12_hi_06', '‘बादल राग’ के रचनाकार कौन हैं?', ['सूर्यकांत त्रिपाठी निराला', 'जयशंकर प्रसाद', 'मैथिलीशरण गुप्त', 'रामधारी सिंह दिनकर'], 0, '‘बादल राग’ निराला की कविता है।'],
    ['c12_hi_07', '‘भक्तिन’ की लेखिका कौन हैं?', ['महादेवी वर्मा', 'सुभद्रा कुमारी चौहान', 'मन्नू भंडारी', 'कृष्णा सोबती'], 0, '‘भक्तिन’ महादेवी वर्मा का रेखाचित्र है।'],
    ['c12_hi_08', '‘बाजार दर्शन’ के लेखक कौन हैं?', ['जैनेंद्र कुमार', 'प्रेमचंद', 'हजारीप्रसाद द्विवेदी', 'फणीश्वरनाथ रेणु'], 0, '‘बाजार दर्शन’ जैनेंद्र कुमार का निबंध है।'],
    ['c12_hi_09', '‘काले मेघा पानी दे’ के लेखक कौन हैं?', ['धर्मवीर भारती', 'रामवृक्ष बेनीपुरी', 'हरिशंकर परसाई', 'विद्यानिवास मिश्र'], 0, 'यह संस्मरणात्मक गद्य रचना धर्मवीर भारती की है।'],
    ['c12_hi_10', '‘पहलवान की ढोलक’ के लेखक कौन हैं?', ['फणीश्वरनाथ रेणु', 'प्रेमचंद', 'अज्ञेय', 'भीष्म साहनी'], 0, 'यह कहानी फणीश्वरनाथ रेणु की है।'],
    ['c12_hi_11', '‘शिरीष के फूल’ के लेखक कौन हैं?', ['हजारीप्रसाद द्विवेदी', 'जैनेंद्र कुमार', 'रामचंद्र शुक्ल', 'महादेवी वर्मा'], 0, '‘शिरीष के फूल’ हजारीप्रसाद द्विवेदी का निबंध है।'],
    ['c12_hi_12', '‘श्रम-विभाजन और जाति-प्रथा’ किसकी रचना है?', ['डॉ. भीमराव आंबेडकर', 'महात्मा गांधी', 'जवाहरलाल नेहरू', 'राममनोहर लोहिया'], 0, 'यह पाठ डॉ. आंबेडकर के विचारों पर आधारित है।'],
    ['c12_hi_13', '‘सिल्वर वैडिंग’ के लेखक कौन हैं?', ['मनोहर श्याम जोशी', 'कमलेश्वर', 'मोहन राकेश', 'निर्मल वर्मा'], 0, '‘सिल्वर वैडिंग’ मनोहर श्याम जोशी की कहानी है।'],
    ['c12_hi_14', '‘जूझ’ के लेखक कौन हैं?', ['आनंद यादव', 'ओमप्रकाश वाल्मीकि', 'शरणकुमार लिंबाले', 'दया पवार'], 0, '‘जूझ’ आनंद यादव की आत्मकथात्मक रचना का अंश है।'],
    ['c12_hi_15', '‘अतीत में दबे पाँव’ के लेखक कौन हैं?', ['ओम थानवी', 'राहुल सांकृत्यायन', 'अमृतलाल वेगड़', 'निर्मल वर्मा'], 0, 'यह यात्रा-वृत्तांत ओम थानवी ने लिखा है।'],
    ['c12_hi_16', '‘डायरी के पन्ने’ किसकी रचना है?', ['ऐन फ्रैंक', 'महादेवी वर्मा', 'अमृता प्रीतम', 'इस्मत चुगताई'], 0, 'यह ऐन फ्रैंक की डायरी का अंश है।'],
    ['c12_hi_17', '‘रुबाइयाँ’ किस काव्य-रूप से संबंधित हैं?', ['चार पंक्तियों का छंद', 'दोहे का प्रकार', 'नाटक का अंक', 'गद्य की विधा'], 0, 'रुबाई सामान्यतः चार पंक्तियों की काव्य रचना होती है।'],
    ['c12_hi_18', '‘ग़ज़ल’ में सामान्यतः शेरों का समूह होता है—', ['मतला और मकता सहित', 'केवल दोहे', 'केवल चौपाइयाँ', 'केवल मुक्त छंद'], 0, 'ग़ज़ल शेरों से बनती है और पारंपरिक रूप में मतला-मकता हो सकते हैं।'],
    ['c12_hi_19', '‘सवैया’ किससे संबंधित है?', ['छंद', 'समास', 'संधि', 'अलंकार'], 0, 'सवैया हिंदी काव्य का एक छंद है।'],
    ['c12_hi_20', '‘वह चिड़िया जो’ कविता के कवि कौन हैं?', ['केदारनाथ अग्रवाल', 'नागार्जुन', 'त्रिलोचन', 'भवानीप्रसाद मिश्र'], 0, 'यह कविता केदारनाथ अग्रवाल की है।'],
    ['c12_hi_21', '‘कविता के बहाने’ के कवि कौन हैं?', ['कुँवर नारायण', 'रघुवीर सहाय', 'आलोक धन्वा', 'शमशेर'], 0, 'यह कविता कुँवर नारायण की है।'],
    ['c12_hi_22', '‘छोटा मेरा खेत’ के रचनाकार कौन हैं?', ['उमाशंकर जोशी', 'निराला', 'दिनकर', 'पंत'], 0, '‘छोटा मेरा खेत’ उमाशंकर जोशी की कविता है।'],
    ['c12_hi_23', 'प्रसिद्ध कवि दुष्यंत कुमार किस भाषा-रूप के लिए जाने जाते हैं?', ['हिंदी ग़ज़ल', 'ब्रज सवैया', 'अवधी महाकाव्य', 'संस्कृत नाटक'], 0, 'दुष्यंत कुमार ने हिंदी ग़ज़ल को व्यापक लोकप्रियता दी।'],
    ['c12_hi_24', '‘संगतकार’ कविता के कवि कौन हैं?', ['मंगलेश डबराल', 'कुँवर नारायण', 'आलोक धन्वा', 'रघुवीर सहाय'], 0, '‘संगतकार’ मंगलेश डबराल की कविता है।'],
    ['c12_hi_25', '‘मैं क्यों लिखता हूँ’ के लेखक कौन हैं?', ['अज्ञेय', 'प्रेमचंद', 'जैनेंद्र कुमार', 'रेणु'], 0, 'यह निबंध अज्ञेय का है।'],
    ['c12_hi_26', '‘नमक’ कहानी की लेखिका कौन हैं?', ['रज़िया सज्जाद ज़हीर', 'मन्नू भंडारी', 'कृष्णा सोबती', 'शिवानी'], 0, '‘नमक’ रज़िया सज्जाद ज़हीर की कहानी है।'],
    ['c12_hi_27', '‘चार्ली चैप्लिन यानी हम सब’ के लेखक कौन हैं?', ['विष्णु खरे', 'नामवर सिंह', 'रामविलास शर्मा', 'अशोक वाजपेयी'], 0, 'यह पाठ विष्णु खरे का है।'],
    ['c12_hi_28', '‘अतीत में दबे पाँव’ किस सभ्यता के अवशेषों का वर्णन करता है?', ['सिंधु घाटी सभ्यता', 'वैदिक सभ्यता', 'मौर्य सभ्यता', 'गुप्त सभ्यता'], 0, 'पाठ में मोहनजोदड़ो के पुरातात्त्विक स्थल का वर्णन है।'],
    ['c12_hi_29', '‘भक्तिन’ पाठ किस विधा का उदाहरण है?', ['रेखाचित्र', 'नाटक', 'उपन्यास', 'यात्रा-वृत्तांत'], 0, 'महादेवी वर्मा ने भक्तिन का रेखाचित्र प्रस्तुत किया है।'],
    ['c12_hi_30', '‘बाजार दर्शन’ में लेखक किस बात पर विचार करता है?', ['बाजार और उपभोक्ता मनोवृत्ति', 'युद्ध नीति', 'कृषि तकनीक', 'भाषा विज्ञान'], 0, 'पाठ बाजार के आकर्षण और विवेकपूर्ण खरीद पर विचार करता है।'],
  ]
);

const C12_ENGLISH = buildMono(
  'English',
  'अंग्रेज़ी',
  ['board_12', 'board_12_pcm', 'board_12_pcb'],
  'high',
  'Class 12 Board English',
  'कक्षा 12 बोर्ड अंग्रेज़ी प्रश्न',
  [
    ['c12_en_01', 'Who is the poet of ‘My Mother at Sixty-Six’?', ['Kamala Das', 'Adrienne Rich', 'Pablo Neruda', 'John Keats'], 0, 'The poem ‘My Mother at Sixty-Six’ is by Kamala Das.'],
    ['c12_en_02', 'Who wrote ‘The Last Lesson’?', ['Alphonse Daudet', 'A. R. Barton', 'William Douglas', 'Jack Finney'], 0, '‘The Last Lesson’ is a story by Alphonse Daudet.'],
    ['c12_en_03', 'Who is the author of ‘Lost Spring’?', ['Anees Jung', 'Pearl S. Buck', 'K. A. Abbas', 'Mulk Raj Anand'], 0, '‘Lost Spring’ was written by Anees Jung.'],
    ['c12_en_04', 'Who wrote ‘Deep Water’?', ['William O. Douglas', 'Alphonse Daudet', 'John Keats', 'Stephen Spender'], 0, '‘Deep Water’ is an autobiographical account by William O. Douglas.'],
    ['c12_en_05', 'Who is the poet of ‘Keeping Quiet’?', ['Pablo Neruda', 'Robert Frost', 'Kamala Das', 'Adrienne Rich'], 0, '‘Keeping Quiet’ was written by Pablo Neruda.'],
    ['c12_en_06', 'Who wrote ‘A Thing of Beauty’?', ['John Keats', 'Pablo Neruda', 'Robert Frost', 'Walt Whitman'], 0, 'The poem ‘A Thing of Beauty’ is by John Keats.'],
    ['c12_en_07', 'Who is the author of ‘The Rattrap’?', ['Selma Lagerlöf', 'Anees Jung', 'Pearl S. Buck', 'Katherine Mansfield'], 0, '‘The Rattrap’ is by Selma Lagerlöf.'],
    ['c12_en_08', 'Who wrote ‘Indigo’?', ['Louis Fischer', 'William Douglas', 'A. R. Barton', 'Jack Finney'], 0, '‘Indigo’ is an extract from Louis Fischer’s work on Gandhi.'],
    ['c12_en_09', 'Who is the poet of ‘A Roadside Stand’?', ['Robert Frost', 'John Keats', 'Pablo Neruda', 'Adrienne Rich'], 0, '‘A Roadside Stand’ is by Robert Frost.'],
    ['c12_en_10', 'Who wrote ‘The Enemy’?', ['Pearl S. Buck', 'Anees Jung', 'Selma Lagerlöf', 'Kamala Das'], 0, '‘The Enemy’ is a story by Pearl S. Buck.'],
    ['c12_en_11', 'Choose the correct form: By next June, she ___ here for five years.', ['will have worked', 'works', 'has work', 'worked'], 0, 'Future perfect expresses completion up to a future time.'],
    ['c12_en_12', 'Choose the correct reported speech: She said, ‘I have finished.’', ['She said that she had finished.', 'She said that I finished.', 'She says she had finish.', 'She told she has finished.'], 0, 'Present perfect generally backshifts to past perfect in reported speech.'],
    ['c12_en_13', 'Choose the correct passive: ‘They will announce the result.’', ['The result will be announced.', 'The result is announce.', 'The result was announcing.', 'They will be announced the result.'], 0, 'Future simple passive uses will be + past participle.'],
    ['c12_en_14', 'Choose the correct word: The medicine had no ___ on him.', ['effect', 'affect', 'effects to', 'effective'], 0, '‘Effect’ is the noun meaning result.'],
    ['c12_en_15', 'Choose the antonym of ‘optimistic’.', ['pessimistic', 'hopeful', 'positive', 'confident'], 0, 'Pessimistic is opposite to optimistic.'],
    ['c12_en_16', 'Choose the correct tense: I ___ for you since morning.', ['have been waiting', 'waited', 'am wait', 'will waited'], 0, 'Since with an action continuing to the present takes present perfect continuous.'],
    ['c12_en_17', 'Choose the correct relative pronoun: The man ___ helped me was kind.', ['who', 'which', 'where', 'whose'], 0, '‘Who’ refers to a person as the subject.'],
    ['c12_en_18', 'Choose the correct determiner: There is ___ milk left.', ['little', 'few', 'many', 'several'], 0, '‘Milk’ is uncountable; ‘little’ refers to a small amount.'],
    ['c12_en_19', 'Choose the correct preposition: He is good ___ mathematics.', ['at', 'in', 'on', 'for'], 0, 'The idiomatic expression is ‘good at’.'],
    ['c12_en_20', 'Choose the synonym of ‘diligent’.', ['hard-working', 'careless', 'idle', 'rude'], 0, 'Diligent means careful and hard-working.'],
    ['c12_en_21', 'Choose the antonym of ‘expand’.', ['contract', 'increase', 'extend', 'enlarge'], 0, 'Contract means to become smaller.'],
    ['c12_en_22', 'Identify the figure of speech: ‘The stars danced in the sky.’', ['Personification', 'Simile', 'Oxymoron', 'Pun'], 0, 'Human action is attributed to stars.'],
    ['c12_en_23', 'Choose the correct conditional: If you study, you ___ pass.', ['will', 'would have', 'had', 'would have been'], 0, 'First conditional uses present simple + will.'],
    ['c12_en_24', 'Choose the correct form: Each of the students ___ a book.', ['has', 'have', 'are having', 'were'], 0, '‘Each’ takes a singular verb.'],
    ['c12_en_25', 'Choose the correct spelling.', ['accommodation', 'accomodation', 'acommodation', 'accommadation'], 0, '‘Accommodation’ has double c and double m.'],
  ]
);

const C12_PHYSICS = build(
  'Physics',
  'भौतिक विज्ञान',
  ['board_12', 'board_12_pcm', 'board_12_pcb'],
  'critical',
  'Class 12 Physics Numerical',
  'कक्षा 12 भौतिक विज्ञान आंकिक प्रश्न',
  [
    ['c12_ph_01', 'यदि प्रतिरोध 5 Ω और धारा 4 A हो, तो ओम के नियम से विभवांतर कितना होगा?', 'If resistance is 5 Ω and current is 4 A, what is the potential difference by Ohm’s law?', ['10 V', '20 V', '25 V', '9 V'], ['10 V', '20 V', '25 V', '9 V'], 1, 'V = IR = 4 × 5 = 20 V.', 'V = IR = 4 × 5 = 20 V.'],
    ['c12_ph_02', '12 N बल किसी वस्तु को बल की दिशा में 6 m विस्थापित करता है। किया गया कार्य कितना है?', 'A 12 N force displaces a body by 6 m in the direction of force. What is the work done?', ['18 J', '60 J', '72 J', '84 J'], ['18 J', '60 J', '72 J', '84 J'], 2, 'W = F × s = 12 × 6 = 72 J.', 'W = F × s = 12 × 6 = 72 J.'],
    ['c12_ph_03', '8 kg द्रव्यमान की वस्तु में 3 m/s² त्वरण हो, तो बल कितना होगा?', 'An object of mass 8 kg accelerates at 3 m/s². What is the force acting on it?', ['24 N', '11 N', '16 N', '32 N'], ['24 N', '11 N', '16 N', '32 N'], 0, 'F = ma = 8 × 3 = 24 N.', 'F = ma = 8 × 3 = 24 N.'],
    ['c12_ph_04', '6 W शक्ति वाला उपकरण 10 s तक चले, तो कितनी ऊर्जा खर्च होगी?', 'How much energy is consumed by a 6 W appliance running for 10 s?', ['16 J', '40 J', '50 J', '60 J'], ['16 J', '40 J', '50 J', '60 J'], 3, 'E = Pt = 6 × 10 = 60 J.', 'E = Pt = 6 × 10 = 60 J.'],
    ['c12_ph_05', 'यदि किसी उत्तल लेंस की फोकस दूरी 0.25 m है, तो उसकी क्षमता कितनी होगी?', 'If the focal length of a convex lens is 0.25 m, what is its power?', ['2 D', '4 D', '0.25 D', '5 D'], ['2 D', '4 D', '0.25 D', '5 D'], 1, 'P = 1/f (मीटर में) = 1/0.25 = 4 D.', 'P = 1/f (in metres) = 1/0.25 = 4 D.'],
    ['c12_ph_06', 'यदि किसी वृत्ताकार तार की त्रिज्या 7 cm है, तो उसका व्यास कितना होगा?', 'If the radius of a circular wire is 7 cm, what is its diameter?', ['7 cm', '10.5 cm', '14 cm', '21 cm'], ['7 cm', '10.5 cm', '14 cm', '21 cm'], 2, 'व्यास = 2 × त्रिज्या = 2 × 7 = 14 cm.', 'Diameter = 2 × radius = 2 × 7 = 14 cm.'],
    ['c12_ph_07', '12 m/s की चाल से 8 s चलने पर तय की गई दूरी कितनी होगी?', 'What distance is covered in 8 s at a constant speed of 12 m/s?', ['96 m', '20 m', '84 m', '108 m'], ['96 m', '20 m', '84 m', '108 m'], 0, 'दूरी = चाल × समय = 12 × 8 = 96 m.', 'Distance = speed × time = 12 × 8 = 96 m.'],
    ['c12_ph_08', 'किसी माध्यम का अपवर्तनांक 1.5 है। निर्वात में प्रकाश की चाल 3 × 10⁸ m/s हो, तो माध्यम में चाल कितनी होगी?', 'The refractive index of a medium is 1.5. If speed of light in vacuum is 3 × 10⁸ m/s, find its speed in the medium.', ['1.5 × 10⁸ m/s', '2 × 10⁸ m/s', '3 × 10⁸ m/s', '4.5 × 10⁸ m/s'], ['1.5 × 10⁸ m/s', '2 × 10⁸ m/s', '3 × 10⁸ m/s', '4.5 × 10⁸ m/s'], 1, 'v = c/n = (3 × 10⁸)/1.5 = 2 × 10⁸ m/s.', 'v = c/n = (3 × 10⁸)/1.5 = 2 × 10⁸ m/s.'],
  ]
);

const C12_CHEMISTRY = build(
  'Chemistry',
  'रसायन विज्ञान',
  ['board_12', 'board_12_pcm', 'board_12_pcb'],
  'critical',
  'Class 12 Board Chemistry',
  'कक्षा 12 बोर्ड रसायन विज्ञान',
  [
    ['c12_ch_01', 'आवर्त सारणी में आधुनिक आवर्त नियम किस पर आधारित है?', 'The Modern Periodic Law is based on which property?', ['परमाणु क्रमांक', 'परमाणु द्रव्यमान', 'न्यूट्रॉन संख्या', 'घनत्व'], ['Atomic number', 'Atomic mass', 'Neutron number', 'Density'], 0, 'तत्वों के गुण परमाणु क्रमांक के आवर्ती फलन हैं।', 'Properties of elements are periodic functions of their atomic number.'],
    ['c12_ch_02', 'प्रथम संक्रमण श्रेणी किस तत्व से शुरू होती है?', 'The first transition series begins with which element?', ['स्कैंडियम (Sc)', 'टाइटेनियम (Ti)', 'क्रोमियम (Cr)', 'लोहा (Fe)'], ['Scandium (Sc)', 'Titanium (Ti)', 'Chromium (Cr)', 'Iron (Fe)'], 0, 'प्रथम संक्रमण श्रेणी में Sc से Zn तक तत्व आते हैं।', 'The first transition series runs from Sc (21) to Zn (30).'],
    ['c12_ch_03', 'KMnO₄ में Mn की ऑक्सीकरण अवस्था क्या है?', 'What is the oxidation state of Mn in KMnO₄?', ['+7', '+2', '+4', '+6'], ['+7', '+2', '+4', '+6'], 0, 'K(+1), O(−2) के आधार पर Mn की अवस्था +7 आती है।', 'With K(+1) and four O(−2), Mn has oxidation state +7.'],
    ['c12_ch_04', 'एथेनॉल का क्रियात्मक समूह कौन-सा है?', 'Which functional group is present in ethanol?', ['–OH', '–CHO', '–COOH', '–CO–'], ['–OH', '–CHO', '–COOH', '–CO–'], 0, 'एथेनॉल एक ऐल्कोहॉल है, जिसमें हाइड्रॉक्सिल समूह होता है।', 'Ethanol is an alcohol containing the hydroxyl (–OH) group.'],
    ['c12_ch_05', 'एथेनोइक अम्ल का सामान्य नाम क्या है?', 'What is the common name of ethanoic acid?', ['एसिटिक अम्ल', 'फॉर्मिक अम्ल', 'ऑक्सैलिक अम्ल', 'लैक्टिक अम्ल'], ['Acetic acid', 'Formic acid', 'Oxalic acid', 'Lactic acid'], 0, 'एथेनोइक अम्ल को एसिटिक अम्ल भी कहते हैं।', 'Ethanoic acid is commonly known as acetic acid.'],
    ['c12_ch_06', 'गैल्वैनिक सेल में ऑक्सीकरण कहाँ होता है?', 'In a galvanic cell, where does oxidation occur?', ['एनोड', 'कैथोड', 'लवण सेतु', 'इलेक्ट्रोलाइट के बीच'], ['Anode', 'Cathode', 'Salt bridge', 'Electrolyte bulk'], 0, 'ऑक्सीकरण एनोड पर होता है।', 'Oxidation always takes place at the anode.'],
    ['c12_ch_07', 'फैराडे स्थिरांक लगभग कितना है?', 'What is the approximate value of the Faraday constant?', ['96500 C mol⁻¹', '8.314 J mol⁻¹ K⁻¹', '6.022×10²³ mol⁻¹', '1.6×10⁻¹⁹ C'], ['96500 C mol⁻¹', '8.314 J mol⁻¹ K⁻¹', '6.022×10²³ mol⁻¹', '1.6×10⁻¹⁹ C'], 0, 'एक मोल इलेक्ट्रॉनों का आवेश लगभग 96500 कूलॉम है।', 'The charge of one mole of electrons is approximately 96500 C.'],
    ['c12_ch_08', 'प्रथम कोटि अभिक्रिया की अर्धायु किस पर निर्भर नहीं करती?', 'The half-life of a first-order reaction is independent of:', ['प्रारंभिक सांद्रता', 'वेग स्थिरांक', 'तापमान', 'अभिक्रिया की प्रकृति'], ['Initial concentration', 'Rate constant', 'Temperature', 'Nature of reaction'], 0, 'प्रथम कोटि के लिए t½ = 0.693/k होता है।', 'For first-order reactions, t½ = 0.693/k, independent of [A]₀.'],
    ['c12_ch_09', 'बेंजीन का आणविक सूत्र क्या है?', 'What is the molecular formula of benzene?', ['C₆H₆', 'C₆H₁₂', 'C₂H₆', 'C₆H₁₄'], ['C₆H₆', 'C₆H₁₂', 'C₂H₆', 'C₆H₁₄'], 0, 'बेंजीन एक सुगंधित हाइड्रोकार्बन है जिसका सूत्र C₆H₆ है।', 'Benzene is an aromatic hydrocarbon with formula C₆H₆.'],
    ['c12_ch_10', 'लिगैंड किसे कहते हैं?', 'What is a ligand in coordination chemistry?', ['इलेक्ट्रॉन युग्म दाता आयन/अणु', 'केवल धातु परमाणु', 'न्यूट्रॉन', 'प्रोटॉन'], ['Electron-pair donor ion/molecule', 'Central metal only', 'Neutron', 'Proton'], 0, 'लिगैंड केंद्रीय धातु को इलेक्ट्रॉन युग्म देता है।', 'A ligand donates lone pair(s) of electrons to the central metal.'],
    ['c12_ch_11', 'मोलरता की इकाई क्या है?', 'What is the unit of molarity?', ['mol L⁻¹', 'g mol⁻¹', 'kg m⁻³', 'mol kg⁻¹'], ['mol L⁻¹', 'g mol⁻¹', 'kg m⁻³', 'mol kg⁻¹'], 0, 'मोलरता प्रति लीटर विलयन में विलेय के मोल हैं।', 'Molarity is moles of solute per litre of solution.'],
    ['c12_ch_12', 'आदर्श गैस समीकरण कौन-सा है?', 'Which is the ideal gas equation?', ['PV = nRT', 'P = nVRT', 'PV = RT/n', 'PVT = nR'], ['PV = nRT', 'P = nVRT', 'PV = RT/n', 'PVT = nR'], 0, 'आदर्श गैस के लिए PV = nRT होता है।', 'The ideal gas law is written as PV = nRT.'],
    ['c12_ch_13', 'समान तापमान पर किस विलयन का परासरण दाब अधिक होगा?', 'At constant temperature, which solution has higher osmotic pressure?', ['अधिक मोलर सांद्रता वाला', 'कम मोलर सांद्रता वाला', 'शुद्ध विलायक', 'सांद्रता शून्य वाला'], ['Higher molar concentration', 'Lower molar concentration', 'Pure solvent', 'Zero concentration'], 0, 'परासरण दाब π = CRT के अनुसार सांद्रता के समानुपाती है।', 'Osmotic pressure π = CRT is directly proportional to concentration.'],
    ['c12_ch_14', 'उत्प्रेरक अभिक्रिया की दर कैसे बढ़ाता है?', 'How does a catalyst increase reaction rate?', ['सक्रियण ऊर्जा घटाकर', 'ΔH हमेशा बढ़ाकर', 'उत्पाद हटाकर', 'परमाणु क्रमांक बदलकर'], ['By lowering activation energy', 'By increasing ΔH', 'By removing products', 'By changing atomic number'], 0, 'उत्प्रेरक कम सक्रियण ऊर्जा वाला वैकल्पिक मार्ग देता है।', 'A catalyst provides an alternative pathway with lower activation energy.'],
    ['c12_ch_15', 'एल्डिहाइड का क्रियात्मक समूह है—', 'What is the functional group of an aldehyde?', ['–CHO', '–OH', '–COOH', '–NH₂'], ['–CHO', '–OH', '–COOH', '–NH₂'], 0, 'एल्डिहाइड में –CHO समूह होता है।', 'Aldehydes contain the –CHO functional group.'],
    ['c12_ch_16', 'कीटोन का क्रियात्मक समूह है—', 'What is the functional group of a ketone?', ['>C=O', '–CHO', '–COOH', '–X'], ['>C=O', '–CHO', '–COOH', '–X'], 0, 'कीटोन में कार्बोनिल समूह दो कार्बन समूहों के बीच होता है।', 'In ketones, the carbonyl group (>C=O) sits between two carbon groups.'],
    ['c12_ch_17', 'प्रोटीन के मूल निर्माण खंड क्या हैं?', 'What are the building blocks of proteins?', ['अमीनो अम्ल', 'मोनोसैकराइड', 'फैटी अम्ल', 'न्यूक्लियोटाइड'], ['Amino acids', 'Monosaccharides', 'Fatty acids', 'Nucleotides'], 0, 'प्रोटीन अमीनो अम्लों के बहुलक हैं।', 'Proteins are polymers formed from amino acids.'],
    ['c12_ch_18', 'DNA में कौन-सी शर्करा होती है?', 'Which sugar is present in DNA?', ['डीऑक्सीराइबोज', 'राइबोज', 'ग्लूकोज', 'फ्रक्टोज'], ['Deoxyribose', 'Ribose', 'Glucose', 'Fructose'], 0, 'DNA में डीऑक्सीराइबोज शर्करा होती है।', 'DNA contains deoxyribose sugar.'],
    ['c12_ch_19', 'समन्वय संख्या 6 होने पर सामान्य ज्यामिति कौन-सी होती है?', 'What is the common geometry for coordination number 6?', ['अष्टफलकीय', 'चतुष्फलकीय', 'रैखिक', 'त्रिकोणीय समतलीय'], ['Octahedral', 'Tetrahedral', 'Linear', 'Trigonal planar'], 0, 'समन्वय संख्या 6 के लिए सामान्य ज्यामिति अष्टफलकीय है।', 'Coordination number 6 normally adopts octahedral geometry.'],
    ['c12_ch_20', 'कौन-सा तत्व हैलोजन समूह में आता है?', 'Which element belongs to the halogen group (Group 17)?', ['क्लोरीन', 'सोडियम', 'मैग्नीशियम', 'आर्गन'], ['Chlorine', 'Sodium', 'Magnesium', 'Argon'], 0, 'क्लोरीन समूह 17 का हैलोजन है।', 'Chlorine is a Group 17 halogen.'],
  ]
);

const C12_BIOLOGY = build(
  'Biology',
  'जीव विज्ञान',
  ['board_12', 'board_12_pcb', 'neet'],
  'critical',
  'Class 12 Board & NEET Biology',
  'कक्षा 12 बोर्ड व NEET जीव विज्ञान',
  [
    ['c12_bi_01', 'मानव में गैसों का आदान-प्रदान फेफड़ों के किस भाग में होता है?', 'In which part of human lungs does gas exchange occur?', ['वायुकोष्ठ (Alveoli)', 'श्वासनली', 'कंठ', 'ब्रॉन्कस'], ['Alveoli', 'Trachea', 'Larynx', 'Bronchus'], 0, 'वायुकोष्ठों की पतली दीवारों से गैसों का विसरण होता है।', 'Diffusion of gases occurs across the thin walls of alveoli.'],
    ['c12_bi_02', 'मानव हृदय का प्राकृतिक पेसमेकर कौन है?', 'What is the natural pacemaker of the human heart?', ['SA नोड', 'AV वाल्व', 'महाधमनी', 'महाशिरा'], ['SA node', 'AV valve', 'Aorta', 'Vena cava'], 0, 'SA नोड विद्युत आवेग उत्पन्न कर हृदय गति शुरू करता है।', 'The sinoatrial (SA) node generates impulses to initiate heartbeat.'],
    ['c12_bi_03', 'इंसुलिन किस अंग की बीटा कोशिकाएँ बनाती हैं?', 'Beta cells of which organ secrete insulin?', ['अग्न्याशय', 'यकृत', 'गुर्दा', 'प्लीहा'], ['Pancreas', 'Liver', 'Kidney', 'Spleen'], 0, 'अग्न्याशय के लैंगरहैंस द्वीपों की बीटा कोशिकाएँ इंसुलिन बनाती हैं।', 'Beta cells in the islets of Langerhans in the pancreas produce insulin.'],
    ['c12_bi_04', 'मानव में निषेचन सामान्यतः कहाँ होता है?', 'Where does fertilization normally occur in humans?', ['अंडवाहिनी (फैलोपियन ट्यूब)', 'गर्भाशय', 'अंडाशय', 'योनि'], ['Fallopian tube (oviduct)', 'Uterus', 'Ovary', 'Vagina'], 0, 'निषेचन सामान्यतः फैलोपियन ट्यूब में होता है।', 'Fertilization typically occurs in the ampulla of the fallopian tube.'],
    ['c12_bi_05', 'मेंडल ने अपने प्रयोग किस पौधे पर किए?', 'On which plant did Gregor Mendel conduct his experiments?', ['मटर', 'गेहूँ', 'मक्का', 'सरसों'], ['Garden pea', 'Wheat', 'Maize', 'Mustard'], 0, 'मेंडल ने मटर के पौधों पर वंशागति के प्रयोग किए।', 'Mendel worked on Pisum sativum (garden pea).'],
    ['c12_bi_06', 'DNA प्रतिकृति का स्वरूप कैसा है?', 'What is the mode of DNA replication?', ['अर्ध-संरक्षी', 'पूर्ण संरक्षी', 'केवल विक्षेपी', 'अनियमित'], ['Semi-conservative', 'Conservative', 'Dispersive only', 'Random'], 0, 'प्रत्येक नए DNA में एक पुरानी और एक नई शृंखला होती है।', 'Each daughter DNA retains one parental strand and one new strand.'],
    ['c12_bi_07', 'मानव देह कोशिकाओं में सामान्य गुणसूत्र संख्या कितनी है?', 'What is the normal chromosome count in human somatic cells?', ['46', '44', '48', '23'], ['46', '44', '48', '23'], 0, 'मानव देह कोशिकाओं में 23 जोड़े अर्थात् 46 गुणसूत्र होते हैं।', 'Normal human somatic cells have 46 (23 pairs) chromosomes.'],
    ['c12_bi_08', 'टीकाकरण किस प्रकार की प्रतिरक्षा उत्पन्न करता है?', 'What type of immunity does vaccination induce?', ['सक्रिय अर्जित प्रतिरक्षा', 'जन्मजात प्रतिरक्षा', 'केवल निष्क्रिय प्राकृतिक', 'कोई प्रतिरक्षा नहीं'], ['Active acquired immunity', 'Innate immunity', 'Passive natural only', 'No immunity'], 0, 'टीका प्रतिरक्षा तंत्र को विशिष्ट प्रतिजन के विरुद्ध प्रतिक्रिया सिखाता है।', 'Vaccines stimulate active adaptive immunity against specific antigens.'],
    ['c12_bi_09', 'पारिस्थितिकी तंत्र में उत्पादक सामान्यतः कौन होते हैं?', 'Who are the primary producers in an ecosystem?', ['हरे पौधे', 'मांसाहारी', 'अपघटक', 'परजीवी'], ['Green plants', 'Carnivores', 'Decomposers', 'Parasites'], 0, 'हरे पौधे प्रकाश संश्लेषण द्वारा जैव पदार्थ बनाते हैं।', 'Green plants synthesize organic matter via photosynthesis.'],
    ['c12_bi_10', 'ओजोन परत मुख्यतः किस विकिरण से रक्षा करती है?', 'Which radiation is mainly absorbed by the ozone layer?', ['पराबैंगनी (UV)', 'अवरक्त (IR)', 'रेडियो तरंग', 'ध्वनि तरंग'], ['Ultraviolet (UV)', 'Infrared (IR)', 'Radio waves', 'Sound waves'], 0, 'ओजोन सूर्य के हानिकारक UV विकिरण का बड़ा भाग अवशोषित करती है।', 'Ozone absorbs harmful solar UV radiation.'],
    ['c12_bi_11', 'मानव मादा में प्राथमिक लैंगिक अंग कौन-सा है?', 'Which is the primary sex organ in human females?', ['अंडाशय', 'गर्भाशय', 'योनि', 'अंडवाहिनी'], ['Ovary', 'Uterus', 'Vagina', 'Oviduct'], 0, 'अंडाशय अंडाणु और स्त्री हार्मोन बनाते हैं।', 'Ovaries produce ova and female sex hormones.'],
    ['c12_bi_12', 'परागकण का निर्माण कहाँ होता है?', 'Where are pollen grains formed?', ['परागकोष', 'वर्तिकाग्र', 'अंडाशय', 'बीजांड'], ['Anther', 'Stigma', 'Ovary', 'Ovule'], 0, 'पुंकेसर के परागकोष में परागकण बनते हैं।', 'Pollen grains develop inside the anther of a stamen.'],
    ['c12_bi_13', 'द्विनिषेचन किस समूह की विशेषता है?', 'Double fertilization is a characteristic feature of:', ['आवृतबीजी (Angiosperms)', 'अनावृतबीजी', 'शैवाल', 'ब्रायोफाइट'], ['Angiosperms', 'Gymnosperms', 'Algae', 'Bryophytes'], 0, 'आवृतबीजी पौधों में दो संलयन घटनाएँ होती हैं।', 'Flowering plants (angiosperms) show unique double fertilization.'],
    ['c12_bi_14', 'RNA में थाइमिन के स्थान पर कौन-सा क्षारक होता है?', 'Which nitrogenous base replaces thymine in RNA?', ['यूरैसिल', 'एडेनिन', 'ग्वानिन', 'साइटोसिन'], ['Uracil', 'Adenine', 'Guanine', 'Cytosine'], 0, 'RNA में यूरैसिल होता है, जबकि DNA में थाइमिन होता है।', 'RNA uses uracil instead of thymine.'],
    ['c12_bi_15', 'अनुवाद (Translation) की प्रक्रिया कहाँ होती है?', 'Where does translation (protein synthesis) occur?', ['राइबोसोम', 'लाइसोसोम', 'गॉल्जी काय', 'नाभिकीय झिल्ली'], ['Ribosome', 'Lysosome', 'Golgi apparatus', 'Nuclear membrane'], 0, 'राइबोसोम mRNA के आधार पर प्रोटीन बनाते हैं।', 'Ribosomes synthesize proteins from mRNA templates.'],
    ['c12_bi_16', 'मलेरिया का रोगजनक कौन है?', 'What is the causative pathogen of malaria?', ['प्लाज्मोडियम', 'वाइब्रियो', 'साल्मोनेला', 'राइनोवायरस'], ['Plasmodium', 'Vibrio', 'Salmonella', 'Rhinovirus'], 0, 'मलेरिया प्लाज्मोडियम परजीवी से होता है।', 'Malaria is caused by the protozoan parasite Plasmodium.'],
    ['c12_bi_17', 'मलेरिया का वाहक कौन है?', 'Which vector transmits malaria?', ['मादा एनोफिलीज मच्छर', 'नर एनोफिलीज', 'घरेलू मक्खी', 'नर एडीज'], ['Female Anopheles mosquito', 'Male Anopheles', 'Housefly', 'Male Aedes'], 0, 'मादा एनोफिलीज मच्छर प्लाज्मोडियम फैलाती है।', 'Female Anopheles mosquitoes transmit Plasmodium.'],
    ['c12_bi_18', 'PCR तकनीक का उपयोग किसलिए होता है?', 'What is the purpose of PCR technique?', ['DNA की अनेक प्रतियाँ बनाना', 'प्रोटीन पचाना', 'रक्तचाप मापना', 'कोशिका रंगना'], ['Amplifying copies of DNA', 'Digesting proteins', 'Measuring BP', 'Staining cells'], 0, 'PCR विशिष्ट DNA अनुक्रम का प्रवर्धन करती है।', 'Polymerase Chain Reaction amplifies specific DNA sequences.'],
    ['c12_bi_19', 'जैव विविधता का अर्थ है—', 'What does biodiversity refer to?', ['जीवों में विविधता', 'केवल पौधों की संख्या', 'केवल जलवायु', 'केवल मिट्टी का प्रकार'], ['Variety of living organisms', 'Number of plants only', 'Climate only', 'Soil types only'], 0, 'जैव विविधता में आनुवंशिक, प्रजातीय और पारितंत्र विविधता शामिल है।', 'Biodiversity encompasses genetic, species, and ecosystem variety.'],
    ['c12_bi_20', 'खाद्य शृंखला में ऊर्जा का प्रवाह सामान्यतः कैसा होता है?', 'How does energy flow in a food chain?', ['एकदिशीय', 'चक्रीय', 'दोनों दिशाओं में समान', 'स्थिर'], ['Unidirectional', 'Cyclic', 'Equal both ways', 'Static'], 0, 'ऊर्जा प्रत्येक पोषी स्तर पर घटती हुई एक दिशा में प्रवाहित होती है।', 'Energy flows unidirectionally and decreases at each trophic level.'],
  ]
);

const C12_MATH = build(
  'Mathematics',
  'गणित',
  ['board_12', 'board_12_pcm'],
  'high',
  'Class 12 Board Maths Practice',
  'कक्षा 12 बोर्ड गणित अभ्यास',
  [
    ['c12_ma_01', 'यदि A = 7 और B = 9, तो A + B का मान क्या है?', 'If A = 7 and B = 9, what is the value of A + B?', ['16', '15', '18', '63'], ['16', '15', '18', '63'], 0, 'A + B = 7 + 9 = 16.', 'A + B = 7 + 9 = 16.'],
    ['c12_ma_02', '11² का मान क्या है?', 'What is the value of 11²?', ['121', '111', '132', '144'], ['121', '111', '132', '144'], 0, '11 × 11 = 121.', '11 × 11 = 121.'],
    ['c12_ma_03', '8 × 7 का मान ज्ञात कीजिए।', 'Find the value of 8 × 7.', ['56', '48', '54', '64'], ['56', '48', '54', '64'], 0, '8 × 7 = 56.', '8 × 7 = 56.'],
    ['c12_ma_04', 'यदि f(x) = 6x और x = 5, तो f(5) कितना है?', 'If f(x) = 6x and x = 5, what is f(5)?', ['30', '11', '25', '36'], ['30', '11', '25', '36'], 0, 'f(5) = 6 × 5 = 30.', 'f(5) = 6 × 5 = 30.'],
    ['c12_ma_05', '3² + 4² का मान क्या है?', 'What is the value of 3² + 4²?', ['25', '14', '21', '49'], ['25', '14', '21', '49'], 0, '9 + 16 = 25.', '9 + 16 = 25.'],
    ['c12_ma_06', 'एक AP का प्रथम पद 5 और सार्व अंतर 4 है। दूसरा पद (a₂) क्या होगा?', 'An AP has first term a = 5 and common difference d = 4. What is the second term (a₂)?', ['9', '20', '13', '1'], ['9', '20', '13', '1'], 0, 'a₂ = a + (2 − 1)d = 5 + 4 = 9.', 'a₂ = a + (2 − 1)d = 5 + 4 = 9.'],
    ['c12_ma_07', '5! (5 फ़ैक्टोरियल) का मान क्या है?', 'What is the value of 5! (5 factorial)?', ['120', '60', '24', '720'], ['120', '60', '24', '720'], 0, '5! = 1 × 2 × 3 × 4 × 5 = 120.', '5! = 1 × 2 × 3 × 4 × 5 = 120.'],
    ['c12_ma_08', '6 भुजाओं वाले बहुभुज (षट्भुज) के अंतः कोणों का योग कितना होता है?', 'What is the sum of interior angles of a 6-sided polygon (hexagon)?', ['720°', '540°', '900°', '360°'], ['720°', '540°', '900°', '360°'], 0, '(n − 2) × 180° = (6 − 2) × 180° = 720°.', '(n − 2) × 180° = (6 − 2) × 180° = 720°.'],
  ]
);

const C12_HISTORY = build(
  'History',
  'इतिहास',
  ['board_12', 'upsc', 'ssc'],
  'high',
  'Class 12 History & Competitive',
  'कक्षा 12 इतिहास व प्रतियोगी परीक्षा',
  [
    ['c12_hs_01', 'फ्रांसीसी क्रांति किस वर्ष शुरू हुई?', 'In which year did the French Revolution begin?', ['1789', '1776', '1815', '1848'], ['1789', '1776', '1815', '1848'], 0, '1789 में फ्रांस में क्रांति आरंभ हुई।', 'The French Revolution started in 1789.'],
    ['c12_hs_02', 'औद्योगिक क्रांति सबसे पहले किस देश में शुरू हुई?', 'In which country did the Industrial Revolution start first?', ['ब्रिटेन', 'फ्रांस', 'जर्मनी', 'रूस'], ['Britain', 'France', 'Germany', 'Russia'], 0, 'औद्योगिक क्रांति का प्रारंभ 18वीं शताब्दी में ब्रिटेन में हुआ।', 'The Industrial Revolution began in 18th-century Britain.'],
    ['c12_hs_03', 'रूसी क्रांति किस वर्ष हुई?', 'In which year did the Russian Revolution take place?', ['1917', '1905', '1929', '1945'], ['1917', '1905', '1929', '1945'], 0, '1917 की रूसी क्रांति ने जारशाही का अंत किया।', 'The 1917 Russian Revolution ended Tsarist rule.'],
    ['c12_hs_04', 'प्रथम विश्व युद्ध कब समाप्त हुआ?', 'When did World War I end?', ['1918', '1914', '1939', '1945'], ['1918', '1914', '1939', '1945'], 0, 'प्रथम विश्व युद्ध 1918 में समाप्त हुआ।', 'World War I ended in November 1918.'],
    ['c12_hs_05', 'द्वितीय विश्व युद्ध कब समाप्त हुआ?', 'When did World War II end?', ['1945', '1939', '1918', '1950'], ['1945', '1939', '1918', '1950'], 0, 'द्वितीय विश्व युद्ध 1945 में समाप्त हुआ।', 'World War II ended in 1945.'],
    ['c12_hs_06', 'भारत में असहयोग आंदोलन किस वर्ष शुरू हुआ?', 'In which year was the Non-Cooperation Movement launched?', ['1920', '1930', '1942', '1919'], ['1920', '1930', '1942', '1919'], 0, 'असहयोग आंदोलन 1920 में शुरू हुआ।', 'Gandhiji launched the Non-Cooperation Movement in 1920.'],
    ['c12_hs_07', 'दांडी मार्च किस वर्ष हुआ?', 'In which year did the Dandi March take place?', ['1930', '1920', '1942', '1917'], ['1930', '1920', '1942', '1917'], 0, 'गांधीजी ने 1930 में नमक कानून के विरोध में दांडी मार्च किया।', 'The Dandi March against the salt law happened in 1930.'],
    ['c12_hs_08', 'भारत छोड़ो आंदोलन कब शुरू हुआ?', 'When did the Quit India Movement begin?', ['1942', '1930', '1928', '1947'], ['1942', '1930', '1928', '1947'], 0, 'भारत छोड़ो आंदोलन 1942 में शुरू हुआ।', 'The Quit India Movement began in August 1942.'],
    ['c12_hs_09', 'जलियाँवाला बाग हत्याकांड किस वर्ष हुआ?', 'In which year did the Jallianwala Bagh massacre occur?', ['1919', '1905', '1922', '1935'], ['1919', '1905', '1922', '1935'], 0, 'यह घटना 13 अप्रैल 1919 को हुई।', 'It took place on 13 April 1919 in Amritsar.'],
    ['c12_hs_10', 'वर्साय की संधि किस वर्ष हुई?', 'In which year was the Treaty of Versailles signed?', ['1919', '1918', '1925', '1939'], ['1919', '1918', '1925', '1939'], 0, 'प्रथम विश्व युद्ध के बाद 1919 में वर्साय की संधि हुई।', 'The Treaty of Versailles was signed in 1919 after WWI.'],
    ['c12_hs_11', 'इटली के एकीकरण से प्रमुख रूप से कौन जुड़ा था?', 'Who was closely associated with the unification of Italy?', ['ज्यूसेपे गैरीबाल्डी', 'बिस्मार्क', 'लेनिन', 'मेटरनिख'], ['Giuseppe Garibaldi', 'Bismarck', 'Lenin', 'Metternich'], 0, 'गैरीबाल्डी ने इटली के एकीकरण में महत्वपूर्ण भूमिका निभाई।', 'Garibaldi played a key role in Italian unification.'],
    ['c12_hs_12', 'जर्मनी के एकीकरण में किसकी प्रमुख भूमिका थी?', 'Who led the unification of Germany?', ['ओटो वॉन बिस्मार्क', 'नेपोलियन', 'गैरीबाल्डी', 'मेजिनी'], ['Otto von Bismarck', 'Napoleon', 'Garibaldi', 'Mazzini'], 0, 'बिस्मार्क ने प्रशा के नेतृत्व में जर्मनी का एकीकरण कराया।', 'Bismarck achieved German unification under Prussia.'],
    ['c12_hs_13', '‘यंग इटली’ संगठन किसने बनाया?', 'Who founded the secret society ‘Young Italy’?', ['ज्यूसेपे मेजिनी', 'बिस्मार्क', 'कावूर', 'गैरीबाल्डी'], ['Giuseppe Mazzini', 'Bismarck', 'Cavour', 'Garibaldi'], 0, 'मेजिनी ने 1831 में यंग इटली की स्थापना की।', 'Mazzini founded Young Italy in 1831.'],
    ['c12_hs_14', 'भारत में स्वदेशी आंदोलन किस घटना के विरोध में तेज हुआ?', 'The Swadeshi Movement intensified in protest against:', ['बंगाल विभाजन (1905)', 'रॉलेट एक्ट', 'साइमन कमीशन', 'कैबिनेट मिशन'], ['Partition of Bengal (1905)', 'Rowlatt Act', 'Simon Commission', 'Cabinet Mission'], 0, '1905 के बंगाल विभाजन के विरोध में स्वदेशी आंदोलन तेज हुआ।', 'It surged against the 1905 Partition of Bengal.'],
    ['c12_hs_15', 'साइमन कमीशन भारत कब आया?', 'When did the Simon Commission arrive in India?', ['1928', '1919', '1935', '1942'], ['1928', '1919', '1935', '1942'], 0, 'साइमन कमीशन 1928 में भारत आया।', 'The Simon Commission reached India in 1928.'],
    ['c12_hs_16', 'महात्मा गांधी दक्षिण अफ्रीका से भारत कब लौटे?', 'When did Mahatma Gandhi return to India from South Africa?', ['1915', '1905', '1920', '1930'], ['1915', '1905', '1920', '1930'], 0, 'गांधीजी 1915 में भारत लौटे।', 'Mahatma Gandhi returned to India in January 1915.'],
    ['c12_hs_17', 'चंपारण सत्याग्रह किस वर्ष हुआ?', 'In which year did the Champaran Satyagraha occur?', ['1917', '1919', '1922', '1930'], ['1917', '1919', '1922', '1930'], 0, 'गांधीजी का चंपारण सत्याग्रह 1917 में हुआ।', 'Gandhiji’s Champaran Satyagraha took place in 1917.'],
    ['c12_hs_18', 'खिलाफत आंदोलन का संबंध किससे था?', 'The Khilafat Movement was linked to:', ['तुर्की के खलीफा के पद से', 'रूसी जार से', 'फ्रांसीसी राजा से', 'जर्मन संसद से'], ['The office of Caliph of Turkey', 'Russian Tsar', 'French King', 'German Parliament'], 0, 'खिलाफत आंदोलन प्रथम विश्व युद्ध के बाद खलीफा के पद से जुड़ा था।', 'It concerned protecting the temporal authority of the Ottoman Caliph.'],
    ['c12_hs_19', 'मुद्रण यंत्र के विकास से यूरोप में किसका प्रसार तेज हुआ?', 'The printing press accelerated the spread of:', ['पुस्तकों और विचारों का', 'केवल हथियारों का', 'केवल कृषि का', 'केवल करों का'], ['Books and ideas', 'Weapons only', 'Agriculture only', 'Taxes only'], 0, 'मुद्रण ने ज्ञान, बहस और विचारों के प्रसार को तेज किया।', 'Printing rapidly spread knowledge, debate, and ideas.'],
    ['c12_hs_20', '‘दास कैपिटल’ के लेखक कौन हैं?', 'Who authored ‘Das Kapital’?', ['कार्ल मार्क्स', 'एडम स्मिथ', 'रूसो', 'मैकियावेली'], ['Karl Marx', 'Adam Smith', 'Rousseau', 'Machiavelli'], 0, 'दास कैपिटल कार्ल मार्क्स की रचना है।', 'Das Kapital was written by Karl Marx.'],
  ]
);

const C12_GEOGRAPHY = build(
  'Geography',
  'भूगोल',
  ['board_12', 'upsc', 'ssc', 'railway'],
  'high',
  'Class 12 Geography & GK',
  'कक्षा 12 भूगोल व सामान्य ज्ञान',
  [
    ['c12_ge_01', 'भारत में सबसे अधिक क्षेत्रफल पर कौन-सी मिट्टी पाई जाती है?', 'Which soil covers the largest area in India?', ['जलोढ़ मिट्टी', 'काली मिट्टी', 'लाल मिट्टी', 'लेटराइट मिट्टी'], ['Alluvial soil', 'Black soil', 'Red soil', 'Laterite soil'], 0, 'उत्तरी मैदानों में जलोढ़ मिट्टी का व्यापक विस्तार है।', 'Alluvial soil spans the vast northern plains of India.'],
    ['c12_ge_02', 'काली मिट्टी किस फसल के लिए विशेष रूप से उपयुक्त है?', 'Black soil is especially suitable for which crop?', ['कपास', 'जूट', 'चाय', 'गेहूँ'], ['Cotton', 'Jute', 'Tea', 'Wheat'], 0, 'काली मिट्टी नमी रोकती है और कपास के लिए अच्छी है।', 'Black (regur) soil retains moisture and suits cotton cultivation.'],
    ['c12_ge_03', 'भारत में मानसून की मुख्य वर्षा किस पवन से होती है?', 'Most monsoon rainfall in India is brought by:', ['दक्षिण-पश्चिम मानसून', 'उत्तर-पूर्व व्यापारिक पवन', 'ध्रुवीय पवन', 'पश्चिमी जेट'], ['Southwest monsoon', 'Northeast trade winds', 'Polar winds', 'Westerly jet'], 0, 'दक्षिण-पश्चिम मानसून भारत की अधिकांश वर्षा लाता है।', 'The southwest monsoon supplies most of India’s rainfall.'],
    ['c12_ge_04', 'सुंदरवन डेल्टा किन नदियों से संबंधित है?', 'The Sundarbans delta is formed by which rivers?', ['गंगा-ब्रह्मपुत्र', 'नर्मदा-ताप्ती', 'गोदावरी-कृष्णा', 'महानदी-कावेरी'], ['Ganga-Brahmaputra', 'Narmada-Tapi', 'Godavari-Krishna', 'Mahanadi-Kaveri'], 0, 'गंगा और ब्रह्मपुत्र मिलकर विशाल डेल्टा बनाती हैं।', 'The Ganga and Brahmaputra form the Sundarbans delta.'],
    ['c12_ge_05', 'भारत का सबसे बड़ा पठार कौन-सा है?', 'Which is the largest plateau in India?', ['दक्कन का पठार', 'मालवा का पठार', 'छोटानागपुर पठार', 'मेघालय पठार'], ['Deccan Plateau', 'Malwa Plateau', 'Chotanagpur Plateau', 'Meghalaya Plateau'], 0, 'दक्कन का पठार भारत का विशाल प्रायद्वीपीय पठार है।', 'The Deccan Plateau is India’s largest peninsular plateau.'],
    ['c12_ge_06', 'नर्मदा नदी किस दिशा में बहकर अरब सागर में गिरती है?', 'In which direction does the Narmada river flow into the Arabian Sea?', ['पश्चिम', 'पूर्व', 'उत्तर', 'दक्षिण'], ['West', 'East', 'North', 'South'], 0, 'नर्मदा पश्चिम की ओर बहती है।', 'Narmada is a major west-flowing river.'],
    ['c12_ge_07', 'भारत में लौह-अयस्क का प्रमुख उत्पादक राज्य कौन-सा है?', 'Which is a leading iron-ore producing state of India?', ['ओडिशा', 'पंजाब', 'हरियाणा', 'केरल'], ['Odisha', 'Punjab', 'Haryana', 'Kerala'], 0, 'ओडिशा लौह-अयस्क उत्पादन का प्रमुख राज्य है।', 'Odisha is India’s major iron-ore producer.'],
    ['c12_ge_08', 'रबी फसल का उदाहरण कौन-सा है?', 'Which of the following is a Rabi crop?', ['गेहूँ', 'धान', 'जूट', 'कपास'], ['Wheat', 'Paddy', 'Jute', 'Cotton'], 0, 'गेहूँ सामान्यतः सर्दियों में बोई जाने वाली रबी फसल है।', 'Wheat is a winter-sown Rabi crop.'],
    ['c12_ge_09', 'खरीफ फसल का उदाहरण कौन-सा है?', 'Which of the following is a Kharif crop?', ['धान', 'गेहूँ', 'चना', 'सरसों'], ['Paddy', 'Wheat', 'Gram', 'Mustard'], 0, 'धान मानसून के साथ बोई जाने वाली प्रमुख खरीफ फसल है।', 'Paddy (rice) is a major monsoon Kharif crop.'],
    ['c12_ge_10', 'भारत में चाय उत्पादन का प्रसिद्ध क्षेत्र कौन-सा है?', 'Which state is famous for tea production in India?', ['असम', 'राजस्थान', 'पंजाब', 'हरियाणा'], ['Assam', 'Rajasthan', 'Punjab', 'Haryana'], 0, 'असम चाय उत्पादन के लिए प्रसिद्ध है।', 'Assam is renowned for its tea plantations.'],
    ['c12_ge_11', 'भारत की मानक मध्याह्न रेखा कितने देशांतर पर है?', 'What is the Standard Meridian of India?', ['82°30′ पूर्व', '90° पूर्व', '75° पूर्व', '68° पूर्व'], ['82°30′ East', '90° East', '75° East', '68° East'], 0, 'भारत का मानक समय 82°30′ पूर्व देशांतर पर आधारित है।', 'Indian Standard Time is based on 82°30′ E longitude.'],
    ['c12_ge_12', 'कर्क रेखा भारत के कितने राज्यों से गुजरती है?', 'Through how many Indian states does the Tropic of Cancer pass?', ['8', '6', '7', '9'], ['8', '6', '7', '9'], 0, 'कर्क रेखा भारत के आठ राज्यों से गुजरती है।', 'The Tropic of Cancer passes through 8 Indian states.'],
    ['c12_ge_13', 'भारत का सबसे बड़ा मरुस्थल कौन-सा है?', 'Which is the largest desert in India?', ['थार', 'सहारा', 'गोबी', 'कालाहारी'], ['Thar', 'Sahara', 'Gobi', 'Kalahari'], 0, 'थार मरुस्थल मुख्यतः राजस्थान में स्थित है।', 'The Thar Desert lies mainly in Rajasthan.'],
    ['c12_ge_14', 'चिल्का झील किस राज्य में है?', 'In which state is Chilika Lake located?', ['ओडिशा', 'केरल', 'गुजरात', 'मणिपुर'], ['Odisha', 'Kerala', 'Gujarat', 'Manipur'], 0, 'चिल्का ओडिशा की तटीय खारे पानी की झील है।', 'Chilika is a brackish coastal lagoon in Odisha.'],
    ['c12_ge_15', 'भाखड़ा नांगल परियोजना किस नदी पर है?', 'On which river is the Bhakra Nangal project built?', ['सतलुज', 'गंगा', 'नर्मदा', 'महानदी'], ['Sutlej', 'Ganga', 'Narmada', 'Mahanadi'], 0, 'भाखड़ा बाँध सतलुज नदी पर है।', 'Bhakra Dam is located on the Sutlej river.'],
    ['c12_ge_16', 'हीराकुंड बाँध किस नदी पर है?', 'On which river is the Hirakud Dam located?', ['महानदी', 'गोदावरी', 'कृष्णा', 'ताप्ती'], ['Mahanadi', 'Godavari', 'Krishna', 'Tapi'], 0, 'हीराकुंड बाँध ओडिशा में महानदी पर है।', 'Hirakud Dam is built on the Mahanadi in Odisha.'],
    ['c12_ge_17', 'भारत में सबसे अधिक वर्षा वाले स्थानों में कौन प्रसिद्ध है?', 'Which place is famous for receiving the highest rainfall in India?', ['मौसिनराम', 'जैसलमेर', 'लेह', 'बीकानेर'], ['Mawsynram', 'Jaisalmer', 'Leh', 'Bikaner'], 0, 'मेघालय का मौसिनराम अत्यधिक वर्षा के लिए प्रसिद्ध है।', 'Mawsynram in Meghalaya is famous for extreme rainfall.'],
    ['c12_ge_18', 'लाल मिट्टी का लाल रंग मुख्यतः किसके कारण होता है?', 'The red colour of red soil is primarily due to:', ['लौह ऑक्साइड', 'ह्यूमस', 'चूना', 'नमक'], ['Iron oxide', 'Humus', 'Lime', 'Salt'], 0, 'लौह ऑक्साइड लाल मिट्टी को रंग देता है।', 'Presence of iron oxide gives red soil its colour.'],
    ['c12_ge_19', 'मैंग्रोव वनस्पति का प्रमुख क्षेत्र कौन-सा है?', 'Which is the major region of mangrove vegetation in India?', ['सुंदरवन', 'थार', 'अरावली', 'लद्दाख'], ['Sundarbans', 'Thar', 'Aravalli', 'Ladakh'], 0, 'सुंदरवन में ज्वारीय मैंग्रोव वन पाए जाते हैं।', 'The Sundarbans harbour dense tidal mangrove forests.'],
    ['c12_ge_20', 'भारत में पेट्रोलियम का प्रमुख अपतटीय क्षेत्र कौन-सा है?', 'Which is a major offshore petroleum field of India?', ['मुंबई हाई', 'दामोदर घाटी', 'कोरबा', 'नेवेली'], ['Mumbai High', 'Damodar Valley', 'Korba', 'Neyveli'], 0, 'मुंबई हाई अरब सागर में प्रमुख अपतटीय तेल क्षेत्र है।', 'Mumbai High is a major offshore oil field in the Arabian Sea.'],
  ]
);

const C12_POLITY = build(
  'Polity',
  'राजनीति विज्ञान',
  ['board_12', 'upsc', 'ssc'],
  'high',
  'Class 12 Polity & Constitution',
  'कक्षा 12 राजनीति विज्ञान व संविधान',
  [
    ['c12_po_01', 'भारतीय संविधान कब लागू हुआ?', 'When did the Constitution of India come into force?', ['26 जनवरी 1950', '15 अगस्त 1947', '26 नवंबर 1949', '2 अक्टूबर 1950'], ['26 January 1950', '15 August 1947', '26 November 1949', '2 October 1950'], 0, 'संविधान 26 जनवरी 1950 से लागू हुआ।', 'The Indian Constitution came into effect on 26 January 1950.'],
    ['c12_po_02', 'संविधान सभा ने संविधान कब अंगीकृत किया?', 'When did the Constituent Assembly adopt the Constitution?', ['26 नवंबर 1949', '26 जनवरी 1950', '15 अगस्त 1947', '9 दिसंबर 1946'], ['26 November 1949', '26 January 1950', '15 August 1947', '9 December 1946'], 0, 'संविधान 26 नवंबर 1949 को अंगीकृत किया गया।', 'It was adopted on 26 November 1949.'],
    ['c12_po_03', 'भारत में शासन प्रणाली का स्वरूप क्या है?', 'What is the form of government in India?', ['संसदीय लोकतंत्र', 'राष्ट्रपतीय तानाशाही', 'पूर्ण राजतंत्र', 'सैन्य शासन'], ['Parliamentary democracy', 'Presidential dictatorship', 'Absolute monarchy', 'Military rule'], 0, 'भारत में संसदीय लोकतांत्रिक शासन प्रणाली है।', 'India follows a parliamentary democratic system.'],
    ['c12_po_04', 'लोकसभा का सामान्य कार्यकाल कितना है?', 'What is the normal term of the Lok Sabha?', ['5 वर्ष', '4 वर्ष', '6 वर्ष', '7 वर्ष'], ['5 years', '4 years', '6 years', '7 years'], 0, 'लोकसभा का सामान्य कार्यकाल पाँच वर्ष है।', 'The normal term of Lok Sabha is 5 years.'],
    ['c12_po_05', 'राज्यसभा कैसी सदन है?', 'What type of House is the Rajya Sabha?', ['स्थायी सदन', 'हर पाँच वर्ष में भंग', 'अस्थायी सदन', 'स्थानीय सदन'], ['Permanent House', 'Dissolved every 5 years', 'Temporary House', 'Local body'], 0, 'राज्यसभा स्थायी सदन है; इसके एक-तिहाई सदस्य हर दो वर्ष में सेवानिवृत्त होते हैं।', 'Rajya Sabha is permanent; one-third of members retire every 2 years.'],
    ['c12_po_06', 'भारत में चुनाव कराने वाली संस्था कौन-सी है?', 'Which constitutional body conducts elections in India?', ['भारत निर्वाचन आयोग', 'वित्त आयोग', 'नीति आयोग', 'संघ लोक सेवा आयोग'], ['Election Commission of India', 'Finance Commission', 'NITI Aayog', 'UPSC'], 0, 'निर्वाचन आयोग चुनावों का संचालन करता है।', 'The Election Commission conducts national and state elections.'],
    ['c12_po_07', 'मौलिक अधिकार संविधान के किस भाग में हैं?', 'Fundamental Rights are in which Part of the Constitution?', ['भाग III', 'भाग II', 'भाग IV', 'भाग V'], ['Part III', 'Part II', 'Part IV', 'Part V'], 0, 'मौलिक अधिकार भाग III में दिए गए हैं।', 'Fundamental Rights are contained in Part III (Articles 12–35).'],
    ['c12_po_08', 'नीति-निर्देशक तत्व किस भाग में हैं?', 'Directive Principles of State Policy are in which Part?', ['भाग IV', 'भाग III', 'भाग I', 'भाग VI'], ['Part IV', 'Part III', 'Part I', 'Part VI'], 0, 'नीति-निर्देशक तत्व भाग IV में हैं।', 'DPSP are placed in Part IV (Articles 36–51).'],
    ['c12_po_09', 'भारत में संघीय व्यवस्था का अर्थ क्या है?', 'What does federalism mean in India?', ['सरकार के स्तरों में शक्तियों का विभाजन', 'एक ही स्तर पर सारी शक्ति', 'न्यायपालिका का अंत', 'चुनावों का अभाव'], ['Division of powers among levels of government', 'All power at one level', 'End of judiciary', 'No elections'], 0, 'संघवाद में संवैधानिक रूप से विभिन्न स्तरों में शक्तियाँ बाँटी जाती हैं।', 'Federalism divides constitutional power across central and state tiers.'],
    ['c12_po_10', 'पंचायती राज संस्थाओं को संवैधानिक दर्जा किस संशोधन से मिला?', 'Which Amendment gave constitutional status to Panchayati Raj?', ['73वाँ', '74वाँ', '42वाँ', '44वाँ'], ['73rd', '74th', '42nd', '44th'], 0, '73वें संशोधन ने पंचायती राज को संवैधानिक दर्जा दिया।', 'The 73rd Amendment institutionalized Panchayati Raj.'],
    ['c12_po_11', 'नगरपालिकाओं से संबंधित संविधान संशोधन कौन-सा है?', 'Which Amendment relates to urban municipalities?', ['74वाँ', '73वाँ', '61वाँ', '52वाँ'], ['74th', '73rd', '61st', '52nd'], 0, '74वें संशोधन का संबंध शहरी स्थानीय निकायों से है।', 'The 74th Amendment deals with urban local bodies.'],
    ['c12_po_12', 'भारत का संवैधानिक राष्ट्राध्यक्ष कौन होता है?', 'Who is the constitutional Head of State of India?', ['राष्ट्रपति', 'प्रधानमंत्री', 'लोकसभा अध्यक्ष', 'मुख्य न्यायाधीश'], ['President', 'Prime Minister', 'Lok Sabha Speaker', 'Chief Justice'], 0, 'भारत के राष्ट्रपति संवैधानिक राष्ट्राध्यक्ष हैं।', 'The President is the constitutional Head of State.'],
    ['c12_po_13', 'मंत्रिपरिषद का नेतृत्व कौन करता है?', 'Who heads the Council of Ministers?', ['प्रधानमंत्री', 'राष्ट्रपति', 'उपराष्ट्रपति', 'राज्यपाल'], ['Prime Minister', 'President', 'Vice President', 'Governor'], 0, 'प्रधानमंत्री मंत्रिपरिषद का प्रमुख होता है।', 'The Prime Minister leads the Council of Ministers.'],
    ['c12_po_14', 'लोकसभा की अध्यक्षता कौन करता है?', 'Who presides over the Lok Sabha?', ['लोकसभा अध्यक्ष', 'राष्ट्रपति', 'उपराष्ट्रपति', 'प्रधानमंत्री'], ['Speaker of Lok Sabha', 'President', 'Vice President', 'Prime Minister'], 0, 'लोकसभा अध्यक्ष सदन की कार्यवाही संचालित करता है।', 'The Speaker presides over Lok Sabha sittings.'],
    ['c12_po_15', 'भारत में न्यायपालिका की सर्वोच्च संस्था कौन-सी है?', 'Which is the apex judicial body in India?', ['सर्वोच्च न्यायालय', 'जिला न्यायालय', 'उच्च न्यायालय', 'लोक अदालत'], ['Supreme Court', 'District Court', 'High Court', 'Lok Adalat'], 0, 'सर्वोच्च न्यायालय देश की सर्वोच्च न्यायिक संस्था है।', 'The Supreme Court is the highest court of the land.'],
    ['c12_po_16', 'धर्मनिरपेक्ष राज्य का अर्थ है—', 'A secular state means:', ['सभी धर्मों के प्रति समान व्यवहार', 'एक राजकीय धर्म', 'धर्म पर प्रतिबंध', 'केवल बहुसंख्यक धर्म को अधिकार'], ['Equal respect for all religions', 'One official religion', 'Ban on religion', 'Rights only for majority'], 0, 'धर्मनिरपेक्षता राज्य द्वारा सभी धर्मों के प्रति समान सम्मान का सिद्धांत है।', 'Secularism means equal treatment and neutrality toward all faiths.'],
    ['c12_po_17', 'लोकतंत्र में सरकार किसके प्रति जवाबदेह होती है?', 'In a democracy, the government is accountable to:', ['जनता', 'केवल सेना', 'केवल उद्योगपति', 'विदेशी सरकार'], ['The people', 'Army only', 'Industrialists only', 'Foreign governments'], 0, 'चुनाव और प्रतिनिधि संस्थाएँ सरकार को जनता के प्रति जवाबदेह बनाती हैं।', 'Elections keep democratic governments accountable to citizens.'],
    ['c12_po_18', 'प्रस्तावना में ‘समाजवादी’ और ‘पंथनिरपेक्ष’ शब्द किस संशोधन से जोड़े गए?', 'Which Amendment added ‘Socialist’ and ‘Secular’ to the Preamble?', ['42वाँ', '44वाँ', '52वाँ', '61वाँ'], ['42nd', '44th', '52nd', '61st'], 0, '42वें संशोधन अधिनियम, 1976 से ये शब्द जोड़े गए।', 'Added by the 42nd Amendment Act, 1976.'],
    ['c12_po_19', 'भारत में मतदान की न्यूनतम आयु 18 वर्ष किस संशोधन से हुई?', 'Which Amendment lowered the voting age from 21 to 18?', ['61वाँ', '42वाँ', '44वाँ', '73वाँ'], ['61st', '42nd', '44th', '73rd'], 0, '61वें संविधान संशोधन ने मतदान आयु 21 से घटाकर 18 वर्ष की।', 'The 61st Amendment reduced voting age to 18 years.'],
    ['c12_po_20', 'राज्यपाल की नियुक्ति कौन करता है?', 'Who appoints the Governor of a State?', ['राष्ट्रपति', 'मुख्यमंत्री', 'विधानसभा अध्यक्ष', 'मुख्य न्यायाधीश'], ['President of India', 'Chief Minister', 'Assembly Speaker', 'Chief Justice'], 0, 'राज्यपाल की नियुक्ति राष्ट्रपति करते हैं।', 'The Governor is appointed by the President of India.'],
  ]
);

const C12_ECONOMICS = build(
  'Economics',
  'अर्थशास्त्र',
  ['board_12', 'upsc', 'banking', 'ssc'],
  'high',
  'Class 12 Economics & Banking',
  'कक्षा 12 अर्थशास्त्र व बैंकिंग',
  [
    ['c12_ec_01', 'GDP का पूरा नाम क्या है?', 'What does GDP stand for?', ['Gross Domestic Product', 'General Domestic Price', 'Gross Development Plan', 'General Development Product'], ['Gross Domestic Product', 'General Domestic Price', 'Gross Development Plan', 'General Development Product'], 0, 'GDP का अर्थ सकल घरेलू उत्पाद है।', 'GDP stands for Gross Domestic Product.'],
    ['c12_ec_02', 'प्राथमिक क्षेत्र का उदाहरण कौन-सा है?', 'Which is an example of the primary sector?', ['कृषि', 'बैंकिंग', 'परिवहन', 'सूचना प्रौद्योगिकी'], ['Agriculture', 'Banking', 'Transport', 'IT'], 0, 'कृषि प्राकृतिक संसाधनों पर सीधे निर्भर उत्पादन है।', 'Agriculture directly utilizes natural resources.'],
    ['c12_ec_03', 'द्वितीयक क्षेत्र में क्या शामिल है?', 'What is included in the secondary sector?', ['विनिर्माण', 'कृषि', 'मछली पकड़ना', 'वन संग्रह'], ['Manufacturing', 'Agriculture', 'Fishing', 'Forest gathering'], 0, 'द्वितीयक क्षेत्र कच्चे माल को तैयार वस्तुओं में बदलता है।', 'The secondary sector converts raw materials into finished goods.'],
    ['c12_ec_04', 'तृतीयक क्षेत्र का उदाहरण कौन-सा है?', 'Which is an example of the tertiary sector?', ['बैंकिंग सेवा', 'गेहूँ उत्पादन', 'खनन', 'मछली पालन'], ['Banking service', 'Wheat farming', 'Mining', 'Fisheries'], 0, 'बैंकिंग सेवाएँ तृतीयक क्षेत्र में आती हैं।', 'Banking is a service activity in the tertiary sector.'],
    ['c12_ec_05', 'मुद्रा का प्रमुख कार्य क्या है?', 'What is the primary function of money?', ['विनिमय का माध्यम', 'केवल सजावट', 'केवल उत्पादन', 'केवल कर'], ['Medium of exchange', 'Decoration only', 'Production only', 'Tax only'], 0, 'मुद्रा वस्तुओं और सेवाओं के लेन-देन को सरल बनाती है।', 'Money simplifies buying and selling as a medium of exchange.'],
    ['c12_ec_06', 'भारत का केंद्रीय बैंक कौन-सा है?', 'Which is the central bank of India?', ['भारतीय रिजर्व बैंक (RBI)', 'भारतीय स्टेट बैंक', 'नाबार्ड', 'सेबी'], ['Reserve Bank of India (RBI)', 'SBI', 'NABARD', 'SEBI'], 0, 'RBI भारत का केंद्रीय बैंक है।', 'The RBI serves as India’s central bank.'],
    ['c12_ec_07', 'मानव विकास सूचकांक (HDI) में कौन-से घटक शामिल हैं?', 'Which components make up the Human Development Index (HDI)?', ['स्वास्थ्य, शिक्षा और आय', 'केवल जनसंख्या', 'केवल क्षेत्रफल', 'केवल निर्यात'], ['Health, education & income', 'Population only', 'Area only', 'Exports only'], 0, 'HDI स्वास्थ्य, शिक्षा और जीवन स्तर/आय को शामिल करता है।', 'HDI measures health, education, and standard of living.'],
    ['c12_ec_08', 'मुद्रास्फीति का अर्थ है—', 'Inflation refers to:', ['सामान्य मूल्य स्तर में वृद्धि', 'कीमतों में लगातार गिरावट', 'उत्पादन का शून्य होना', 'बेरोजगारी का अंत'], ['Rise in general price level', 'Fall in prices', 'Zero production', 'End of unemployment'], 0, 'मुद्रास्फीति में सामान्य मूल्य स्तर बढ़ता है।', 'Inflation is a sustained increase in overall price levels.'],
    ['c12_ec_09', 'रेपो दर किससे संबंधित है?', 'Repo rate relates to:', ['RBI द्वारा बैंकों को अल्पकालीन ऋण', 'सरकार का आयकर', 'निर्यात शुल्क', 'कंपनी लाभांश'], ['Short-term RBI lending to banks', 'Income tax', 'Export duty', 'Dividend'], 0, 'रेपो दर वह दर है जिस पर RBI पात्र प्रतिभूतियों के बदले बैंकों को ऋण देता है।', 'Repo rate is the rate at which RBI lends short-term funds to banks.'],
    ['c12_ec_10', 'बजट में राजस्व व्यय का उदाहरण कौन-सा है?', 'Which is an example of revenue expenditure in a budget?', ['सरकारी वेतन भुगतान', 'सड़क निर्माण पूँजीगत संपत्ति', 'बाँध निर्माण', 'शेयर खरीद'], ['Government salary payments', 'Road construction asset', 'Dam construction', 'Buying shares'], 0, 'वेतन भुगतान सामान्यतः राजस्व व्यय है।', 'Salaries do not create assets, so they are revenue expenditure.'],
    ['c12_ec_11', 'प्रति व्यक्ति आय कैसे निकाली जाती है?', 'How is per capita income calculated?', ['राष्ट्रीय आय ÷ जनसंख्या', 'जनसंख्या ÷ राष्ट्रीय आय', 'निर्यात ÷ आयात', 'कर ÷ व्यय'], ['National income ÷ Population', 'Population ÷ Income', 'Exports ÷ Imports', 'Tax ÷ Expense'], 0, 'प्रति व्यक्ति आय औसत आय का माप है।', 'It gives the average income per citizen.'],
    ['c12_ec_12', 'बेरोजगारी का अर्थ क्या है?', 'What is unemployment?', ['इच्छा व क्षमता के बावजूद काम न मिलना', 'काम न करना चाहना', 'केवल पढ़ाई करना', 'सेवानिवृत्ति'], ['Unable to find work despite willing & able', 'Not wanting to work', 'Studying only', 'Retirement'], 0, 'बेरोजगारी में इच्छुक और सक्षम व्यक्ति को काम नहीं मिलता।', 'Willing and able workers without jobs are unemployed.'],
    ['c12_ec_13', 'सार्वजनिक क्षेत्र का स्वामित्व किसके पास होता है?', 'Who owns public sector enterprises?', ['सरकार', 'एक निजी परिवार', 'विदेशी ग्राहक', 'केवल कर्मचारी'], ['Government', 'A private family', 'Foreign buyers', 'Employees only'], 0, 'सार्वजनिक क्षेत्र की इकाइयाँ सरकार के स्वामित्व/नियंत्रण में होती हैं।', 'Public sector units are owned and controlled by government.'],
    ['c12_ec_14', 'निजी क्षेत्र का मुख्य उद्देश्य सामान्यतः क्या होता है?', 'What is usually the primary objective of the private sector?', ['लाभ अर्जित करना', 'केवल कानून बनाना', 'मुद्रा छापना', 'न्याय देना'], ['Earning profit', 'Making laws', 'Printing currency', 'Delivering justice'], 0, 'निजी उद्यम सामान्यतः लाभ के उद्देश्य से संचालित होते हैं।', 'Private businesses generally aim to maximize profit.'],
    ['c12_ec_15', 'वैश्वीकरण का अर्थ है—', 'What does globalization mean?', ['देशों के बीच बढ़ता आर्थिक एकीकरण', 'देशों का पूर्ण अलगाव', 'व्यापार समाप्त करना', 'केवल स्थानीय उत्पादन'], ['Rising economic integration between nations', 'Total isolation', 'Ending trade', 'Local output only'], 0, 'वैश्वीकरण से वस्तुओं, सेवाओं, पूँजी और तकनीक का अंतरराष्ट्रीय प्रवाह बढ़ता है।', 'Globalization integrates global trade, capital, and technology.'],
    ['c12_ec_16', 'बहुराष्ट्रीय कंपनी (MNC) किसे कहते हैं?', 'What is a Multinational Corporation (MNC)?', ['एक से अधिक देशों में व्यवसाय करने वाली कंपनी', 'केवल एक गाँव में दुकान', 'सरकारी विभाग', 'स्थानीय सहकारी समिति'], ['Company operating in more than one country', 'Village shop', 'Government department', 'Local co-op'], 0, 'बहुराष्ट्रीय कंपनियाँ कई देशों में आर्थिक गतिविधियाँ करती हैं।', 'MNCs own or control production across multiple nations.'],
    ['c12_ec_17', 'प्रत्यक्ष कर का उदाहरण कौन-सा है?', 'Which is an example of a direct tax?', ['आयकर', 'GST', 'सीमा शुल्क', 'उत्पाद शुल्क'], ['Income tax', 'GST', 'Customs duty', 'Excise duty'], 0, 'आयकर सीधे व्यक्ति/संस्था की आय पर लगाया जाता है।', 'Income tax is borne directly by the earner.'],
    ['c12_ec_18', 'बचत का अर्थ है—', 'What is saving in economics?', ['आय का उपभोग न किया गया हिस्सा', 'कुल खर्च', 'कुल ऋण', 'कुल आयात'], ['Part of income not consumed', 'Total expense', 'Total loan', 'Total imports'], 0, 'बचत आय और उपभोग व्यय का अंतर है।', 'Saving equals income minus consumption expenditure.'],
    ['c12_ec_19', 'मानव पूँजी निर्माण में क्या सहायक है?', 'What contributes most to human capital formation?', ['शिक्षा और स्वास्थ्य', 'केवल सोना', 'केवल भूमि', 'केवल मशीनों का आयात'], ['Education and health', 'Gold only', 'Land only', 'Imported machines only'], 0, 'शिक्षा और स्वास्थ्य लोगों की उत्पादक क्षमता बढ़ाते हैं।', 'Education and healthcare enhance workforce productivity.'],
    ['c12_ec_20', 'सतत विकास का उद्देश्य क्या है?', 'What is the goal of sustainable development?', ['वर्तमान जरूरतें पूरी कर भविष्य की क्षमता बचाना', 'संसाधनों का असीमित दोहन', 'प्रदूषण बढ़ाना', 'वन समाप्त करना'], ['Meeting present needs without harming future generations', 'Unlimited depletion', 'Increasing pollution', 'Destroying forests'], 0, 'सतत विकास वर्तमान और भावी पीढ़ियों की जरूरतों में संतुलन रखता है।', 'It balances current growth with environmental protection for future generations.'],
  ]
);

// =========================================================================
// CLASS 10 (UP BOARD / NCERT) — UNIQUE VERIFIED SUBJECT-WISE MCQs
// =========================================================================

const C10_HINDI = buildMono(
  'Hindi',
  'हिंदी',
  ['board_10'],
  'high',
  'Class 10 Board Hindi',
  'कक्षा 10 बोर्ड हिंदी व्याकरण व साहित्य',
  [
    ['c10_hi_01', '‘अंधकार’ का विलोम शब्द क्या है?', ['प्रकाश', 'रात्रि', 'छाया', 'तम'], 0, 'प्रकाश, अंधकार का विपरीत अर्थ देता है।'],
    ['c10_hi_02', '‘जल’ का पर्यायवाची शब्द कौन-सा है?', ['नीर', 'अनल', 'गगन', 'पवन'], 0, 'नीर का अर्थ जल होता है।'],
    ['c10_hi_03', '‘जो कभी न मरे’ के लिए एक शब्द है—', ['अमर', 'अज्ञानी', 'अल्पज्ञ', 'अनाथ'], 0, 'अमर का अर्थ है जिसकी मृत्यु न हो।'],
    ['c10_hi_04', '‘आँखों का तारा’ मुहावरे का अर्थ है—', ['बहुत प्रिय', 'बहुत क्रोधित', 'बहुत दूर', 'बहुत दुखी'], 0, 'यह मुहावरा अत्यंत प्रिय व्यक्ति के लिए प्रयुक्त होता है।'],
    ['c10_hi_05', '‘नाक कटना’ मुहावरे का अर्थ है—', ['अपमान होना', 'बीमार होना', 'खुश होना', 'भाग जाना'], 0, 'नाक कटना का अर्थ अपमानित होना है।'],
    ['c10_hi_06', '‘विद्यालय’ शब्द में कौन-सी संधि है?', ['दीर्घ संधि', 'गुण संधि', 'वृद्धि संधि', 'व्यंजन संधि'], 0, 'विद्या + आलय में आ + आ से आ बनता है।'],
    ['c10_hi_07', '‘महेश’ का सही संधि-विच्छेद है—', ['महा + ईश', 'मही + ईश', 'महे + श', 'म + हेश'], 0, 'महा + ईश के मेल से महेश बनता है।'],
    ['c10_hi_08', '‘नीलकंठ’ में कौन-सा समास है?', ['बहुव्रीहि', 'द्वंद्व', 'अव्ययीभाव', 'द्विगु'], 0, 'जिसका कंठ नीला है—यह किसी अन्य का बोध कराता है।'],
    ['c10_hi_09', '‘राजपुत्र’ में कौन-सा समास है?', ['तत्पुरुष', 'द्वंद्व', 'बहुव्रीहि', 'अव्ययीभाव'], 0, 'राजा का पुत्र—संबंध तत्पुरुष समास है।'],
    ['c10_hi_10', '‘दिन-रात’ में कौन-सा समास है?', ['द्वंद्व', 'तत्पुरुष', 'कर्मधारय', 'द्विगु'], 0, 'दोनों पद समान रूप से प्रधान हैं।'],
    ['c10_hi_11', 'भाषा की सबसे छोटी ध्वनि इकाई क्या कहलाती है?', ['वर्ण', 'शब्द', 'वाक्य', 'अनुच्छेद'], 0, 'वर्ण भाषा की सबसे छोटी ध्वनि इकाई है।'],
    ['c10_hi_12', '‘सुंदर फूल’ में ‘सुंदर’ कौन-सा शब्द-भेद है?', ['विशेषण', 'संज्ञा', 'सर्वनाम', 'क्रिया'], 0, 'सुंदर शब्द फूल की विशेषता बताता है।'],
    ['c10_hi_13', '‘मैं’ किस शब्द-भेद का उदाहरण है?', ['सर्वनाम', 'संज्ञा', 'क्रिया', 'विशेषण'], 0, 'मैं बोलने वाले के नाम के स्थान पर आता है।'],
    ['c10_hi_14', '‘राम ने फल खाया’ में क्रिया कौन-सी है?', ['खाया', 'राम', 'फल', 'ने'], 0, 'खाया कार्य के होने को बताता है।'],
    ['c10_hi_15', '‘बचपन’ किस प्रकार की संज्ञा है?', ['भाववाचक', 'व्यक्तिवाचक', 'जातिवाचक', 'द्रव्यवाचक'], 0, 'बचपन एक अवस्था/भाव का नाम है।'],
    ['c10_hi_16', '‘गंगा’ किस प्रकार की संज्ञा है?', ['व्यक्तिवाचक', 'जातिवाचक', 'भाववाचक', 'समूहवाचक'], 0, 'गंगा एक विशेष नदी का नाम है।'],
    ['c10_hi_17', 'वीर रस का स्थायी भाव क्या है?', ['उत्साह', 'शोक', 'भय', 'हास'], 0, 'वीर रस का आधार उत्साह है।'],
    ['c10_hi_18', 'करुण रस का स्थायी भाव क्या है?', ['शोक', 'रति', 'क्रोध', 'विस्मय'], 0, 'दुख और पीड़ा से करुण रस उत्पन्न होता है।'],
    ['c10_hi_19', 'उपमा अलंकार में किसका प्रयोग होता है?', ['तुलना', 'विरोध', 'अतिशयोक्ति', 'ध्वनि की आवृत्ति'], 0, 'उपमा में समानता बताने के लिए जैसे, सा आदि आते हैं।'],
    ['c10_hi_20', 'अनुप्रास अलंकार का आधार क्या है?', ['वर्णों की आवृत्ति', 'विरोधी अर्थ', 'सीधी तुलना', 'मानवीकरण'], 0, 'एक या समान वर्णों की आवृत्ति अनुप्रास का लक्षण है।'],
    ['c10_hi_21', '‘रामचरितमानस’ के रचयिता कौन हैं?', ['तुलसीदास', 'सूरदास', 'कबीरदास', 'रहीम'], 0, 'रामचरितमानस तुलसीदास की प्रसिद्ध रचना है।'],
    ['c10_hi_22', '‘गोदान’ उपन्यास के लेखक कौन हैं?', ['प्रेमचंद', 'जयशंकर प्रसाद', 'निराला', 'दिनकर'], 0, 'गोदान प्रेमचंद का प्रसिद्ध उपन्यास है।'],
    ['c10_hi_23', '‘कामायनी’ के रचयिता कौन हैं?', ['जयशंकर प्रसाद', 'महादेवी वर्मा', 'मैथिलीशरण गुप्त', 'सुमित्रानंदन पंत'], 0, 'कामायनी जयशंकर प्रसाद का महाकाव्य है।'],
    ['c10_hi_24', 'महादेवी वर्मा को प्रायः किस उपनाम से जाना जाता है?', ['आधुनिक मीरा', 'राष्ट्रकवि', 'उपन्यास सम्राट', 'जनकवि'], 0, 'उनकी काव्य-संवेदना के कारण उन्हें आधुनिक मीरा कहा जाता है।'],
    ['c10_hi_25', '‘मधुशाला’ के रचयिता कौन हैं?', ['हरिवंश राय बच्चन', 'रामधारी सिंह दिनकर', 'सूरदास', 'कबीरदास'], 0, 'मधुशाला बच्चन की चर्चित काव्य-कृति है।'],
    ['c10_hi_26', 'हिंदी दिवस कब मनाया जाता है?', ['14 सितंबर', '15 अगस्त', '26 जनवरी', '2 अक्टूबर'], 0, '14 सितंबर 1949 को हिंदी को संघ की राजभाषा स्वीकार किया गया।'],
    ['c10_hi_27', '‘जो सब कुछ जानता हो’ के लिए एक शब्द है—', ['सर्वज्ञ', 'अल्पज्ञ', 'कृतज्ञ', 'अज्ञ'], 0, 'सर्वज्ञ का अर्थ सब जानने वाला है।'],
    ['c10_hi_28', '‘कृतज्ञ’ का विलोम है—', ['कृतघ्न', 'ज्ञानी', 'दयालु', 'सज्जन'], 0, 'कृतघ्न उपकार न मानने वाले को कहते हैं।'],
    ['c10_hi_29', '‘पवन’ का पर्यायवाची है—', ['वायु', 'जल', 'अग्नि', 'पर्वत'], 0, 'पवन का अर्थ हवा/वायु है।'],
    ['c10_hi_30', '‘अल्प’ का विलोम है—', ['अधिक', 'कम', 'सूक्ष्म', 'लघु'], 0, 'अल्प का विपरीत अधिक है।'],
    ['c10_hi_31', '‘सत्य’ का विलोम शब्द क्या है?', ['असत्य', 'न्याय', 'धर्म', 'प्रेम'], 0, 'असत्य, सत्य का विपरीत है।'],
    ['c10_hi_32', '‘कमल’ का एक पर्यायवाची है—', ['पंकज', 'पर्वत', 'सागर', 'अंबर'], 0, 'पंकज कमल का पर्यायवाची है।'],
    ['c10_hi_33', '‘दाँत खट्टे करना’ का अर्थ है—', ['पराजित करना', 'हँसना', 'डर जाना', 'भागना'], 0, 'इसका अर्थ कड़ी शिकस्त देना है।'],
    ['c10_hi_34', '‘हाथ पर हाथ धरे बैठना’ का अर्थ है—', ['निष्क्रिय बैठना', 'मेहनत करना', 'यात्रा करना', 'सहायता करना'], 0, 'यह मुहावरा निष्क्रिय रहने का बोध कराता है।'],
    ['c10_hi_35', '‘चरण-कमल’ में कौन-सा अलंकार है?', ['रूपक', 'उपमा', 'यमक', 'श्लेष'], 0, 'चरणों पर कमल का सीधा आरोप है।'],
    ['c10_hi_36', '‘चंचल चपला चमक रही’ में प्रमुख अलंकार कौन-सा है?', ['अनुप्रास', 'रूपक', 'उपमा', 'उत्प्रेक्षा'], 0, '‘च’ वर्ण की आवृत्ति अनुप्रास उत्पन्न करती है।'],
    ['c10_hi_37', 'श्रृंगार रस का स्थायी भाव है—', ['रति', 'शोक', 'उत्साह', 'भय'], 0, 'श्रृंगार रस का स्थायी भाव रति है।'],
    ['c10_hi_38', 'भयानक रस का स्थायी भाव है—', ['भय', 'क्रोध', 'हास', 'विस्मय'], 0, 'भय की अनुभूति से भयानक रस बनता है।'],
    ['c10_hi_39', '‘जो दूसरों का भला करे’—', ['परोपकारी', 'स्वार्थी', 'कृतघ्न', 'निष्ठुर'], 0, 'परोपकारी दूसरों की सहायता करने वाला होता है।'],
    ['c10_hi_40', '‘प्रतिदिन’ में कौन-सा समास माना जाता है?', ['अव्ययीभाव', 'द्वंद्व', 'बहुव्रीहि', 'द्विगु'], 0, 'प्रति उपसर्गवत अव्यय के रूप में प्रयुक्त है।'],
  ]
);

const C10_ENGLISH = buildMono(
  'English',
  'अंग्रेज़ी',
  ['board_10'],
  'high',
  'Class 10 Board English',
  'कक्षा 10 बोर्ड अंग्रेज़ी व्याकरण',
  [
    ['c10_en_01', 'Choose the correct article: ___ honest person.', ['a', 'an', 'the', 'no article'], 1, '‘Honest’ begins with a vowel sound, so ‘an’ is used.'],
    ['c10_en_02', 'Choose the correct form: She ___ to school every day.', ['go', 'goes', 'going', 'gone'], 1, 'Third-person singular in simple present takes -s/-es.'],
    ['c10_en_03', 'Choose the past tense of ‘write’.', ['wrote', 'written', 'writing', 'writes'], 0, '‘Wrote’ is the simple past form of ‘write’.'],
    ['c10_en_04', 'Choose the past participle of ‘see’.', ['saw', 'seen', 'seeing', 'sees'], 1, '‘Seen’ is the past participle used with has/have/had.'],
    ['c10_en_05', 'Choose the synonym of ‘rapid’.', ['quick', 'slow', 'weak', 'late'], 0, 'Rapid means fast or quick.'],
    ['c10_en_06', 'Choose the antonym of ‘ancient’.', ['modern', 'old', 'historic', 'early'], 0, 'Modern is opposite to ancient.'],
    ['c10_en_07', 'Identify the noun: ‘Honesty is the best policy.’', ['Honesty', 'best', 'is', 'the'], 0, '‘Honesty’ names an abstract quality, so it is a noun.'],
    ['c10_en_08', 'Identify the adjective: ‘It is a beautiful flower.’', ['beautiful', 'flower', 'it', 'is'], 0, '‘Beautiful’ describes the noun ‘flower’.'],
    ['c10_en_09', 'Choose the correct preposition: The book is ___ the table.', ['on', 'at', 'by', 'from'], 0, '‘On’ indicates resting on a surface.'],
    ['c10_en_10', 'Choose the correct conjunction: I was tired, ___ I finished my work.', ['but', 'because', 'or', 'unless'], 0, '‘But’ joins contrasting ideas.'],
    ['c10_en_11', 'Change to passive voice: ‘The boy kicked the ball.’', ['The ball was kicked by the boy.', 'The ball kicked the boy.', 'The boy was kicked by the ball.', 'The ball is kicking.'], 0, 'Simple past active becomes was/were + past participle.'],
    ['c10_en_12', 'Choose the correct spelling.', ['environment', 'enviroment', 'envirnment', 'environmant'], 0, '‘Environment’ is the standard spelling.'],
    ['c10_en_13', 'Choose the plural of ‘child’.', ['children', 'childs', 'childes', 'childrens'], 0, '‘Children’ is the irregular plural of child.'],
    ['c10_en_14', 'Choose the correct question tag: You are ready, ___?', ['aren’t you', 'are you', 'isn’t it', 'don’t you'], 0, 'Positive statement takes a negative tag with same auxiliary.'],
    ['c10_en_15', 'Choose the correct reported speech: He said, ‘I am busy.’', ['He said that he was busy.', 'He says he is busy yesterday.', 'He said I am busy.', 'He told that busy.'], 0, 'Present ‘am’ backshifts to ‘was’.'],
    ['c10_en_16', 'Choose the correct modal: You ___ obey traffic rules.', ['must', 'might', 'would', 'could'], 0, '‘Must’ expresses strong obligation.'],
    ['c10_en_17', 'Identify the tense: ‘They have completed the task.’', ['Present perfect', 'Simple past', 'Past continuous', 'Future perfect'], 0, '‘Have + past participle’ forms present perfect.'],
    ['c10_en_18', 'Choose the correct comparative: This road is ___ than that one.', ['wider', 'widest', 'wide', 'more wide'], 0, 'Comparative form of ‘wide’ is ‘wider’.'],
    ['c10_en_19', 'Choose the correct pronoun: This pen is ___.', ['mine', 'my', 'me', 'I'], 0, '‘Mine’ is a possessive pronoun.'],
    ['c10_en_20', 'Choose the meaning of ‘generous’.', ['willing to give', 'very lazy', 'easily angered', 'not truthful'], 0, 'A generous person is willing to give or help.'],
    ['c10_en_21', 'Choose the correct verb: Neither of the boys ___ absent.', ['is', 'are', 'were', 'have'], 0, '‘Neither’ takes a singular verb in standard usage.'],
    ['c10_en_22', 'Choose the correct form: If I ___ rich, I would help them.', ['were', 'am', 'will be', 'was being'], 0, 'Second conditional uses ‘were’ for unreal conditions.'],
    ['c10_en_23', 'Choose the antonym of ‘victory’.', ['defeat', 'success', 'triumph', 'win'], 0, 'Defeat is the opposite of victory.'],
    ['c10_en_24', 'Choose the synonym of ‘brave’.', ['courageous', 'cowardly', 'timid', 'weak'], 0, 'Courageous means brave.'],
    ['c10_en_25', 'Choose the correct preposition: She is interested ___ music.', ['in', 'on', 'at', 'for'], 0, 'The standard phrase is ‘interested in’.'],
    ['c10_en_26', 'Choose the correct article: He is ___ university student.', ['a', 'an', 'the', 'no article'], 0, '‘University’ starts with consonant sound /y/, so ‘a’ is used.'],
    ['c10_en_27', 'Identify the adverb: ‘She spoke softly.’', ['softly', 'spoke', 'she', 'none'], 0, '‘Softly’ modifies the verb ‘spoke’.'],
    ['c10_en_28', 'Choose the correct passive: ‘They are building a bridge.’', ['A bridge is being built.', 'A bridge was built.', 'A bridge has built.', 'A bridge is build.'], 0, 'Present continuous passive uses is/are being + past participle.'],
    ['c10_en_29', 'Choose the correct plural of ‘tooth’.', ['teeth', 'tooths', 'toothes', 'tooth'], 0, '‘Teeth’ is the irregular plural of tooth.'],
    ['c10_en_30', 'Choose the correct spelling.', ['separate', 'seperate', 'separrate', 'seprate'], 0, '‘Separate’ is the correct spelling.'],
  ]
);

const C10_MATH = build(
  'Mathematics',
  'गणित',
  ['board_10'],
  'high',
  'Class 10 Board Maths Practice',
  'कक्षा 10 बोर्ड गणित अभ्यास',
  [
    ['c10_ma_01', '47 + 36 का मान क्या होगा?', 'What is the value of 47 + 36?', ['83', '73', '81', '93'], ['83', '73', '81', '93'], 0, '47 + 36 = 83.', '47 + 36 = 83.'],
    ['c10_ma_02', '92 − 27 का मान क्या है?', 'What is the value of 92 − 27?', ['65', '75', '69', '55'], ['65', '75', '69', '55'], 0, '92 − 27 = 65.', '92 − 27 = 65.'],
    ['c10_ma_03', '14 × 6 का मान ज्ञात कीजिए।', 'Find the value of 14 × 6.', ['84', '74', '96', '68'], ['84', '74', '96', '68'], 0, '14 × 6 = 84.', '14 × 6 = 84.'],
    ['c10_ma_04', '96 ÷ 8 का मान क्या है?', 'What is the value of 96 ÷ 8?', ['12', '14', '11', '16'], ['12', '14', '11', '16'], 0, '96 ÷ 8 = 12.', '96 ÷ 8 = 12.'],
    ['c10_ma_05', '13 का वर्ग कितना है?', 'What is the square of 13?', ['169', '144', '196', '156'], ['169', '144', '196', '156'], 0, '13 × 13 = 169.', '13 × 13 = 169.'],
    ['c10_ma_06', '5 का घन कितना है?', 'What is the cube of 5?', ['125', '25', '75', '150'], ['125', '25', '75', '150'], 0, '5 × 5 × 5 = 125.', '5 × 5 × 5 = 125.'],
    ['c10_ma_07', '80 का 25% कितना है?', 'What is 25% of 80?', ['20', '25', '16', '40'], ['20', '25', '16', '40'], 0, '80 × 25/100 = 20.', '80 × 25/100 = 20.'],
    ['c10_ma_08', '6 × (4 + 7) का मान क्या है?', 'What is the value of 6 × (4 + 7)?', ['66', '31', '42', '56'], ['66', '31', '42', '56'], 0, 'पहले 4 + 7 = 11; फिर 6 × 11 = 66.', 'First 4 + 7 = 11; then 6 × 11 = 66.'],
    ['c10_ma_09', 'यदि x = 9 और y = 14, तो x + y कितना होगा?', 'If x = 9 and y = 14, what is x + y?', ['23', '21', '24', '25'], ['23', '21', '24', '25'], 0, 'x + y = 9 + 14 = 23.', 'x + y = 9 + 14 = 23.'],
    ['c10_ma_10', 'किसी संख्या का दोगुना 24 है। वह संख्या क्या है?', 'Twice a number is 24. What is the number?', ['12', '48', '14', '10'], ['12', '48', '14', '10'], 0, 'संख्या = 24 ÷ 2 = 12.', 'Number = 24 ÷ 2 = 12.'],
  ]
);

const C10_SCIENCE = build(
  'Science',
  'विज्ञान',
  ['board_10'],
  'critical',
  'Class 10 Board Science',
  'कक्षा 10 बोर्ड विज्ञान प्रश्न',
  [
    ['c10_sc_01', 'प्रकाश संश्लेषण में पौधे मुख्यतः कौन-सी गैस ग्रहण करते हैं?', 'Which gas do plants absorb during photosynthesis?', ['कार्बन डाइऑक्साइड', 'ऑक्सीजन', 'नाइट्रोजन', 'हाइड्रोजन'], ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Hydrogen'], 0, 'प्रकाश संश्लेषण में पौधे CO₂ और जल से भोजन बनाते हैं।', 'Plants use CO₂ and water to make glucose.'],
    ['c10_sc_02', 'मानव शरीर में रक्त को पंप करने वाला अंग कौन-सा है?', 'Which organ pumps blood in the human body?', ['हृदय', 'फेफड़ा', 'यकृत', 'गुर्दा'], ['Heart', 'Lungs', 'Liver', 'Kidney'], 0, 'हृदय संकुचन द्वारा रक्त का परिसंचरण करता है।', 'The heart circulates blood through rhythmic contractions.'],
    ['c10_sc_03', 'विद्युत धारा की SI इकाई क्या है?', 'What is the SI unit of electric current?', ['एम्पियर', 'वोल्ट', 'ओम', 'वाट'], ['Ampere', 'Volt', 'Ohm', 'Watt'], 0, 'विद्युत धारा की SI इकाई एम्पियर है।', 'Electric current is measured in amperes (A).'],
    ['c10_sc_04', 'बल की SI इकाई क्या है?', 'What is the SI unit of force?', ['न्यूटन', 'जूल', 'पास्कल', 'वाट'], ['Newton', 'Joule', 'Pascal', 'Watt'], 0, 'बल को न्यूटन में मापा जाता है।', 'Force is measured in newtons (N).'],
    ['c10_sc_05', 'अम्ल नीले लिटमस को किस रंग में बदलता है?', 'Acids turn blue litmus paper to which colour?', ['लाल', 'हरा', 'पीला', 'नीला'], ['Red', 'Green', 'Yellow', 'Blue'], 0, 'अम्ल नीले लिटमस को लाल करता है।', 'Acids turn blue litmus red.'],
    ['c10_sc_06', 'क्षार लाल लिटमस को किस रंग में बदलता है?', 'Bases turn red litmus paper to which colour?', ['नीला', 'लाल', 'पीला', 'काला'], ['Blue', 'Red', 'Yellow', 'Black'], 0, 'क्षार लाल लिटमस को नीला करता है।', 'Bases turn red litmus blue.'],
    ['c10_sc_07', 'मानव श्वसन में गैसों का आदान-प्रदान कहाँ होता है?', 'Where does gas exchange occur in human respiration?', ['वायुकोष्ठों में', 'श्वासनली में', 'नाक में', 'स्वरयंत्र में'], ['Alveoli', 'Trachea', 'Nose', 'Larynx'], 0, 'फेफड़ों के वायुकोष्ठों में O₂ और CO₂ का आदान-प्रदान होता है।', 'Gas exchange occurs across alveolar walls.'],
    ['c10_sc_08', 'DNA का पूरा नाम क्या है?', 'What is the full form of DNA?', ['डीऑक्सीराइबोन्यूक्लिक अम्ल', 'राइबोन्यूक्लिक अम्ल', 'अमीनो अम्ल', 'फैटी अम्ल'], ['Deoxyribonucleic acid', 'Ribonucleic acid', 'Amino acid', 'Fatty acid'], 0, 'DNA आनुवंशिक सूचना का प्रमुख वाहक है।', 'DNA carries hereditary genetic information.'],
    ['c10_sc_09', 'ओम का नियम किस संबंध को दर्शाता है?', 'Which equation represents Ohm’s law?', ['V = IR', 'P = VI', 'F = ma', 'E = mc²'], ['V = IR', 'P = VI', 'F = ma', 'E = mc²'], 0, 'स्थिर ताप पर V = IR होता है।', 'At constant temperature, voltage V = IR.'],
    ['c10_sc_10', 'निकट दृष्टि दोष (Myopia) ठीक करने में कौन-सा लेंस लगता है?', 'Which lens corrects myopia (short-sightedness)?', ['अवतल लेंस', 'उत्तल लेंस', 'द्विफोकसी लेंस', 'बेलनाकार लेंस'], ['Concave lens', 'Convex lens', 'Bifocal lens', 'Cylindrical lens'], 0, 'अवतल लेंस किरणों को अपसारित कर प्रतिबिंब रेटिना पर बनाता है।', 'A concave lens diverges light rays to focus on the retina.'],
    ['c10_sc_11', 'शुद्ध जल का pH लगभग कितना होता है?', 'What is the approximate pH of pure water?', ['7', '1', '5', '14'], ['7', '1', '5', '14'], 0, '25°C पर शुद्ध जल उदासीन होता है (pH ≈ 7)।', 'Pure water at 25°C is neutral with pH ≈ 7.'],
    ['c10_sc_12', 'सोडियम का रासायनिक प्रतीक क्या है?', 'What is the chemical symbol for sodium?', ['Na', 'So', 'S', 'N'], ['Na', 'So', 'S', 'N'], 0, 'सोडियम का प्रतीक Na (Natrium) है।', 'Sodium is represented by Na.'],
    ['c10_sc_13', 'कार्बन का परमाणु क्रमांक कितना है?', 'What is the atomic number of carbon?', ['6', '8', '12', '14'], ['6', '8', '12', '14'], 0, 'कार्बन के नाभिक में 6 प्रोटॉन होते हैं।', 'Carbon has 6 protons in its nucleus.'],
    ['c10_sc_14', 'मानव हृदय में कितने कक्ष होते हैं?', 'How many chambers does the human heart have?', ['चार', 'दो', 'तीन', 'पाँच'], ['Four', 'Two', 'Three', 'Five'], 0, 'दो आलिंद और दो निलय मिलाकर 4 कक्ष होते हैं।', 'Two atria and two ventricles make 4 chambers.'],
    ['c10_sc_15', 'पौधों में जल का परिवहन मुख्यतः किस ऊतक से होता है?', 'Which tissue transports water in plants?', ['जाइलम', 'फ्लोएम', 'एपिडर्मिस', 'मेरिस्टेम'], ['Xylem', 'Phloem', 'Epidermis', 'Meristem'], 0, 'जाइलम जड़ों से जल और खनिजों का परिवहन करता है।', 'Xylem conducts water and minerals from roots.'],
    ['c10_sc_16', 'भोजन का पाचन मानव शरीर में कहाँ शुरू होता है?', 'Where does digestion of food start in humans?', ['मुख', 'आमाशय', 'छोटी आँत', 'बड़ी आँत'], ['Mouth', 'Stomach', 'Small intestine', 'Large intestine'], 0, 'लार का एमाइलेज मुख में स्टार्च पाचन शुरू करता है।', 'Salivary amylase starts starch digestion in the mouth.'],
    ['c10_sc_17', 'ध्वनि किस माध्यम में संचरित नहीं हो सकती?', 'Through which medium can sound NOT travel?', ['निर्वात', 'ठोस', 'द्रव', 'गैस'], ['Vacuum', 'Solid', 'Liquid', 'Gas'], 0, 'ध्वनि के संचरण के लिए भौतिक माध्यम आवश्यक है।', 'Sound requires a material medium to propagate.'],
    ['c10_sc_18', 'विद्युत शक्ति की SI इकाई क्या है?', 'What is the SI unit of electric power?', ['वाट', 'जूल', 'कूलॉम', 'ओम'], ['Watt', 'Joule', 'Coulomb', 'Ohm'], 0, 'विद्युत शक्ति की SI इकाई वाट है।', 'Electric power is measured in watts (W).'],
    ['c10_sc_19', 'आधुनिक आवर्त सारणी तत्वों को किस आधार पर व्यवस्थित करती है?', 'Modern Periodic Table arranges elements by:', ['परमाणु क्रमांक', 'परमाणु द्रव्यमान', 'घनत्व', 'रंग'], ['Atomic number', 'Atomic mass', 'Density', 'Colour'], 0, 'आधुनिक आवर्त नियम परमाणु क्रमांक पर आधारित है।', 'Elements are ordered by increasing atomic number.'],
    ['c10_sc_20', 'लोहे में जंग लगने के लिए मुख्यतः क्या आवश्यक है?', 'What is mainly required for rusting of iron?', ['ऑक्सीजन और नमी', 'केवल नाइट्रोजन', 'केवल सूर्यप्रकाश', 'केवल CO₂'], ['Oxygen and moisture', 'Nitrogen only', 'Sunlight only', 'CO₂ only'], 0, 'जंग लगना ऑक्सीजन और जल की उपस्थिति में होता है।', 'Rusting requires both oxygen and water/moisture.'],
    ['c10_sc_21', 'ऊर्जा की SI इकाई क्या है?', 'What is the SI unit of energy?', ['जूल', 'न्यूटन', 'एम्पियर', 'केल्विन'], ['Joule', 'Newton', 'Ampere', 'Kelvin'], 0, 'ऊर्जा को जूल में मापा जाता है।', 'Energy is measured in joules (J).'],
    ['c10_sc_22', 'प्रकाश की चाल निर्वात में लगभग कितनी है?', 'What is the approximate speed of light in vacuum?', ['3 × 10⁸ m/s', '3 × 10⁶ m/s', '3 × 10⁴ m/s', '3 × 10² m/s'], ['3 × 10⁸ m/s', '3 × 10⁶ m/s', '3 × 10⁴ m/s', '3 × 10² m/s'], 0, 'निर्वात में प्रकाश की चाल लगभग 3 × 10⁸ m/s है।', 'Speed of light in vacuum is ~3 × 10⁸ m/s.'],
    ['c10_sc_23', 'मानव शरीर की सबसे बड़ी ग्रंथि कौन-सी है?', 'Which is the largest gland in the human body?', ['यकृत (Liver)', 'अग्न्याशय', 'थायरॉइड', 'पीयूष'], ['Liver', 'Pancreas', 'Thyroid', 'Pituitary'], 0, 'यकृत मानव शरीर की सबसे बड़ी ग्रंथि है।', 'The liver is the largest gland in humans.'],
    ['c10_sc_24', 'पौधों में भोजन का परिवहन किस ऊतक से होता है?', 'Which tissue transports prepared food in plants?', ['फ्लोएम', 'जाइलम', 'कॉर्क', 'कैम्बियम'], ['Phloem', 'Xylem', 'Cork', 'Cambium'], 0, 'फ्लोएम पत्तियों में बने भोजन का परिवहन करता है।', 'Phloem translocates food made in leaves.'],
    ['c10_sc_25', 'मैग्नीशियम जलने पर कैसी लौ देता है?', 'What flame colour does burning magnesium produce?', ['तेज सफेद', 'नीली', 'हरी', 'लाल'], ['Dazzling white', 'Blue', 'Green', 'Red'], 0, 'मैग्नीशियम जलकर चमकदार सफेद प्रकाश देता है।', 'Magnesium burns with a bright dazzling white flame.'],
    ['c10_sc_26', 'मानव में निषेचन सामान्यतः कहाँ होता है?', 'Where does fertilization occur in humans?', ['अंडवाहिनी', 'गर्भाशय', 'अंडाशय', 'योनि'], ['Oviduct (Fallopian tube)', 'Uterus', 'Ovary', 'Vagina'], 0, 'निषेचन सामान्यतः अंडवाहिनी में होता है।', 'Fertilization normally takes place in the oviduct.'],
    ['c10_sc_27', 'नवीकरणीय ऊर्जा स्रोत कौन-सा है?', 'Which is a renewable energy source?', ['सौर ऊर्जा', 'कोयला', 'पेट्रोलियम', 'प्राकृतिक गैस'], ['Solar energy', 'Coal', 'Petroleum', 'Natural gas'], 0, 'सौर ऊर्जा निरंतर उपलब्ध प्राकृतिक स्रोत है।', 'Solar energy is naturally replenished continuously.'],
    ['c10_sc_28', 'उत्तल दर्पण का उपयोग वाहनों में किसलिए होता है?', 'Why are convex mirrors used as rear-view mirrors in vehicles?', ['विस्तृत दृश्य क्षेत्र', 'बड़ा वास्तविक प्रतिबिंब', 'केवल आवर्धन', 'प्रकाश अवशोषण'], ['Wider field of view', 'Large real image', 'Magnification only', 'Light absorption'], 0, 'उत्तल दर्पण पीछे का अधिक क्षेत्र दिखाता है।', 'Convex mirrors provide an erect, wider field of view.'],
    ['c10_sc_29', 'सामान्य मानव देह कोशिका में गुणसूत्र संख्या कितनी होती है?', 'How many chromosomes are in a normal human body cell?', ['46', '23', '44', '48'], ['46', '23', '44', '48'], 0, '23 जोड़े अर्थात् 46 गुणसूत्र होते हैं।', 'There are 23 pairs (46) chromosomes.'],
    ['c10_sc_30', 'अम्ल और धातु की अभिक्रिया से प्रायः कौन-सी गैस निकलती है?', 'Which gas is usually released when acids react with metals?', ['हाइड्रोजन', 'ऑक्सीजन', 'नाइट्रोजन', 'क्लोरीन'], ['Hydrogen', 'Oxygen', 'Nitrogen', 'Chlorine'], 0, 'तनु अम्ल धातु से अभिक्रिया कर हाइड्रोजन गैस देते हैं।', 'Acid + reactive metal produces salt and hydrogen gas.'],
  ]
);

const C10_SOCIAL = build(
  'Social Science',
  'सामाजिक विज्ञान',
  ['board_10'],
  'high',
  'Class 10 Board Social Science',
  'कक्षा 10 बोर्ड सामाजिक विज्ञान',
  [
    ['c10_ss_01', 'भारत में असहयोग आंदोलन किस वर्ष शुरू हुआ?', 'In which year did the Non-Cooperation Movement start?', ['1920', '1915', '1930', '1942'], ['1920', '1915', '1930', '1942'], 0, 'असहयोग आंदोलन 1920 में शुरू हुआ।', 'It began under Mahatma Gandhi in 1920.'],
    ['c10_ss_02', 'दांडी मार्च किस आंदोलन से संबंधित था?', 'Dandi March was associated with which movement?', ['सविनय अवज्ञा आंदोलन', 'असहयोग आंदोलन', 'भारत छोड़ो आंदोलन', 'खिलाफत आंदोलन'], ['Civil Disobedience Movement', 'Non-Cooperation Movement', 'Quit India Movement', 'Khilafat Movement'], 0, '1930 का दांडी मार्च सविनय अवज्ञा आंदोलन का आरंभ था।', 'Dandi March launched the Civil Disobedience Movement in 1930.'],
    ['c10_ss_03', 'भारत छोड़ो आंदोलन किस वर्ष शुरू हुआ?', 'In which year did the Quit India Movement begin?', ['1942', '1930', '1919', '1947'], ['1942', '1930', '1919', '1947'], 0, 'भारत छोड़ो आंदोलन अगस्त 1942 में शुरू हुआ।', 'Quit India started in August 1942.'],
    ['c10_ss_04', 'भारतीय संविधान कब लागू हुआ?', 'When did India’s Constitution come into force?', ['26 जनवरी 1950', '15 अगस्त 1947', '26 नवंबर 1949', '2 अक्टूबर 1950'], ['26 January 1950', '15 August 1947', '26 November 1949', '2 October 1950'], 0, 'संविधान 26 जनवरी 1950 को लागू हुआ।', 'Enforced on 26 January 1950 (Republic Day).'],
    ['c10_ss_05', 'भारत का संविधान कब अंगीकृत किया गया?', 'When was the Indian Constitution adopted?', ['26 नवंबर 1949', '26 जनवरी 1950', '15 अगस्त 1947', '9 दिसंबर 1946'], ['26 November 1949', '26 January 1950', '15 August 1947', '9 December 1946'], 0, 'संविधान सभा ने 26 नवंबर 1949 को अंगीकृत किया।', 'Adopted on 26 November 1949 (Constitution Day).'],
    ['c10_ss_06', 'भारत की संसदीय प्रणाली किस देश से प्रेरित है?', 'India’s parliamentary system is inspired by:', ['ब्रिटेन', 'अमेरिका', 'रूस', 'फ्रांस'], ['Britain', 'USA', 'Russia', 'France'], 0, 'भारत की संसदीय प्रणाली ब्रिटिश व्यवस्था से प्रेरित है।', 'Inspired by the British Westminster model.'],
    ['c10_ss_07', 'भारत में सर्वोच्च न्यायालय कहाँ स्थित है?', 'Where is the Supreme Court of India located?', ['नई दिल्ली', 'मुंबई', 'कोलकाता', 'चेन्नई'], ['New Delhi', 'Mumbai', 'Kolkata', 'Chennai'], 0, 'भारत का सर्वोच्च न्यायालय नई दिल्ली में है।', 'Located in New Delhi.'],
    ['c10_ss_08', 'लोकसभा का सामान्य कार्यकाल कितना होता है?', 'What is the normal tenure of the Lok Sabha?', ['5 वर्ष', '4 वर्ष', '6 वर्ष', '7 वर्ष'], ['5 years', '4 years', '6 years', '7 years'], 0, 'लोकसभा का सामान्य कार्यकाल पाँच वर्ष है।', 'The normal term is 5 years.'],
    ['c10_ss_09', 'भारत में हरित क्रांति का प्रमुख संबंध किससे है?', 'The Green Revolution in India mainly boosted:', ['खाद्यान्न उत्पादन', 'दुग्ध उत्पादन', 'मत्स्य उत्पादन', 'तेल उत्पादन'], ['Foodgrain production', 'Milk production', 'Fish production', 'Oil production'], 0, 'उन्नत बीजों व सिंचाई से खाद्यान्न उत्पादन बढ़ा।', 'It dramatically increased wheat and rice yields.'],
    ['c10_ss_10', 'काली मिट्टी किस फसल के लिए उपयुक्त मानी जाती है?', 'Black soil is best suited for growing:', ['कपास', 'चाय', 'जूट', 'नारियल'], ['Cotton', 'Tea', 'Jute', 'Coconut'], 0, 'काली मिट्टी कपास के लिए सर्वोत्तम है।', 'Black soil retains moisture ideal for cotton.'],
    ['c10_ss_11', 'भारत के भीतर प्रवाहित सबसे लंबी नदी कौन-सी है?', 'Which is the longest river flowing through India?', ['गंगा', 'गोदावरी', 'नर्मदा', 'कावेरी'], ['Ganga', 'Godavari', 'Narmada', 'Kaveri'], 0, 'गंगा भारत की सबसे लंबी नदी मानी जाती है।', 'Ganga is India’s longest river (2,525 km).'],
    ['c10_ss_12', 'भारत में मानसूनी वर्षा का मुख्य स्रोत क्या है?', 'What is the main source of monsoon rain in India?', ['दक्षिण-पश्चिम मानसून', 'पश्चिमी विक्षोभ', 'धूल भरी आँधी', 'ध्रुवीय पवन'], ['Southwest monsoon', 'Western disturbances', 'Dust storms', 'Polar winds'], 0, 'अधिकांश वर्षा दक्षिण-पश्चिम मानसून से होती है।', 'Southwest monsoon brings most annual rainfall.'],
    ['c10_ss_13', 'प्राथमिक क्षेत्र का उदाहरण कौन-सा है?', 'Which is an example of the primary sector?', ['कृषि', 'बैंकिंग', 'परिवहन', 'शिक्षण'], ['Agriculture', 'Banking', 'Transport', 'Teaching'], 0, 'कृषि प्राकृतिक संसाधनों पर सीधे आधारित है।', 'Agriculture is a primary sector activity.'],
    ['c10_ss_14', 'द्वितीयक क्षेत्र में मुख्यतः क्या शामिल है?', 'What does the secondary sector mainly cover?', ['विनिर्माण', 'कृषि', 'मछली पकड़ना', 'वन संग्रह'], ['Manufacturing', 'Agriculture', 'Fishing', 'Gathering'], 0, 'कच्चे माल को तैयार वस्तुओं में बदलना।', 'Manufacturing transforms raw materials into products.'],
    ['c10_ss_15', 'GDP का हिंदी पूर्ण रूप क्या है?', 'What is GDP in full?', ['सकल घरेलू उत्पाद', 'सामान्य घरेलू मूल्य', 'कुल विकास योजना', 'सकल जिला उत्पादन'], ['Gross Domestic Product', 'General Domestic Price', 'Gross Development Plan', 'General District Product'], 0, 'देश की सीमा में उत्पादित अंतिम वस्तुओं/सेवाओं का मूल्य।', 'Value of all final goods & services produced domestically.'],
    ['c10_ss_16', 'लोकतंत्र में अंतिम राजनीतिक शक्ति किसके पास होती है?', 'In a democracy, ultimate political power rests with:', ['जनता', 'सेना', 'न्यायपालिका', 'नौकरशाही'], ['The people', 'Army', 'Judiciary', 'Bureaucracy'], 0, 'चुनाव के माध्यम से जनता सत्ता का स्रोत होती है।', 'Citizens are the ultimate source of democratic power.'],
    ['c10_ss_17', 'संघीय शासन में सत्ता का बँटवारा किनके बीच होता है?', 'In federalism, power is shared between:', ['विभिन्न स्तरों की सरकारों के बीच', 'केवल न्यायालयों में', 'केवल दलों में', 'केवल ग्राम सभाओं में'], ['Different levels of government', 'Courts only', 'Parties only', 'Gram sabhas only'], 0, 'केंद्र और राज्य जैसे स्तरों के बीच शक्ति विभाजन।', 'Powers are divided between central and state tiers.'],
    ['c10_ss_18', 'भारत में चुनाव कराने वाली संवैधानिक संस्था कौन-सी है?', 'Which body conducts elections in India?', ['निर्वाचन आयोग', 'वित्त आयोग', 'संघ लोक सेवा आयोग', 'नीति आयोग'], ['Election Commission', 'Finance Commission', 'UPSC', 'NITI Aayog'], 0, 'निर्वाचन आयोग स्वतंत्र व निष्पक्ष चुनाव कराता है।', 'Election Commission supervises and conducts polls.'],
    ['c10_ss_19', 'संसाधन संरक्षण का मुख्य उद्देश्य क्या है?', 'What is the main aim of resource conservation?', ['भविष्य के लिए संसाधन बचाना', 'तुरंत खर्च करना', 'प्रदूषण बढ़ाना', 'वन समाप्त करना'], ['Preserving resources for the future', 'Using up immediately', 'Increasing pollution', 'Destroying forests'], 0, 'विवेकपूर्ण और टिकाऊ उपयोग।', 'Wise and sustainable use of natural resources.'],
    ['c10_ss_20', 'रेशम उत्पादन किस गतिविधि से संबंधित है?', 'Silk production is related to:', ['रेशम कीट पालन', 'मधुमक्खी पालन', 'मछली पालन', 'मुर्गी पालन'], ['Sericulture', 'Apiculture', 'Pisciculture', 'Poultry'], 0, 'रेशम कीट पालन को सेरीकल्चर कहते हैं।', 'Sericulture is the rearing of silkworms for silk.'],
    ['c10_ss_21', 'जलियाँवाला बाग हत्याकांड किस वर्ष हुआ?', 'In which year did the Jallianwala Bagh massacre happen?', ['1919', '1920', '1905', '1935'], ['1919', '1920', '1905', '1935'], 0, '13 अप्रैल 1919 को अमृतसर में।', 'Occurred on 13 April 1919.'],
    ['c10_ss_22', 'साइमन कमीशन भारत कब आया?', 'When did the Simon Commission come to India?', ['1928', '1919', '1935', '1942'], ['1928', '1919', '1935', '1942'], 0, 'साइमन कमीशन 1928 में भारत आया।', 'Arrived in India in 1928.'],
    ['c10_ss_23', 'भारत का राष्ट्रीय आंदोलन किस उद्देश्य से जुड़ा था?', 'India’s national movement aimed mainly at:', ['औपनिवेशिक शासन से स्वतंत्रता', 'नया साम्राज्य बनाना', 'राजतंत्र स्थापित करना', 'विदेशी शासन बढ़ाना'], ['Independence from colonial rule', 'Building an empire', 'Restoring monarchy', 'Foreign rule'], 0, 'लक्ष्य ब्रिटिश शासन से स्वतंत्रता प्राप्त करना था।', 'Achieving freedom from British colonial rule.'],
    ['c10_ss_24', 'मौलिक अधिकार संविधान के किस भाग में हैं?', 'Fundamental Rights belong to which Part?', ['भाग III', 'भाग I', 'भाग IV', 'भाग V'], ['Part III', 'Part I', 'Part IV', 'Part V'], 0, 'मौलिक अधिकार भाग III में हैं।', 'Contained in Part III of the Constitution.'],
    ['c10_ss_25', 'राज्य के नीति-निर्देशक तत्व किस भाग में हैं?', 'DPSP belong to which Part?', ['भाग IV', 'भाग II', 'भाग III', 'भाग VI'], ['Part IV', 'Part II', 'Part III', 'Part VI'], 0, 'नीति-निर्देशक तत्व भाग IV में हैं।', 'Contained in Part IV.'],
    ['c10_ss_26', 'पंचायती राज को संवैधानिक दर्जा किस संशोधन से मिला?', 'Which Amendment gave constitutional status to Panchayati Raj?', ['73वाँ', '42वाँ', '44वाँ', '86वाँ'], ['73rd', '42nd', '44th', '86th'], 0, '73वें संशोधन द्वारा।', 'Via the 73rd Constitutional Amendment.'],
    ['c10_ss_27', 'शहरी स्थानीय निकायों से संबंधित संशोधन कौन-सा है?', 'Which Amendment covers urban local bodies?', ['74वाँ', '73वाँ', '52वाँ', '61वाँ'], ['74th', '73rd', '52nd', '61st'], 0, '74वाँ संशोधन नगरपालिकाओं से संबंधित है।', 'The 74th Amendment deals with municipalities.'],
    ['c10_ss_28', 'मुद्रा का प्रमुख कार्य क्या है?', 'What is the main function of money?', ['विनिमय का माध्यम', 'केवल सजावट', 'केवल कर वसूली', 'केवल उत्पादन'], ['Medium of exchange', 'Decoration only', 'Tax only', 'Production only'], 0, 'लेन-देन को सरल बनाना।', 'Facilitates trade and exchange.'],
    ['c10_ss_29', 'बैंक में जमा धन पर सामान्यतः क्या मिलता है?', 'What do depositors normally earn on bank deposits?', ['ब्याज', 'किराया', 'मजदूरी', 'अनिवार्य लाभांश'], ['Interest', 'Rent', 'Wages', 'Fixed dividend'], 0, 'बैंक शर्तों के अनुसार जमा राशि पर ब्याज देते हैं।', 'Banks pay interest on deposits.'],
    ['c10_ss_30', 'उपभोक्ता का ‘सूचना का अधिकार’ किससे संबंधित है?', 'The consumer’s Right to Information covers:', ['वस्तु/सेवा की सही जानकारी', 'मुफ्त वस्तु', 'कर छूट', 'दुकान चलाने का अधिकार'], ['Accurate product/service info', 'Free goods', 'Tax exemption', 'Opening a shop'], 0, 'गुणवत्ता, मात्रा, मूल्य व मानक की जानकारी का अधिकार।', 'Right to know quality, quantity, price, and standards.'],
  ]
);

export const CLASS_10_AND_12_BOARD_BANK: FrequentPyqQuestion[] = rotateDeterministic([
  ...C12_HINDI,
  ...C12_ENGLISH,
  ...C12_PHYSICS,
  ...C12_CHEMISTRY,
  ...C12_BIOLOGY,
  ...C12_MATH,
  ...C12_HISTORY,
  ...C12_GEOGRAPHY,
  ...C12_POLITY,
  ...C12_ECONOMICS,
  ...C10_HINDI,
  ...C10_ENGLISH,
  ...C10_MATH,
  ...C10_SCIENCE,
  ...C10_SOCIAL,
]);

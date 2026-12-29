import type { LibraryChapter, LibraryMcq, LibraryMedium } from './bookLibraryCatalog';

export interface FlamingoChapterData {
  id: string;
  section: 'prose' | 'poetry';
  chapterNo: number;
  title: string;
  titleHi: string;
  author: string;
  pages: string;
  bookNotesEn: string;
  bookNotesHi: string;
  solutionEn: string;
  solutionHi: string;
  keyPointsEn: string[];
  keyPointsHi: string[];
  formulaOrRule?: string;
  exampleEn?: string;
  exampleHi?: string;
  examTipEn?: string;
  examTipHi?: string;
  mcqs: Array<{
    id: string;
    questionEn: string;
    questionHi: string;
    optionsEn: string[];
    optionsHi: string[];
    correctIndex: number;
    explanationEn: string;
    explanationHi: string;
  }>;
}

export const CLASS_12_FLAMINGO_CHAPTERS: FlamingoChapterData[] = [
  // ===================== FLAMINGO PROSE (CH 1–8) =====================
  {
    id: 'flamingo_c12_p1',
    section: 'prose',
    chapterNo: 1,
    title: 'Prose Ch 1: The Last Lesson',
    titleHi: 'गद्य पाठ 1: The Last Lesson (अंतिम पाठ)',
    author: 'Alphonse Daudet (1840–1897)',
    pages: 'Book pp. 11–25 (PDF pp. 12–26)',
    bookNotesEn: `📖 UP Board Class 12 Syllabus & Marks Pattern (from PDF pp. 1–9)
Edited by Pankaj Agrawal & Dr. Rajkumar Tyagi (Rajeev Prakashan, Session 2021–22). Total 100 Marks:
• Literature (40 marks): Flamingo 25 (Prose: 2 Short 4+4=8, 1 Long 7; Poetry: 3 VSA from extract 3×2=6, Central Idea 4 + Figures of Speech) + Vistas 15 (2 Short 4+4=8, 1 Long 7).
• General English (60 marks): Section A Reading 15 + Section B Writing 20 (Article 10, Letter 10) + Section C Grammar 25 (10 VSA 20, Hindi→English Translation 5).
Note: This uploaded 160-page PDF contains Flamingo Prose Ch 1–8 and Poetry Ch 1–5. Poetry 6 (Aunt Jennifer's Tigers) and Vistas Ch 1–8 are listed in the TOC only.

📘 Chapter Summary — The Last Lesson
Set during the Franco-Prussian War (1870–71), when France was defeated by Prussia (led by Bismarck — then Germany, Poland, and parts of Austria). An order came from Berlin that only German would be taught in the schools of Alsace and Lorraine.
Little Franz was late for school and dreaded a scolding on participles from his teacher M. Hamel. On his way, he passed the bulletin-board where blacksmith Wachter and his apprentice teased him: "Don't go so fast, bub; you'll get to your school in plenty of time!"
At school, everything was unusually quiet like a Sunday morning. M. Hamel wore his fine green coat, frilled shirt, and embroidered black silk cap—normally reserved for inspection and prize days. Village elders including Old Hauser (with three-cornered hat and spectacles), the former mayor, and the former postmaster sat on the back benches to honour M. Hamel's 40 years of faithful service.
M. Hamel announced it was his last French lesson. He blamed everyone for putting off learning till tomorrow: the people of Alsace, parents who sent children to farms or mills for money, and himself for giving holidays to go fishing or asking students to water flowers. He praised French as the clearest, most logical language: "When a people are enslaved, as long as they hold fast to their language it is as if they had the key to their prison."
At twelve, as the church clock struck and the Angelus sounded along with Prussian trumpets, M. Hamel choked with emotion, turned to the blackboard, and wrote: "Vive La France!" (Long live France).

📝 Glossary / Word Meanings
• scolding — harsh criticism / reprimand
• bulletin-board — notice board for official orders
• bustle — busy noisy activity
• unison — speaking together at the same time
• rapping — striking quickly and sharply
• grave — serious and solemn
• reproach — blame or disapproval
• enslaved — made a slave / controlled by another nation
• Angelus — Roman Catholic midday bell/prayer
• dismissed — ended / allowed to leave`,
    bookNotesHi: `📖 UP बोर्ड कक्षा 12 परीक्षा पैटर्न (PDF पृ. 1–9 से)
संपादक: पंकज अग्रवाल व डॉ. राजकुमार त्यागी (राजीव प्रकाशन, सत्र 2021–22)। कुल अंक 100:
• साहित्य (40 अंक): Flamingo 25 (गद्य: 2 लघु 4+4=8, 1 दीर्घ 7; पद्य: पद्यांश से 3 प्रश्न 3×2=6, Central Idea 4 + Figures of Speech) + Vistas 15 (2 लघु 4+4=8, 1 दीर्घ 7)।
• सामान्य अंग्रेज़ी (60 अंक): Reading 15 + Writing 20 (Article 10, Letter 10) + Grammar 25 (10 VSA 20, अनुवाद 5)।
सूचना: इस 160-पेज PDF में Flamingo गद्य 1–8 और पद्य 1–5 के पूर्ण पाठ हैं; पद्य 6 और Vistas 1–8 केवल विषय-सूची में हैं।

📘 हिंदी सारांश — The Last Lesson (अंतिम पाठ)
यह कहानी फ्रांस-प्रशिया युद्ध (1870–71) की पृष्ठभूमि पर आधारित है, जब फ्रांस हार गया और बर्लिन से आदेश आया कि एल्सास (Alsace) व लॉरेन (Lorraine) के स्कूलों में अब केवल जर्मन पढ़ाई जाएगी।
नन्हा फ़्रांज़ (Franz) स्कूल के लिए देर से चला और उसे participles पर M. Hamel से डाँट का डर था। रास्ते में बुलेटिन-बोर्ड के पास लोहार वॉचर (Wachter) ने उससे कहा कि जल्दी मत करो, बहुत समय है। स्कूल पहुँचकर उसने देखा कि सब कुछ रविवार की सुबह जैसा शांत है। M. Hamel ने अपना विशेष हरा कोट, झालरदार कमीज़ और कढ़ाई वाली काली रेशमी टोपी पहनी थी। पिछली बेंचों पर गाँव के बुजुर्ग (बूढ़ा हाउज़र, पूर्व मेयर, पूर्व पोस्टमास्टर) M. Hamel की 40 साल की सेवा का सम्मान करने बैठे थे।
M. Hamel ने बताया कि यह फ़्रेंच का अंतिम पाठ है। उन्होंने सबको पढ़ाई टालने का दोषी ठहराया—छात्रों को, माता-पिता को (जो बच्चों को खेतों/मिलों में भेजते थे), और स्वयं को (जो फूलों में पानी दिलवाने या मछली पकड़ने के लिए छुट्टी देते थे)। उन्होंने कहा: "जब कोई राष्ट्र गुलाम हो जाता है, तो जब तक वह अपनी भाषा से जुड़ा रहता है, मानो उसके पास अपनी जेल की चाबी रहती है।"
12 बजे प्रार्थना (Angelus) और प्रशिया के सैनिकों के तुरही की आवाज़ के साथ उन्होंने ब्लैकबोर्ड पर "Vive La France!" लिखा और विदा कर दिया।

📝 मुख्य शब्दार्थ
• scolding — डाँट-फटकार
• bulletin-board — सूचना पट्ट
• bustle — चहल-पहल / शोरगुल
• unison — एक स्वर में
• grave — गंभीर
• reproach — उलाहना / दोष देना
• enslaved — गुलाम बनाया गया
• choked — गला भर आना`,
    solutionEn: `Q1. What was Franz expected to be prepared with for school that day?
Ans: Franz was expected to be prepared with rules for participles, because M. Hamel had said he would question students on them.

Q2. What did Franz notice that was unusual about the school that day?
Ans: There was no usual bustle, opening/closing of desks, or rapping of the ruler; everything was quiet like a Sunday morning. M. Hamel wore his ceremonial green coat, frilled shirt, and black silk cap, and village elders sat quietly on the back benches.

Q3. What had been put up on the bulletin-board?
Ans: An order from Berlin announcing that only German would be taught in the schools of Alsace and Lorraine from the next day.

Q4. Why did M. Hamel write "Vive La France!" on the blackboard?
Ans: Overwhelmed with grief and patriotism at the end of 40 years of teaching French, he could not speak and expressed his love for his nation and mother tongue by writing "Long Live France!".

Q5. Grammar — Noticing Form (Past Perfect):
"had + V3" denotes an earlier past action completed before another past action (e.g., "M. Hamel had said he would question us on participles.").`,
    solutionHi: `प्रश्न 1. उस दिन फ़्रांज़ से स्कूल में किस विषय की तैयारी की अपेक्षा थी?
उत्तर: फ़्रांज़ से participles के नियमों की तैयारी की अपेक्षा थी।

प्रश्न 2. उस दिन स्कूल में फ़्रांज़ को क्या असामान्य लगा?
उत्तर: रोज़ की तरह शोरगुल या डेस्क खुलने-बंद होने की आवाज़ नहीं थी, सब रविवार की सुबह जैसा शांत था। M. Hamel ने विशेष हरा कोट, झालरदार कमीज़ और काली रेशमी टोपी पहनी थी तथा पिछली बेंचों पर गाँव के बुजुर्ग बैठे थे।

प्रश्न 3. बुलेटिन-बोर्ड पर क्या आदेश लगा था?
उत्तर: बर्लिन से आदेश आया था कि एल्सास और लॉरेन के स्कूलों में अब केवल जर्मन पढ़ाई जाएगी।

प्रश्न 4. M. Hamel ने ब्लैकबोर्ड पर "Vive La France!" क्यों लिखा?
उत्तर: 40 वर्षों की सेवा के बाद अंतिम पाठ में उनका गला भर आया। देशभक्ति और अपनी मातृभाषा के प्रति प्रेम प्रकट करने के लिए उन्होंने "फ़्रांस ज़िंदाबाद!" लिखा।`,
    keyPointsEn: [
      'War: Franco-Prussian War (1870–71); Germany led by Bismarck.',
      'M. Hamel served 40 years at the school in Alsace.',
      'Key quote: "Will they make them sing in German, even the pigeons?"',
      'Word origins: petite (French), kindergarten (German), capital (Latin), democracy (Greek), bazaar (Hindi).',
    ],
    keyPointsHi: [
      'युद्ध: फ्रांस-प्रशिया युद्ध (1870–71); बिस्मार्क का नेतृत्व।',
      'M. Hamel ने एल्सास के स्कूल में 40 वर्ष सेवा की।',
      'प्रमुख वाक्य: अपनी भाषा ही गुलाम लोगों के लिए जेल की चाबी है।',
      'अंतिम संदेश: "Vive La France!" (फ़्रांस ज़िंदाबाद)।',
    ],
    formulaOrRule: 'Past Perfect Tense: Subject + had + V3 (earlier past action)',
    examTipEn: 'Quote M. Hamel’s "key to their prison" line in 7-mark long answers on linguistic chauvinism.',
    examTipHi: '7 अंक वाले दीर्घ उत्तर में भाषा के महत्व पर "key to their prison" उद्धरण अवश्य लिखें।',
    mcqs: [
      {
        id: 'fl_p1_q1',
        questionEn: 'M. Hamel was going to question the students on:',
        questionHi: 'M. Hamel उस दिन छात्रों से किस विषय पर प्रश्न पूछने वाले थे?',
        optionsEn: ['adjectives', 'participles', 'prepositions', 'tenses'],
        optionsHi: ['adjectives', 'participles', 'prepositions', 'tenses'],
        correctIndex: 1,
        explanationEn: 'Franz dreaded going to school because M. Hamel had said he would question them on participles.',
        explanationHi: 'M. Hamel ने participles पर प्रश्न पूछने की बात कही थी।',
      },
      {
        id: 'fl_p1_q2',
        questionEn: 'For how many years had M. Hamel served the school?',
        questionHi: 'M. Hamel ने स्कूल में कितने वर्षों तक सेवा की थी?',
        optionsEn: ['20 years', '30 years', '35 years', '40 years'],
        optionsHi: ['20 वर्ष', '30 वर्ष', '35 वर्ष', '40 वर्ष'],
        correctIndex: 3,
        explanationEn: 'M. Hamel had been teaching faithfully in the same school for forty years.',
        explanationHi: 'M. Hamel ने 40 वर्षों तक उसी स्कूल में पढ़ाया था।',
      },
      {
        id: 'fl_p1_q3',
        questionEn: 'Parents preferred sending children to work on farms or at the:',
        questionHi: 'माता-पिता बच्चों को पैसे कमाने के लिए खेतों के अलावा कहाँ भेजते थे?',
        optionsEn: ['factories', 'shops', 'offices', 'mills'],
        optionsHi: ['फ़ैक्ट्री', 'दुकानें', 'दफ़्तर', 'मिल (mills)'],
        correctIndex: 3,
        explanationEn: 'M. Hamel noted parents preferred putting children to work on a farm or at the mills.',
        explanationHi: 'M. Hamel ने कहा कि माता-पिता बच्चों को खेतों या मिलों में काम करने भेज देते थे।',
      },
      {
        id: 'fl_p1_q4',
        questionEn: 'Holding fast to one’s language is compared to holding the _____ to a prison:',
        questionHi: 'अपनी भाषा को थामे रखना जेल की किस चीज़ को रखने जैसा है?',
        optionsEn: ['lock', 'door', 'key', 'window'],
        optionsHi: ['ताला', 'दरवाज़ा', 'चाबी (key)', 'खिड़की'],
        correctIndex: 2,
        explanationEn: 'M. Hamel declared language is like the "key to their prison" for an enslaved people.',
        explanationHi: 'भाषा को गुलामी की जेल की चाबी (key) बताया गया है।',
      },
    ],
  },
  {
    id: 'flamingo_c12_p2',
    section: 'prose',
    chapterNo: 2,
    title: 'Prose Ch 2: Lost Spring',
    titleHi: 'गद्य पाठ 2: Lost Spring (खोया हुआ वसंत)',
    author: 'Anees Jung (b. 1964)',
    pages: 'Book pp. 26–40 (PDF pp. 27–41)',
    bookNotesEn: `📖 Summary — Stories of Stolen Childhood
Part I: "Sometimes I find a Rupee in the Garbage"
The narrator meets Saheb-e-Alam, a barefoot ragpicker living in Seemapuri (on the periphery of Delhi). Ironically, his name means "Lord of the Universe". His family migrated from Dhaka, Bangladesh in 1971 after storms swept away their homes and fields. Around 10,000 ragpickers live in mud/tin/tarpaulin structures without sewage, drainage, or running water, surviving with ration cards. "For the children garbage is wrapped in wonder; for the elders it is a means of survival."
Saheb eventually takes a job at a tea stall earning ₹800 plus all meals, carrying a heavy steel canister—he loses his carefree look and is "no longer his own master".

Part II: "I want to drive a car"
Mukesh belongs to a family of bangle-makers in Firozabad, the centre of India's glass-blowing industry. Around 20,000 children work illegally in hot, dark glass furnaces, often losing eyesight before adulthood. Mukesh dares to dream of becoming a motor mechanic, unlike his grandmother who accepts bangle-making as "his karam, his destiny". Bangles symbolise an Indian woman's suhaag (auspiciousness in marriage). Two webs trap them: the stigma of caste and a vicious circle of sahukars, middlemen, policemen, keepers of law, bureaucrats, and politicians—preventing them from forming a co-operative.

📝 Glossary & Literary Devices
• periphery — outer edge • bleak — bare/hopeless • perpetual — never-ending • transit homes — temporary shelters • sizzling — burning hot • suhaag — auspiciousness of a married woman
• Irony: "Saheb-e-Alam" (Lord of the Universe) picking rags.
• Hyperbole: "Garbage to them is gold."
• Simile: "Hands move mechanically like the tongs of a machine."`,
    bookNotesHi: `📖 हिंदी सारांश — Lost Spring (खोया हुआ वसंत)
भाग 1: "कभी-कभी मुझे कचरे में एक रुपया मिल जाता है"
लेखिका अनीस जंग की मुलाकात साहेब-ए-आलम (Saheb-e-Alam) से होती है, जो दिल्ली की सीमा पर स्थित सीमापुरी में नंगे पैर कचरा बीनता है। उसके नाम का अर्थ "ब्रह्मांड का स्वामी" है, जो उसकी गरीबी पर एक गहरा व्यंग्य (irony) है। उसका परिवार 1971 में ढाका (बांग्लादेश) से आया था। सीमापुरी में करीब 10,000 कचरा बीनने वाले बिना सीवर, नाली या पानी के रहते हैं। बच्चों के लिए कचरा आश्चर्य में लिपटा है, जबकि बड़ों के लिए वह जीवन-यापन का साधन है। बाद में साहेब एक चाय की दुकान पर ₹800 और भोजन के लिए काम करता है और "अब वह खुद का मालिक नहीं रहता।"

भाग 2: "मैं कार चलाना चाहता हूँ"
मुकेश फ़िरोज़ाबाद (भारत के चूड़ी उद्योग का केंद्र) का रहने वाला है। वहाँ करीब 20,000 बच्चे गर्म व अंधेरी काँच की भट्टियों में काम करते हैं और कम उम्र में आँखों की रोशनी खो बैठते हैं। उसकी दादी इसे "कर्म/भाग्य" मानती है, पर मुकेश मोटर मैकेनिक बनना चाहता है। चूड़ियाँ भारतीय महिला के सुहाग का प्रतीक हैं। ये लोग जाति के बंधन और साहूकारों, बिचौलियों, पुलिस, नौकरशाहों व नेताओं के दुष्चक्र में फँसे हैं।`,
    solutionEn: `Q1. What is Saheb looking for in the garbage dumps? Where is he and where has he come from?
Ans: Saheb looks for "gold" (coins, rupees, or useful items) in garbage dumps. He lives in Seemapuri near Delhi and originally came from Dhaka, Bangladesh.

Q2. Is Saheb happy working at the tea-stall? Explain.
Ans: No. Although he earns ₹800 and all meals, he loses his carefree freedom. The heavy steel canister feels heavier than his own light plastic bag—he is no longer his own master.

Q3. What makes the city of Firozabad famous? Why does Mukesh think differently?
Ans: Firozabad is famous for its glass-blowing and bangles industry. Unlike his family, Mukesh dares to dream of becoming a motor mechanic by walking to a garage to learn.

Q4. Mention the hazards of working in the glass bangles industry.
Ans: High temperatures, dingy cells without air and light, and fine glass dust cause lung diseases and frequent loss of eyesight before adulthood.`,
    solutionHi: `प्रश्न 1. साहेब कचरे के ढेर में क्या ढूँढ़ता है? वह कहाँ का रहने वाला है?
उत्तर: साहेब कचरे में "सोना" (सिक्के, रुपये या उपयोगी वस्तुएँ) ढूँढ़ता है। वह ढाका (बांग्लादेश) से आकर दिल्ली के पास सीमापुरी में रहता है।

प्रश्न 2. क्या साहेब चाय की दुकान पर काम करके खुश है?
उत्तर: नहीं। ₹800 और भोजन मिलने के बावजूद वह अपनी आज़ादी खो चुका है। स्टील का भारी कनस्तर उसके प्लास्टिक बैग से भारी लगता है—वह अब खुद का मालिक नहीं है।

प्रश्न 3. फ़िरोज़ाबाद किसलिए प्रसिद्ध है? काँच उद्योग के खतरे क्या हैं?
उत्तर: फ़िरोज़ाबाद काँच की चूड़ियों के लिए प्रसिद्ध है। अंधेरी व गर्म भट्टियों और काँच की धूल के कारण मजदूरों (विशेषकर ~20,000 बच्चों) की आँखों की रोशनी कम उम्र में चली जाती है।`,
    keyPointsEn: [
      'Seemapuri houses ~10,000 ragpickers from Dhaka (1971).',
      'Saheb’s tea-stall pay: ₹800/month + all meals.',
      'Firozabad: ~20,000 children work in glass furnaces; Mukesh wants to be a motor mechanic.',
    ],
    keyPointsHi: [
      'सीमापुरी में लगभग 10,000 कचरा बीनने वाले रहते हैं (ढाका से 1971 में आए)।',
      'साहेब को चाय की दुकान पर ₹800 व भोजन मिलता था।',
      'फ़िरोज़ाबाद में ~20,000 बच्चे काँच की भट्टियों में काम करते हैं; मुकेश का सपना मोटर मैकेनिक बनना है।',
    ],
    mcqs: [
      {
        id: 'fl_p2_q1',
        questionEn: 'How many ragpickers live in Seemapuri on the periphery of Delhi?',
        questionHi: 'सीमापुरी में लगभग कितने कचरा बीनने वाले रहते हैं?',
        optionsEn: ['10,000', '5,000', '20,000', '1,000'],
        optionsHi: ['10,000', '5,000', '20,000', '1,000'],
        correctIndex: 0,
        explanationEn: 'Anees Jung writes that 10,000 ragpickers live in Seemapuri.',
        explanationHi: 'अनीस जंग के अनुसार सीमापुरी में 10,000 कचरा बीनने वाले रहते हैं।',
      },
      {
        id: 'fl_p2_q2',
        questionEn: 'How much money was Saheb paid at the tea-stall?',
        questionHi: 'चाय की दुकान पर साहेब को प्रति माह कितने रुपये मिलते थे?',
        optionsEn: ['₹400', '₹600', '₹800', '₹1,200'],
        optionsHi: ['₹400', '₹600', '₹800', '₹1,200'],
        correctIndex: 2,
        explanationEn: 'Saheb was paid ₹800 and all his meals.',
        explanationHi: 'साहेब को ₹800 और सभी समय का भोजन मिलता था।',
      },
      {
        id: 'fl_p2_q3',
        questionEn: 'Around how many children work in the glass furnaces of Firozabad?',
        questionHi: 'फ़िरोज़ाबाद की काँच भट्टियों में लगभग कितने बच्चे काम करते हैं?',
        optionsEn: ['10,000', '20,000', '15,000', '30,000'],
        optionsHi: ['10,000', '20,000', '15,000', '30,000'],
        correctIndex: 1,
        explanationEn: 'About 20,000 children work illegally in Firozabad’s hot glass furnaces.',
        explanationHi: 'लगभग 20,000 बच्चे फ़िरोज़ाबाद की गर्म भट्टियों में काम करते हैं।',
      },
      {
        id: 'fl_p2_q4',
        questionEn: 'What does Mukesh dream of becoming?',
        questionHi: 'मुकेश क्या बनने का सपना देखता है?',
        optionsEn: ['bangle maker', 'pilot', 'motor mechanic', 'teacher'],
        optionsHi: ['चूड़ी बनाने वाला', 'पायलट', 'मोटर मैकेनिक', 'शिक्षक'],
        correctIndex: 2,
        explanationEn: 'Mukesh insists on being his own master and wants to become a motor mechanic.',
        explanationHi: 'मुकेश मोटर मैकेनिक बनकर अपना खुद का मालिक बनना चाहता है।',
      },
      {
        id: 'fl_p2_q5',
        questionEn: 'Bangles symbolise an Indian woman’s:',
        questionHi: 'चूड़ियाँ भारतीय महिला के किस चीज़ का प्रतीक हैं?',
        optionsEn: ['suhaag', 'wealth', 'education', 'power'],
        optionsHi: ['सुहाग (suhaag)', 'धन', 'शिक्षा', 'शक्ति'],
        correctIndex: 0,
        explanationEn: 'The elderly woman calls glass bangles auspiciousness in marriage—suhaag.',
        explanationHi: 'पाठ में चूड़ियों को भारतीय नारी के सुहाग का प्रतीक बताया गया है।',
      },
    ],
  },
  {
    id: 'flamingo_c12_p3',
    section: 'prose',
    chapterNo: 3,
    title: 'Prose Ch 3: Deep Water',
    titleHi: 'गद्य पाठ 3: Deep Water (गहरा पानी)',
    author: 'William Douglas (1898–1980)',
    pages: 'Book pp. 41–53 (PDF pp. 42–54)',
    bookNotesEn: `📖 Summary — Overcoming Childhood Fear
This autobiographical excerpt from William Douglas's "Of Men and Mountains" describes how he conquered his deep terror of water.
At age 3 or 4, a wave knocked him down at a California beach and buried him under water—sparking his initial aversion. Later, at age 10 or 11, he decided to learn swimming at the safe Y.M.C.A. pool in Yakima (2–3 ft shallow end, 9 ft deep end), avoiding the treacherous Yakima River.
One day, an 18-year-old "big bruiser" tossed him into the 9-foot deep end shouting, "Hi Skinny!" Douglas planned to hit bottom, spring up like a cork, lie flat, and paddle to the edge. Instead, he sank three times, felt paralysed in dirty yellow water where 9 feet felt like 90 feet, and slipped into oblivion before being rescued.
That terror ruined his fishing, canoeing, and boating across the Cascades, Maine, New Hampshire, Oregon, and Columbia. Finally, one October, he hired an instructor (5 days/week, 1 hour/day). Using a belt, rope, and pulley on an overhead cable, plus breathing drills (exhale underwater, inhale above) and kicking legs, the instructor "built a swimmer" piece by piece by April.
To banish residual fear, Douglas swam 2 miles alone across Lake Wentworth (New Hampshire) from Triggs Island to Stamp Act Island, and crossed Warm Lake where Gilbert Peak echoed his shout of joy. He concludes with FDR's quote: "All we have to fear is fear itself."`,
    bookNotesHi: `📖 हिंदी सारांश — Deep Water (गहरा पानी)
विलियम डगलस की आत्मकथा "Of Men and Mountains" के इस अंश में बताया गया है कि कैसे उन्होंने पानी के प्रति अपने गहरे डर पर विजय पाई।
जब वे 3–4 वर्ष के थे, कैलिफ़ोर्निया के समुद्र तट पर एक बड़ी लहर ने उन्हें गिराकर ढक दिया। इसके बाद 10–11 वर्ष की उम्र में उन्होंने याकिमा (Yakima) के सुरक्षित Y.M.C.A. पूल (उथला सिरा 2–3 फ़ीट, गहरा सिरा 9 फ़ीट) में तैरना सीखने का निश्चय किया। एक दिन 18 वर्ष के हट्टे-कट्टे लड़के ने उन्हें 9 फ़ीट गहरे पानी में फेंक दिया। वे तीन बार नीचे गए—9 फ़ीट उन्हें 90 फ़ीट जैसा लगा और वे बेहोश हो गए।
इस डर ने उनकी मछली पकड़ने और नौकायन की खुशियाँ छीन लीं। आखिरकार एक अक्टूबर में उन्होंने एक प्रशिक्षक (instructor) रखा, जिसने बेल्ट, रस्सी व पुली की मदद से रोज़ 1 घंटा (हफ़्ते में 5 दिन) अभ्यास कराकर अप्रैल तक उन्हें कुशल तैराक बना दिया। बचा हुआ डर मिटाने के लिए वे न्यू हैम्पशायर की Lake Wentworth में अकेले 2 मील तैरे और Warm Lake को भी पार किया। अंत में वे कहते हैं: "All we have to fear is fear itself." (हमें केवल डर से ही डरना है।)`,
    solutionEn: `Q1. What was the "misadventure" William Douglas speaks about?
Ans: When Douglas was 10–11 years old, an 18-year-old boy tossed him into the 9-foot deep end of the Y.M.C.A. pool. He nearly drowned and developed a haunting dread of water.

Q2. How did the instructor "build a swimmer" out of Douglas?
Ans: Starting in October, the instructor trained him 5 days a week, 1 hour daily. He used a belt attached to a rope/pulley overhead, taught him to exhale under water and inhale above, and drilled leg-kicking until April.

Q3. How did Douglas make sure he conquered the old terror?
Ans: He swam alone across Lake Wentworth (2 miles, Triggs Island to Stamp Act Island) and Warm Lake in New Hampshire. When a tiny vestige of terror returned mid-lake, he laughed it off and pushed through.`,
    solutionHi: `प्रश्न 1. डगलस किस "दुर्घटना" (misadventure) की बात करते हैं?
उत्तर: जब वे 10–11 साल के थे, एक 18 वर्षीय लड़के ने उन्हें Y.M.C.A. पूल के 9 फ़ीट गहरे हिस्से में फेंक दिया था।

प्रश्न 2. प्रशिक्षक ने डगलस को तैराक कैसे बनाया?
उत्तर: अक्टूबर से अप्रैल तक हफ़्ते में 5 दिन (1 घंटा/दिन) बेल्ट-रस्सी-पुली के सहारे, पानी के अंदर साँस छोड़ना व बाहर लेना तथा पैर चलाने का अभ्यास कराकर।

प्रश्न 3. डगलस ने डर पर पूर्ण विजय की पुष्टि कैसे की?
उत्तर: Lake Wentworth में 2 मील और Warm Lake में अकेले तैरकर।`,
    keyPointsEn: [
      'First fear: age 3–4 at California beach; Pool incident: age 10–11 at Y.M.C.A., Yakima.',
      'Pool depth: 2–3 ft shallow, 9 ft deep (felt like 90 ft).',
      'Training: October to April (5 days/week, 1 hr/day).',
      'FDR quote: "All we have to fear is fear itself."',
    ],
    keyPointsHi: [
      'पहला डर: 3–4 वर्ष में कैलिफ़ोर्निया तट; पूल घटना: 10–11 वर्ष में Y.M.C.A. पूल (याकिमा)।',
      'पूल गहराई: 2–3 फ़ीट उथला, 9 फ़ीट गहरा (90 फ़ीट जैसा लगा)।',
      'प्रशिक्षण: अक्टूबर से अप्रैल तक।',
    ],
    mcqs: [
      {
        id: 'fl_p3_q1',
        questionEn: 'At which pool did William Douglas decide to learn swimming?',
        questionHi: 'विलियम डगलस ने किस पूल में तैरना सीखने का निर्णय लिया?',
        optionsEn: ['Yakima River', 'Warm Lake', 'Y.M.C.A. pool', 'Lake Wentworth'],
        optionsHi: ['याकिमा नदी', 'वॉर्म लेक', 'Y.M.C.A. पूल', 'लेक वेंटवर्थ'],
        correctIndex: 2,
        explanationEn: 'He chose the Y.M.C.A. pool because it was considered safe.',
        explanationHi: 'उन्होंने सुरक्षित माने जाने वाले Y.M.C.A. पूल को चुना।',
      },
      {
        id: 'fl_p3_q2',
        questionEn: 'Those nine feet deep water seemed like _____ feet to Douglas:',
        questionHi: 'डगलस को 9 फ़ीट गहरा पानी कितने फ़ीट जैसा लगा?',
        optionsEn: ['ninety', 'fifty', 'thirty', 'hundred'],
        optionsHi: ['90 फ़ीट (ninety)', '50 फ़ीट', '30 फ़ीट', '100 फ़ीट'],
        correctIndex: 0,
        explanationEn: 'He wrote: "Those nine feet were more like ninety."',
        explanationHi: 'पाठ के अनुसार वह 9 फ़ीट 90 फ़ीट से अधिक लग रहा था।',
      },
      {
        id: 'fl_p3_q3',
        questionEn: 'In which month did Douglas’s instructor finally finish building a swimmer out of him?',
        questionHi: 'किस महीने तक प्रशिक्षक ने डगलस को पूरा तैराक बना दिया था?',
        optionsEn: ['January', 'February', 'March', 'April'],
        optionsHi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल (April)'],
        correctIndex: 3,
        explanationEn: 'Training began one October and in April the instructor said, "Now you can swim."',
        explanationHi: 'अक्टूबर से शुरू होकर अप्रैल में प्रशिक्षण पूरा हुआ।',
      },
      {
        id: 'fl_p3_q4',
        questionEn: 'According to Roosevelt, all we have to fear is _____ itself:',
        questionHi: 'रूज़वेल्ट के अनुसार हमें केवल किस चीज़ से डरना चाहिए?',
        optionsEn: ['fear', 'water', 'death', 'failure'],
        optionsHi: ['डर (fear)', 'पानी', 'मृत्यु', 'असफलता'],
        correctIndex: 0,
        explanationEn: 'Franklin D. Roosevelt’s famous line: "All we have to fear is fear itself."',
        explanationHi: 'प्रसिद्ध कथन: "All we have to fear is fear itself."',
      },
    ],
  },
  {
    id: 'flamingo_c12_p4',
    section: 'prose',
    chapterNo: 4,
    title: 'Prose Ch 4: The Rattrap',
    titleHi: 'गद्य पाठ 4: The Rattrap (चूहेदानी)',
    author: 'Selma Lagerlöf (1858–1940)',
    pages: 'Book pp. 54–73 (PDF pp. 55–74)',
    bookNotesEn: `📖 Summary — Goodness Awakened by Kindness
Set amidst the iron-ore mines of Sweden (Ramsjö Ironworks) at Christmas, this story explores how a poor vagabond who sells wire rattraps is transformed by compassion.
His philosophical idea: "The whole world is nothing but a big rattrap," offering riches, joys, shelter, and food as baits.
A lonely old crofter welcomes him warmly with porridge, tobacco, and a game of mjölis. Proudly, the crofter shows him 30 kronor (three wrinkled 10-kronor bills) kept in a leather pouch by the window frame—earned from selling his cow's milk. Next morning, the peddler smashes the windowpane and steals the 30 kronor!
Fleeing through the forest, he gets trapped like a rat ("impenetrable prison"). Guided by hammer strokes, he reaches the dark Ramsjö forge. The ironmaster mistakes him for an old regimental comrade, Nils Olof (Captain von Stahle). The peddler declines, so the ironmaster sends his compassionate daughter, Edla Willmansson, with a valet and a big fur coat, assuring him he may leave freely after Christmas Eve.
Next morning, bathed and shaved in daylight, the ironmaster discovers his error and threatens to call the sheriff. The peddler defends himself with his rattrap metaphor. Edla kindly insists he stay for one day of peace. At church, father and daughter learn the crofter was robbed by a rattrap seller! Racing home fearing theft, they find instead a small Christmas gift left for Edla: a little rattrap, the stolen 30 kronor to return to the crofter, and a letter signed "Captain von Stale"—showing Edla's trust elevated him to act honourably.`,
    bookNotesHi: `📖 हिंदी सारांश — The Rattrap (चूहेदानी)
स्वीडन की लौह अयस्क खानों (Ramsjö Ironworks) में क्रिसमस के समय की यह कहानी बताती है कि प्रेम और करुणा से मनुष्य के भीतर की अच्छाई को कैसे जगाया जा सकता है।
एक गरीब फेरीवाला तार की चूहेदानियाँ बेचता था। उसका विचार था कि "यह पूरा संसार एक बड़ी चूहेदानी है"—धन, सुख, भोजन सब चारे (bait) हैं। एक अकेले बूढ़े क्रॉफ्टर (crofter) ने उसे दलिया खिलाया, mjölis ताश खेला और खिड़की के पास चमड़े की थैली में रखे 30 क्रोनर (तीन 10-क्रोनर के नोट) दिखाए। अगली सुबह फेरीवाला वे पैसे चुराकर भाग गया और जंगल में भटक गया।
आखिरकार वह Ramsjö आयरनवर्क्स पहुँचा। मिल मालिक ने अँधेरे में उसे पुराना साथी कैप्टन निल्स ओलोफ समझ लिया। उसके मना करने पर मालिक ने अपनी दयालु बेटी एडला विल्मान्सन (Edla Willmansson) को भेजा। अगली सुबह सच पता चलने पर मिल मालिक नाराज़ हुआ, पर एडला के आग्रह पर वह क्रिसमस के लिए वहीं रहा। जब वे चर्च से लौटे (जहाँ उन्हें चोरी की ख़बर मिली थी), तो उन्हें एडला के लिए एक छोटा चूहेदानी उपहार, लौटाने के लिए 30 क्रोनर और "Captain von Stale" के हस्ताक्षर वाला पत्र मिला।`,
    solutionEn: `Q1. From where did the peddler get the idea of the world being a rattrap?
Ans: While thinking about his wire rattraps, it struck him that the whole world with its lands, cities, riches, and joys acts like a big rattrap setting baits for human beings.

Q2. Why did the peddler accept Edla Willmansson's invitation?
Ans: Unlike her father, Edla spoke warmly, sympathetically, and assured him he would be allowed to leave just as freely as he came. Her kindness made him trust her.

Q3. Why did the peddler sign himself as Captain von Stahle?
Ans: Edla treated him with the dignity and respect of a real captain even after learning the truth. Feeling redeemed and elevated, he signed himself "Captain von Stale" to show he wanted to rise to that honour.`,
    solutionHi: `प्रश्न 1. फेरीवाले को यह विचार कहाँ से आया कि संसार एक चूहेदानी है?
उत्तर: अपनी तार की चूहेदानियों के बारे में सोचते हुए उसे लगा कि दुनिया के धन, सुख, वस्त्र आदि सब चूहेदानी के चारे जैसे हैं जो लोगों को फँसा लेते हैं।

प्रश्न 2. फेरीवाले ने एडला का निमंत्रण क्यों स्वीकार कर लिया?
उत्तर: एडला के विनम्र, स्नेही व्यवहार और इस भरोसे के कारण कि वह क्रिसमस के बाद आज़ादी से जा सकेगा।

प्रश्न 3. उसने पत्र पर "Captain von Stale" के हस्ताक्षर क्यों किए?
उत्तर: एडला ने सच जानने के बाद भी उसे एक सच्चे कैप्टन जैसा सम्मान दिया, जिससे उसके भीतर की अच्छाई जाग उठी।`,
    keyPointsEn: [
      'Crofter’s stolen money: 30 kronor (three 10-kronor bills).',
      'Ironworks name: Ramsjö Ironworks; mistake identity: Nils Olof / Captain von Stahle.',
      'Grammar (Noticing Form): Reflexive pronouns (himself, yourself).',
    ],
    keyPointsHi: [
      'क्रॉफ्टर के चुराए गए पैसे: 30 क्रोनर (तीन 10-क्रोनर के नोट)।',
      'कारखाने का नाम: Ramsjö Ironworks; गलत पहचान: कैप्टन निल्स ओलोफ।',
      'संदेश: दया व विश्वास सबसे बड़े अपराधी को भी बदल सकते हैं।',
    ],
    mcqs: [
      {
        id: 'fl_p4_q1',
        questionEn: 'The peddler made small rattraps of:',
        questionHi: 'फेरीवाला छोटी चूहेदानियाँ किस चीज़ से बनाता था?',
        optionsEn: ['wood', 'wire', 'plastic', 'iron sheets'],
        optionsHi: ['लकड़ी', 'तार (wire)', 'प्लास्टिक', 'लोहे की चादर'],
        correctIndex: 1,
        explanationEn: 'He sold small rattraps of wire begged from stores or big farms.',
        explanationHi: 'वह दुकानों व खेतों से मिले तार (wire) से चूहेदानियाँ बनाता था।',
      },
      {
        id: 'fl_p4_q2',
        questionEn: 'How many kronor did the peddler steal from the crofter?',
        questionHi: 'फेरीवाले ने क्रॉफ्टर के घर से कितने क्रोनर चुराए?',
        optionsEn: ['10 kronor', '20 kronor', '30 kronor', '50 kronor'],
        optionsHi: ['10 क्रोनर', '20 क्रोनर', '30 क्रोनर', '50 क्रोनर'],
        correctIndex: 2,
        explanationEn: 'He stole three wrinkled ten-kronor bills (total 30 kronor).',
        explanationHi: 'उसने तीन 10-क्रोनर के नोट यानी कुल 30 क्रोनर चुराए थे।',
      },
      {
        id: 'fl_p4_q3',
        questionEn: 'What food did the crofter serve the peddler for supper?',
        questionHi: 'क्रॉफ्टर ने रात के खाने में फेरीवाले को क्या खिलाया?',
        optionsEn: ['bread', 'soup', 'porridge', 'rice'],
        optionsHi: ['रोटी', 'सूप', 'दलिया (porridge)', 'चावल'],
        correctIndex: 2,
        explanationEn: 'The crofter put the porridge pot on the fire and gave him supper.',
        explanationHi: 'क्रॉफ्टर ने दलिया (porridge) पकाकर उसे खिलाया।',
      },
      {
        id: 'fl_p4_q4',
        questionEn: 'Who insisted that the peddler stay for Christmas despite the ironmaster’s anger?',
        questionHi: 'मिल मालिक के नाराज़ होने पर भी किसने फेरीवाले को क्रिसमस पर रोका?',
        optionsEn: ['the valet', 'Edla Willmansson', 'the crofter', 'the blacksmith'],
        optionsHi: ['नौकर', 'एडला विल्मान्सन', 'क्रॉफ्टर', 'लोहार'],
        correctIndex: 1,
        explanationEn: 'Edla Willmansson interceded kindly so the wanderer could enjoy one day of peace.',
        explanationHi: 'एडला विल्मान्सन की दयालुता ने उसे क्रिसमस पर ठहरने दिया।',
      },
    ],
  },
  {
    id: 'flamingo_c12_p5',
    section: 'prose',
    chapterNo: 5,
    title: 'Prose Ch 5: Indigo',
    titleHi: 'गद्य पाठ 5: Indigo (नील)',
    author: 'Louis Fischer (1896–1970)',
    pages: 'Book pp. 74–90 (PDF pp. 75–91)',
    bookNotesEn: `📖 Summary — Champaran & First Triumph of Civil Disobedience
Excerpted from Louis Fischer's "The Life of Mahatma Gandhi". At the December 1916 Lucknow session of the Indian National Congress (2,301 delegates), a poor resolute sharecropper from Champaran, Rajkumar Shukla, begged Gandhi to visit his district.
On 15 April 1917, Gandhi arrived at Muzaffarpur (welcomed by Prof. J.B. Kripalani and students; stayed at govt teacher Prof. Malkani's house). Under the old sharecropping agreement, peasants planted 3/20ths (15%) of their land with indigo and surrendered the entire harvest as rent. When Germany developed synthetic indigo, British landlords demanded compensation to release peasants from the contract.
At Motihari (capital of Champaran), Gandhi was ordered to quit Champaran. He signed the receipt writing he would disobey. Summoned to court, thousands of peasants demonstrated spontaneously—the "beginning of their liberation from fear of the British." Gandhi pleaded guilty citing a "conflict of duties". Prominent lawyers (Rajendra Prasad, Brij Kishor Babu, Maulana Mazharul Huq) pledged to follow him to jail, prompting Gandhi to exclaim: "The battle of Champaran is won." The Lt.-Governor dropped the case—the first triumph of Civil Disobedience in modern India.
After four interviews with Lt.-Gov Sir Edward Gait in June, an official inquiry collected 10,000 depositions. Expecting a 50% demand, landlords offered 25% refund—Gandhi instantly agreed because breaking their prestige mattered more than money.
Social uplift: Gandhi opened 6 village primary schools (Mahadev Desai, Narhari Parikh, Devadas, Kasturbai taught hygiene); a doctor volunteered 6 months using castor oil, quinine, and sulphur ointment. Gandhi refused help from English pacifist Charles Freer Andrews to teach Indians self-reliance.`,
    bookNotesHi: `📖 हिंदी सारांश — Indigo (नील / चंपारण सत्याग्रह)
लुई फ़िशर की पुस्तक "The Life of Mahatma Gandhi" से लिया गया यह पाठ आधुनिक भारत में सविनय अवज्ञा (Civil Disobedience) की पहली जीत बताता है।
दिसंबर 1916 में लखनऊ के कांग्रेस अधिवेशन (2,301 प्रतिनिधि) में चंपारण के एक दृढ़निश्चयी किसान राजकुमार शुक्ला ने गांधीजी को आमंत्रित किया। 15 अप्रैल 1917 को गांधीजी मुज़फ़्फ़रपुर पहुँचे (प्रो. जे.बी. कृपलानी ने स्वागत किया, प्रो. मलकानी के घर रुके)। तिनकठिया प्रथा के तहत किसानों को 3/20 (15%) भूमि पर नील उगाकर लगान के रूप में देना पड़ता था। जर्मनी में कृत्रिम नील (synthetic indigo) बनने पर ज़मींदारों ने मुक्ति के बदले मुआवज़ा माँगा।
मोतिहारी में गांधीजी को चंपारण छोड़ने का आदेश दिया गया, जिसे उन्होंने मानने से इनकार किया। कोर्ट के बाहर हज़ारों किसानों का प्रदर्शन ब्रिटिश डर से मुक्ति की शुरुआत थी। वकीलों (राजेंद्र प्रसाद आदि) ने जेल साथ जाने का संकल्प लिया। लेफ़्टिनेंट गवर्नर सर एडवर्ड गेट ने केस हटा दिया। जाँच आयोग (10,000 गवाहियाँ) के बाद ज़मींदार 25% वापसी को तैयार हुए और गांधीजी ने तुरंत सहमति दी क्योंकि पैसों से अधिक उनकी प्रतिष्ठा टूटना महत्वपूर्ण था। गांधीजी ने 6 प्राथमिक स्कूल खुलवाए, तीन दवाइयों (कैस्टर ऑयल, कुनैन, सल्फ़र ऑइंटमेंट) से इलाज कराया और अंग्रेज़ pacifist चार्ल्स फ़्रीयर एंड्रयूज़ की मदद न लेकर आत्मनिर्भरता का पाठ पढ़ाया।`,
    solutionEn: `Q1. Why is Rajkumar Shukla described as being "resolute"?
Ans: Though poor and illiterate, he followed Gandhi from Lucknow to Cawnpore, Ahmedabad, and Calcutta for weeks until Gandhi agreed to fix a date and accompany him to Champaran.

Q2. Why did Gandhi agree to a settlement of 25 per cent refund?
Ans: Gandhi explained that the amount of money mattered less than the fact that landlords were forced to surrender part of their money and, with it, part of their prestige.

Q3. Why did Gandhi oppose taking help from Charles Freer Andrews?
Ans: He told the lawyers that leaning on an Englishman would show weakness of heart; the cause was just and Indians had to rely on themselves (self-reliance).`,
    solutionHi: `प्रश्न 1. राजकुमार शुक्ला को "दृढ़निश्चयी" (resolute) क्यों कहा गया है?
उत्तर: क्योंकि वे लखनऊ से कानपुर, अहमदाबाद और कलकत्ता तक गांधीजी के पीछे जाते रहे और तारीख़ तय करवाकर ही माने।

प्रश्न 2. गांधीजी 25% वापसी पर क्यों मान गए?
उत्तर: क्योंकि धन की मात्रा से अधिक यह महत्वपूर्ण था कि अंग्रेज़ ज़मींदारों को झुकना पड़ा और उनकी प्रतिष्ठा टूट गई।

प्रश्न 3. गांधीजी ने चार्ल्स फ़्रीयर एंड्रयूज़ की मदद क्यों नहीं ली?
उत्तर: ताकि भारतीय वकील आत्मनिर्भरता (self-reliance) का पाठ सीखें।`,
    keyPointsEn: [
      'Lucknow Congress Dec 1916: 2,301 delegates; Champaran sharecropping: 3/20ths (15%) indigo.',
      'Inquiry commission: 10,000 depositions; refund agreed: 25%.',
      'Social uplift: 6 schools; medicines: castor oil, quinine, sulphur ointment.',
    ],
    keyPointsHi: [
      'लखनऊ अधिवेशन (दिसंबर 1916): 2,301 प्रतिनिधि; चंपारण नियम: 3/20 (15%) भूमि पर नील।',
      '10,000 किसानों के बयान दर्ज हुए; 25% राशि वापसी पर समझौता।',
      '6 गाँवों में प्राथमिक स्कूल; 3 दवाएँ: कैस्टर ऑयल, कुनैन, सल्फ़र ऑइंटमेंट।',
    ],
    mcqs: [
      {
        id: 'fl_p5_q1',
        questionEn: 'How many delegates attended the 1916 Lucknow session of the Indian National Congress?',
        questionHi: '1916 के लखनऊ कांग्रेस अधिवेशन में कितने प्रतिनिधि शामिल हुए थे?',
        optionsEn: ['1,200', '2,301', '1,850', '3,000'],
        optionsHi: ['1,200', '2,301', '1,850', '3,000'],
        correctIndex: 1,
        explanationEn: 'Louis Fischer notes there were 2,301 delegates and many visitors at Lucknow.',
        explanationHi: 'पाठ में 2,301 प्रतिनिधियों की उपस्थिति का उल्लेख है।',
      },
      {
        id: 'fl_p5_q2',
        questionEn: 'Which country had developed synthetic indigo?',
        questionHi: 'कृत्रिम नील (synthetic indigo) किस देश ने विकसित किया था?',
        optionsEn: ['Britain', 'France', 'Germany', 'Japan'],
        optionsHi: ['ब्रिटेन', 'फ़्रांस', 'जर्मनी (Germany)', 'जापान'],
        correctIndex: 2,
        explanationEn: 'Germany developed synthetic indigo, ending demand for natural indigo.',
        explanationHi: 'जर्मनी ने कृत्रिम नील विकसित कर लिया था।',
      },
      {
        id: 'fl_p5_q3',
        questionEn: 'What percentage refund did Gandhi finally accept from the landlords?',
        questionHi: 'गांधीजी ने अंततः ज़मींदारों से कितने प्रतिशत वापसी स्वीकार की?',
        optionsEn: ['25%', '50%', '15%', '75%'],
        optionsHi: ['25%', '50%', '15%', '75%'],
        correctIndex: 0,
        explanationEn: 'Gandhi immediately agreed to the 25% refund offer to break the deadlock.',
        explanationHi: 'गांधीजी ने ज़मींदारों द्वारा प्रस्तावित 25% वापसी तुरंत स्वीकार की।',
      },
      {
        id: 'fl_p5_q4',
        questionEn: 'How many primary schools were opened in Champaran villages?',
        questionHi: 'चंपारण के गाँवों में कितने प्राथमिक स्कूल खोले गए?',
        optionsEn: ['three', 'four', 'five', 'six'],
        optionsHi: ['तीन', 'चार', 'पाँच', 'छह (six)'],
        correctIndex: 3,
        explanationEn: 'Primary schools were opened in six villages in Champaran.',
        explanationHi: 'चंपारण के छह गाँवों में प्राथमिक स्कूल खोले गए।',
      },
    ],
  },
  {
    id: 'flamingo_c12_p6',
    section: 'prose',
    chapterNo: 6,
    title: 'Prose Ch 6: Poets and Pancakes',
    titleHi: 'गद्य पाठ 6: Poets and Pancakes (कवि और पैनकेक)',
    author: 'Asokamitran (b. 1931)',
    pages: 'Book pp. 91–107 (PDF pp. 92–108)',
    bookNotesEn: `📖 Summary — Life Inside Gemini Studios, Chennai
Excerpted from Asokamitran's "My Years with Boss" about Gemini Studios (founded in 1940 in Chennai by S.S. Vasan, editor of Tamil weekly Ananda Vikatan). The author's job was cutting newspaper clippings in a cubicle with French windows.
• Pancake: The brand name of make-up material bought in truckloads (used by Greta Garbo, Miss Gohar, Vyjayantimala). The make-up department—believed to be Robert Clive's old stables—was a model of national integration: headed first by a Bengali, succeeded by a Maharashtrian, assisted by Dharwar Kannadiga, Andhra, Madras Indian Christian, Anglo-Burmese, and local Tamils. Only 5% of shooting happened outdoors. A frustrated 40-year-old "Office Boy" applied paint to crowd players.
• Kothamangalam Subbu (No. 2 at Gemini Studios): Loyal, cheerful even after flops, bursting with 14+ creative ideas on demand, author of folk-story poems and the novel "Thillana Mohanambal", deeply resented by the office boy.
• Legal Adviser (Story Dept): Wore pants, tie, and coat unlike others' khadi dhoti; unwittingly ended a temperamental actress's career by recording her outburst; lost his job when the Story Department closed.
• MRA & Stephen Spender: Frank Buchman's Moral Re-Armament (MRA) army (~200 people, 20 nationalities) visited in 1952 and performed "Jotham Valley" and "The Forgotten Factor". Later, a tall serious Englishman gave a baffling speech. Years later, Asokamitran spotted "The Encounter" contest in The Hindu and bought a 50-paise copy of "The God That Failed" (50th Anniversary of Russian Revolution)—discovering the mystery visitor was English poet Stephen Spender!`,
    bookNotesHi: `📖 हिंदी सारांश — Poets and Pancakes (कवि और पैनकेक)
अशोकमित्रन की पुस्तक "My Years with Boss" का यह अंश चेन्नई स्थित जेमिनी स्टूडियो (1940 में S.S. Vasan द्वारा स्थापित) की कहानी कहता है।
• Pancake: यह मेकअप सामग्री का ब्रांड नाम था जिसे ट्रक भरकर खरीदा जाता था। मेकअप विभाग (जिसे रॉबर्ट क्लाइव का अस्तबल माना जाता था) राष्ट्रीय एकता का अद्भुत उदाहरण था—पहले बंगाली प्रमुख, फिर महाराष्ट्रीयन, और कन्नड़, आंध्र, मद्रास ईसाई, एंग्लो-बर्मी व तमिल सहायक। केवल 5% शूटिंग बाहर होती थी।
• कोथमंगलम सुब्बू (स्टूडियो में नंबर 2): बेहद वफ़ादार, हमेशा प्रसन्न, 14+ रचनात्मक सुझाव देने वाले और "Thillana Mohanambal" के लेखक।
• कानूनी सलाहकार: दूसरों की खादी धोती के बजाय पैंट-टाई-कोट पहनते थे। उन्होंने एक अभिनेत्री के गुस्से को रिकॉर्ड कर उसका करियर अनजाने में समाप्त कर दिया।
• MRA और स्टीफ़न स्पेंडर: 1952 में फ्रैंक बुकमैन की MRA टीम (~200 लोग, 20 देश) ने "Jotham Valley" व "The Forgotten Factor" नाटक दिखाए। कई साल बाद एक अंग्रेज़ कवि के दौरे का रहस्य तब खुला जब लेखक ने 50 पैसे की पुस्तक "The God That Failed" खरीदी—वह कवि स्टीफ़न स्पेंडर (संपादक: The Encounter) थे।`,
    solutionEn: `Q1. What was "Pancake" and why was the make-up department a symbol of national integration?
Ans: Pancake was the brand name of make-up material bought by Gemini Studios. Its staff came from across India—a Bengali, Maharashtrian, Dharwar Kannadiga, Andhra, Madras Indian Christian, Anglo-Burmese, and Tamils—working together harmoniously.

Q2. Why was Kothamangalam Subbu considered No. 2 at Gemini Studios?
Ans: He was fiercely loyal to Boss (S.S. Vasan), remained cheerful even after failures, gave instant creative alternatives for film scenes, and wrote poetry and the novel Thillana Mohanambal.

Q3. How did the author solve the mystery of the English visitor?
Ans: Seeing a short story contest notice for the British periodical "The Encounter" in The Hindu, he visited the British Council Library and saw editor Stephen Spender's name; later he bought "The God That Failed" for 50 paise containing Spender's essay.`,
    solutionHi: `प्रश्न 1. "Pancake" क्या था और मेकअप विभाग राष्ट्रीय एकता का प्रतीक क्यों था?
उत्तर: Pancake मेकअप सामग्री का ब्रांड नाम था। मेकअप विभाग में बंगाल, महाराष्ट्र, कर्नाटक, आंध्र, तमिलनाडु आदि विभिन्न प्रांतों व समुदायों के लोग एक साथ काम करते थे।

प्रश्न 2. लेखक ने अंग्रेज़ अतिथि कवि का रहस्य कैसे सुलझाया?
उत्तर: The Hindu में "The Encounter" पत्रिका का नाम देखकर ब्रिटिश काउंसिल लाइब्रेरी से पता चला कि उसके संपादक स्टीफ़न स्पेंडर हैं; फिर 50 पैसे की पुस्तक "The God That Failed" से पुष्टि हो गई।`,
    keyPointsEn: [
      'Gemini Studios founded in 1940 by S.S. Vasan; only 5% outdoor shooting.',
      'MRA army (~200 people, 20 nationalities) visited in 1952.',
      '"The God That Failed" cost 50 paise; revealed mystery visitor was Stephen Spender.',
    ],
    keyPointsHi: [
      'जेमिनी स्टूडियो: 1940 में S.S. Vasan द्वारा स्थापित; केवल 5% शूटिंग बाहर।',
      '1952 में MRA समूह (~200 सदस्य) चेन्नई आया।',
      '50 पैसे की पुस्तक "The God That Failed" से स्टीफ़न स्पेंडर का रहस्य खुला।',
    ],
    mcqs: [
      {
        id: 'fl_p6_q1',
        questionEn: 'What was "Pancake" at Gemini Studios?',
        questionHi: 'जेमिनी स्टूडियो में "Pancake" क्या था?',
        optionsEn: ['make-up material', 'breakfast food', 'camera lens', 'film reel'],
        optionsHi: ['मेकअप सामग्री', 'नाश्ते का व्यंजन', 'कैमरा लेंस', 'फ़िल्म रील'],
        correctIndex: 0,
        explanationEn: 'Pancake was the brand name of the make-up material used heavily at Gemini Studios.',
        explanationHi: 'Pancake मेकअप सामग्री का ब्रांड नाम था।',
      },
      {
        id: 'fl_p6_q2',
        questionEn: 'In which year did Frank Buchman’s MRA army visit Madras?',
        questionHi: 'फ़्रैंक बुकमैन की MRA सेना किस वर्ष मद्रास आई थी?',
        optionsEn: ['1948', '1952', '1955', '1960'],
        optionsHi: ['1948', '1952', '1955', '1960'],
        correctIndex: 1,
        explanationEn: 'The Moral Re-Armament army visited Madras sometime in 1952.',
        explanationHi: 'MRA समूह 1952 में मद्रास आया था।',
      },
      {
        id: 'fl_p6_q3',
        questionEn: 'What was the name of the periodical edited by Stephen Spender?',
        questionHi: 'स्टीफ़न स्पेंडर द्वारा संपादित पत्रिका का नाम क्या था?',
        optionsEn: ['The Encounter', 'Ananda Vikatan', 'The Hindu', 'The God That Failed'],
        optionsHi: ['The Encounter', 'Ananda Vikatan', 'The Hindu', 'The God That Failed'],
        correctIndex: 0,
        explanationEn: 'Asokamitran discovered Stephen Spender was the editor of "The Encounter".',
        explanationHi: 'स्टीफ़न स्पेंडर "The Encounter" के संपादक थे।',
      },
      {
        id: 'fl_p6_q4',
        questionEn: 'For how much did Asokamitran buy "The God That Failed"?',
        questionHi: 'अशोकमित्रन ने "The God That Failed" कितने पैसे में खरीदी?',
        optionsEn: ['25 paise', '50 paise', '1 rupee', '2 rupees'],
        optionsHi: ['25 पैसे', '50 पैसे', '1 रुपया', '2 रुपये'],
        correctIndex: 1,
        explanationEn: 'He bought the low-priced student edition for fifty paise.',
        explanationHi: 'उन्होंने वह पुस्तक पचास पैसे में खरीदी थी।',
      },
    ],
  },
  {
    id: 'flamingo_c12_p7',
    section: 'prose',
    chapterNo: 7,
    title: 'Prose Ch 7: The Interview',
    titleHi: 'गद्य पाठ 7: The Interview (साक्षात्कार)',
    author: 'Christopher Silvester & Umberto Eco',
    pages: 'Book pp. 108–121 (PDF pp. 109–122)',
    bookNotesEn: `📖 Summary — Two Perspectives on the Interview
Part I — Christopher Silvester (from Penguin Book of Interviews)
Invented around 130 years ago, the interview has become a "supremely serviceable medium of communication." Yet celebrities often view it as an intrusion:
• V.S. Naipaul: feels people lose a part of themselves.
• Lewis Carroll: had "a just horror of the interviewer."
• Rudyard Kipling (Caroline's diary, 14 October 1892): called it "immoral! It is a crime... an assault" (though he himself assaulted Mark Twain with an interview).
• H.G. Wells (1894): called it an "ordeal" (later interviewed Joseph Stalin).
• Saul Bellow: felt interviews were "like thumbprints on his windpipe."
• Denis Brian: notes interviewers hold "unprecedented power and influence."

Part II — Umberto Eco (Interviewed by Mukund Padmanabhan, The Hindu)
Eco (University of Bologna, Italy) is a professor of semiotics who wrote the famous novel "The Name of the Rose" (1980, sold 10–15 million copies). Calling himself "a professor who writes novels on Sundays," he explains his secret of working in empty spaces called "interstices" (saying if empty spaces were removed, the universe would shrink to the size of his fist!). At age 22 he discovered how to write scholarly work in a playful, narrative style. He wrote only 5 novels alongside 40+ non-fiction works; his US publisher expected 3,000 copies, yet it sold 2–3 million—Eco calls its success a "mystery."`,
    bookNotesHi: `📖 हिंदी सारांश — The Interview (साक्षात्कार)
भाग 1 (क्रिस्टोफ़र सिल्वेस्टर): लगभग 130 वर्ष पूर्व शुरू हुआ साक्षात्कार आज संचार का अत्यंत उपयोगी माध्यम है। परंतु कई लेखक इसे निजी जीवन में दखल मानते हैं—वी.एस. नायपॉल (अपनी आत्मा/हिस्से का खोना), लुईस कैरोल (साक्षात्कार से भय), रुडयार्ड किपलिंग (14 अक्टूबर 1892 की डायरी में इसे "अपराध और हमला" कहा), एच.जी. वेल्स (कठिन परीक्षा / ordeal), और सॉल बेलो (गले पर अंगूठे के निशान जैसा)। डेनिस ब्रायन के अनुसार आज साक्षात्कारकर्ता के पास अभूतपूर्व शक्ति है।

भाग 2 (उम्बर्टो इको — मुकुंद पद्मनाभन, The Hindu द्वारा): इटली के बोलोग्ना विश्वविद्यालय के प्रोफ़ेसर उम्बर्टो इको कहते हैं: "मैं एक प्रोफ़ेसर हूँ जो रविवार को उपन्यास लिखता हूँ।" वे खाली समय (interstices) में काम करते हैं। उनका प्रसिद्ध उपन्यास "The Name of the Rose" (1980) की 1–1.5 करोड़ प्रतियाँ बिकीं। अमेरिकी प्रकाशक को मात्र 3,000 प्रतियों की उम्मीद थी, पर वहाँ 20–30 लाख बिकीं—इको इसकी सफलता को एक "रहस्य" (mystery) कहते हैं।`,
    solutionEn: `Q1. Why do some celebrity writers despise being interviewed?
Ans: They consider it an unwarranted intrusion into their private lives that diminishes them—Kipling called it a crime/assault, Saul Bellow compared it to thumbprints on his windpipe, and Naipaul felt wounded.

Q2. What are "interstices" according to Umberto Eco?
Ans: Empty spaces or small gaps between scheduled activities (e.g., waiting for an elevator). Eco productively uses these brief intervals to write articles and books.

Q3. Why was the success of "The Name of the Rose" a mystery to Eco?
Ans: It was a serious novel combining detective fiction, metaphysics, theology, and medieval history—not easy reading—yet it sold 10–15 million copies worldwide (2–3 million in the US alone).`,
    solutionHi: `प्रश्न 1. कुछ प्रसिद्ध लेखक साक्षात्कार से क्यों बचते हैं?
उत्तर: वे इसे अपने निजी जीवन में अवांछित हस्तक्षेप और आत्मसम्मान पर चोट मानते हैं।

प्रश्न 2. उम्बर्टो इको के अनुसार "interstices" क्या हैं?
उत्तर: दो कामों के बीच के खाली समय के छोटे अंतराल, जिनका उपयोग कर वे इतना लेखन करते हैं।

प्रश्न 3. "The Name of the Rose" की सफलता को रहस्य क्यों कहा गया है?
उत्तर: क्योंकि यह एक गंभीर, दार्शनिक और मध्यकालीन इतिहास आधारित उपन्यास था, फिर भी 10–15 मिलियन प्रतियाँ बिकीं।`,
    keyPointsEn: [
      'Caroline Kipling’s diary date: 14 October 1892 (Note: textbook MCQ has a typo printing 1982; actual date on p. 109 is 1892).',
      'Umberto Eco taught at University of Bologna, Italy; learned narrative style at age 22.',
      'The Name of the Rose: 10–15 million copies sold; US publisher expected only 3,000.',
    ],
    keyPointsHi: [
      'कैरोलिन किपलिंग की डायरी की वास्तविक तिथि: 14 अक्टूबर 1892।',
      'उम्बर्टो इको: इटली (बोलोग्ना विवि); 22 वर्ष की उम्र में कहानी शैली सीखी।',
      'उपन्यास: The Name of the Rose (10–15 मिलियन प्रतियाँ बिकीं)।',
    ],
    mcqs: [
      {
        id: 'fl_p7_q1',
        questionEn: 'Who compared interviews to "thumbprints on his windpipe"?',
        questionHi: 'किस लेखक ने साक्षात्कार को "गले पर अंगूठे के निशान" जैसा बताया?',
        optionsEn: ['V.S. Naipaul', 'H.G. Wells', 'Lewis Carroll', 'Saul Bellow'],
        optionsHi: ['वी.एस. नायपॉल', 'एच.जी. वेल्स', 'लुईस कैरोल', 'सॉल बेलो (Saul Bellow)'],
        correctIndex: 3,
        explanationEn: 'Saul Bellow described interviews as feeling like thumbprints on his windpipe.',
        explanationHi: 'सॉल बेलो ने ऐसा कहा था।',
      },
      {
        id: 'fl_p7_q2',
        questionEn: 'In which year did Caroline Kipling record Rudyard Kipling’s attack on interviews?',
        questionHi: 'कैरोलिन किपलिंग ने रुडयार्ड किपलिंग का बयान किस वर्ष की डायरी में दर्ज किया?',
        optionsEn: ['1892', '1894', '1920', '1982'],
        optionsHi: ['1892', '1894', '1920', '1982'],
        correctIndex: 0,
        explanationEn: 'The text on book page 109 clearly records the diary entry date as 14 October 1892.',
        explanationHi: 'पुस्तक के पृष्ठ 109 पर वास्तविक तिथि 14 अक्टूबर 1892 दर्ज है।',
      },
      {
        id: 'fl_p7_q3',
        questionEn: 'To what size did Umberto Eco say the universe would shrink if empty spaces were removed?',
        questionHi: 'खाली स्थान हटाने पर ब्रह्मांड किसके आकार का रह जाएगा (उम्बर्टो इको)?',
        optionsEn: ['a football', 'his fist', 'a coin', 'an apple'],
        optionsHi: ['फ़ुटबॉल', 'उनकी मुट्ठी (fist)', 'सिक्का', 'सेब'],
        correctIndex: 1,
        explanationEn: 'Eco said the universe would become as big as his fist.',
        explanationHi: 'इको ने कहा था कि वह उनकी मुट्ठी के बराबर रह जाएगा।',
      },
      {
        id: 'fl_p7_q4',
        questionEn: 'How many copies did the American publisher initially expect "The Name of the Rose" to sell?',
        questionHi: 'अमेरिकी प्रकाशक को "The Name of the Rose" की कितनी प्रतियाँ बिकने की उम्मीद थी?',
        optionsEn: ['300', '3,000', '30,000', '3,00,000'],
        optionsHi: ['300', '3,000', '30,000', '3,00,000'],
        correctIndex: 1,
        explanationEn: 'The American publisher did not expect to sell more than 3,000 copies.',
        explanationHi: 'प्रकाशक को 3,000 से अधिक प्रतियों की उम्मीद नहीं थी।',
      },
    ],
  },
  {
    id: 'flamingo_c12_p8',
    section: 'prose',
    chapterNo: 8,
    title: 'Prose Ch 8: Going Places',
    titleHi: 'गद्य पाठ 8: Going Places (सपनों की उड़ान)',
    author: 'A. R. Barton',
    pages: 'Book pp. 122–138 (PDF pp. 123–139)',
    bookNotesEn: `📖 Summary — Teenage Daydreams vs Working-Class Reality
Sophie ("Soaf") is an imaginative schoolgirl living in a modest working-class home. While her practical friend Jansie knows both are earmarked for the biscuit factory after school, Sophie dreams of owning a boutique like Mary Quant, or becoming an actress or fashion designer. Her little brother Derek mocks her: "She thinks money grows on trees."
Sophie envies the quiet mystery of her elder brother Geoff (three years out of school, an apprentice mechanic tinkering with a motorcycle) and longs to ride behind him into the wider world.
To impress Geoff, Sophie invents a story that she met the young Irish football prodigy Danny Casey (plays for United, green eyes, shy smile) at Royce's window in the arcade—claiming neither had a pen for an autograph, and that he promised to meet her next week! On Saturday, the family makes its "weekly pilgrimage" to watch United win 2–0, with Casey scoring the second goal. Jansie learns the rumour from Geoff via Frank, panicking Sophie (who only keeps the secret date to herself).
After dark, Sophie waits alone on a bench beneath a solitary elm by the canal. As minutes pass, she feels the weight of resignation—realising Danny will never come—yet she still clings gently to her dream on the walk home.

📝 Grammar & Colloquial Words
• Present Participle (V-ing without helping verb) shows simultaneous actions (e.g., "crouching down, turning his head").
• chuffed — very pleased • nosey — inquisitive • gawky — awkward`,
    bookNotesHi: `📖 हिंदी सारांश — Going Places
सोफ़ी ("Soaf") एक कल्पनाशील किशोरी है जो बुटीक खोलने, अभिनेत्री या फ़ैशन डिज़ाइनर बनने के सपने देखती है, जबकि उसकी व्यावहारिक सहेली जेंसी (Jansie) जानती है कि उन्हें बिस्कुट फ़ैक्ट्री में काम करना होगा। उसका बड़ा भाई जेफ़ (Geoff) शांत स्वभाव का अपरेंटिस मैकेनिक है।
जेफ़ को प्रभावित करने के लिए सोफ़ी एक कहानी गढ़ती है कि वह आर्केड में आयरिश फ़ुटबॉल स्टार डैनी केसी (Danny Casey — हरी आँखें, United टीम) से मिली और अगले सप्ताह उससे फिर मिलने वाली है। शनिवार को परिवार मैच देखने जाता है जहाँ United 2–0 से जीतती है (दूसरा गोल केसी करता है)। बाद में अंधेरे में सोफ़ी नहर के किनारे एल्म के पेड़ के नीचे इंतज़ार करती है और धीरे-धीरे सच्चाई स्वीकार कर लेती है—किंतु फिर भी अपने सपनों में जीना नहीं छोड़ती।`,
    solutionEn: `Q1. Where was it most likely that the two girls would find work after school?
Ans: Both Sophie and Jansie were realistically earmarked for the biscuit factory.

Q2. Why was Sophie jealous of Geoff's silence?
Ans: When Geoff wasn't speaking, Sophie imagined he was away in fascinating unknown places and wished she could enter the silent world of his mind.

Q3. Did Sophie really meet Danny Casey?
Ans: No. It was a product of her vivid teenage fantasy and hero-worship; she never received an autograph and waited alone at the canal bench.`,
    solutionHi: `प्रश्न 1. स्कूल के बाद दोनों लड़कियों के कहाँ काम करने की सबसे अधिक संभावना थी?
उत्तर: बिस्कुट फ़ैक्ट्री (biscuit factory) में।

प्रश्न 2. सोफ़ी को जेफ़ की ख़ामोशी से ईर्ष्या क्यों होती थी?
उत्तर: क्योंकि उसे लगता था कि चुप रहने पर जेफ़ किसी अनजानी, रोमांचक दुनिया में होता है।

प्रश्न 3. क्या सोफ़ी सच में डैनी केसी से मिली थी?
उत्तर: नहीं, यह उसकी कल्पना मात्र थी।`,
    keyPointsEn: [
      'Sophie’s dream: boutique like Mary Quant; Realistic destination: biscuit factory.',
      'Danny Casey: Irish football prodigy for United (green eyes); scored 2nd goal in 2–0 win.',
      'Waiting spot: wooden bench beneath a solitary elm by the canal.',
    ],
    keyPointsHi: [
      'सोफ़ी का सपना: बुटीक / फ़ैशन डिज़ाइनर; वास्तविकता: बिस्कुट फ़ैक्ट्री।',
      'डैनी केसी: United टीम के आयरिश फ़ुटबॉलर (हरी आँखें); 2–0 जीत में दूसरा गोल।',
    ],
    mcqs: [
      {
        id: 'fl_p8_q1',
        questionEn: 'What did Sophie want to open when she grew up?',
        questionHi: 'बड़े होकर सोफ़ी क्या खोलना चाहती थी?',
        optionsEn: ['a bakery', 'a boutique', 'a school', 'a café'],
        optionsHi: ['बेकरी', 'बुटीक (boutique)', 'स्कूल', 'कैफ़े'],
        correctIndex: 1,
        explanationEn: 'Sophie dreamed of having the most amazing boutique the city had ever seen.',
        explanationHi: 'सोफ़ी शहर का सबसे शानदार बुटीक खोलना चाहती थी।',
      },
      {
        id: 'fl_p8_q2',
        questionEn: 'For which team did Danny Casey play?',
        questionHi: 'डैनी केसी किस फ़ुटबॉल टीम के लिए खेलते थे?',
        optionsEn: ['Arsenal', 'Liverpool', 'Chelsea', 'United'],
        optionsHi: ['आर्सेनल', 'लिवरपूल', 'चेल्सी', 'United'],
        correctIndex: 3,
        explanationEn: 'Danny Casey was the Irish prodigy playing for United.',
        explanationHi: 'डैनी केसी United टीम के लिए खेलते थे।',
      },
      {
        id: 'fl_p8_q3',
        questionEn: 'Where did Sophie’s father go to celebrate United’s win?',
        questionHi: 'United की जीत का जश्न मनाने सोफ़ी के पिता कहाँ गए?',
        optionsEn: ['the pub', 'the arcade', 'the park', 'the biscuit factory'],
        optionsHi: ['पब (pub)', 'आर्केड', 'पार्क', 'बिस्कुट फ़ैक्ट्री'],
        correctIndex: 0,
        explanationEn: 'He went to the pub to celebrate United’s 2–0 victory.',
        explanationHi: 'वे पब (pub) में जीत का जश्न मनाने गए।',
      },
      {
        id: 'fl_p8_q4',
        questionEn: 'What colour were Danny Casey’s eyes?',
        questionHi: 'डैनी केसी की आँखों का रंग कैसा था?',
        optionsEn: ['blue', 'green', 'brown', 'grey'],
        optionsHi: ['नीला', 'हरा (green)', 'भूरा', 'धूसर'],
        correctIndex: 1,
        explanationEn: 'Sophie described Danny Casey as having gentle green eyes.',
        explanationHi: 'पाठ में उनकी आँखें हरी (green) बताई गई हैं।',
      },
    ],
  },

  // ===================== FLAMINGO POETRY (CH 1–5) =====================
  {
    id: 'flamingo_c12_po1',
    section: 'poetry',
    chapterNo: 9,
    title: 'Poetry 1: My Mother at Sixty-six',
    titleHi: 'पद्य 1: My Mother at Sixty-six (मेरी छियासठ वर्षीय माँ)',
    author: 'Kamala Das (b. 1934, Madhavikutty)',
    pages: 'Book pp. 139–141 (PDF pp. 140–142)',
    bookNotesEn: `📖 Central Idea & Key Imagery
Written in one single sentence punctuated by commas, Kamala Das's moving poem reflects the universal fear of ageing, separation, and losing one's mother.
While driving from her parents' home to Cochin airport on Friday morning, the poet notices her mother dozing beside her with an open mouth—her face "ashen like that of a corpse" (Simile). To drive away the painful thought, she looks outside at "Young Trees sprinting" (Personification) and "merry children spilling out of their homes"—lively youth contrasting sharply with old age.
After the airport security check, her mother looks "wan, pale as a late winter's moon" (Simile). The familiar childhood fear returns, yet she hides her sorrow and parts with: "see you soon, Amma," doing nothing except "smile and smile and smile" (Repetition).

✨ Literary Devices
• Simile: "ashen like that of a corpse", "pale as a late winter's moon"
• Personification: "Young Trees sprinting"
• Repetition: "smile and smile and smile"`,
    bookNotesHi: `📖 केंद्रीय भाव (Central Idea) एवं प्रमुख बिंब
कमला दास की यह पूरी कविता केवल एक ही लंबे वाक्य में लिखी गई है। शुक्रवार सुबह कोचीन एयरपोर्ट जाते हुए लेखिका अपनी माँ का मुरझाया चेहरा देखती हैं जो "लाश जैसा राख के रंग का" (Simile) दिखता है। मन बहलाने के लिए बाहर देखती हैं तो युवा पेड़ दौड़ते (Personification) और बच्चे घरों से खुश होकर निकलते दिखते हैं—जो जीवन व यौवन का प्रतीक हैं। सुरक्षा जाँच के बाद माँ का चेहरा "देर सर्दी के चाँद जैसा पीला" दिखता है। बचपन का डर लौट आता है, पर वे मुस्कुराते हुए कहती हैं: "see you soon, Amma"।`,
    solutionEn: `Q1. What is the kind of pain and ache that the poet feels?
Ans: The deep fear of losing her ageing mother permanently due to old age and death.

Q2. Why are the young trees described as "sprinting"?
Ans: From a moving car they appear to run backwards; poetically, sprinting trees symbolise the swift passage of time, energy, and youth contrasted with the ageing mother.

Q3. Why does the poet compare her mother's face to a "late winter's moon"?
Ans: A late winter's moon lacks brightness and appears pale, dim, and hazy—mirroring her mother's faded vitality and frailty.`,
    solutionHi: `प्रश्न 1. कवयित्री को किस प्रकार की पीड़ा महसूस होती है?
उत्तर: बुढ़ापे और मृत्यु के कारण अपनी माँ से सदा के लिए बिछड़ जाने का डर।

प्रश्न 2. माँ के चेहरे की तुलना "देर सर्दी के चाँद" (late winter's moon) से क्यों की गई है?
उत्तर: क्योंकि सर्दी का चाँद धुँधला और तेजहीन होता है, ठीक माँ की कम होती चमक और शक्ति की तरह।`,
    keyPointsEn: [
      'Driving to Cochin airport on Friday morning.',
      'Entire poem is a single continuous sentence.',
      'Devices: Simile, Personification, Repetition.',
    ],
    keyPointsHi: [
      'शुक्रवार सुबह कोचीन एयरपोर्ट जाते समय लिखी गई।',
      'पूरी कविता एक ही वाक्य में है।',
      'अलंकार: Simile, Personification, Repetition।',
    ],
    mcqs: [
      {
        id: 'fl_po1_q1',
        questionEn: 'Where was Kamala Das driving to with her mother?',
        questionHi: 'कमला दास अपनी माँ के साथ कहाँ जा रही थीं?',
        optionsEn: ['Delhi airport', 'Cochin airport', 'Mumbai station', 'Calicut beach'],
        optionsHi: ['दिल्ली एयरपोर्ट', 'कोचीन एयरपोर्ट', 'मुंबई स्टेशन', 'कालीकट तट'],
        correctIndex: 1,
        explanationEn: 'She was driving from her parent’s home to Cochin airport last Friday morning.',
        explanationHi: 'वे अपने माता-पिता के घर से कोचीन एयरपोर्ट जा रही थीं।',
      },
      {
        id: 'fl_po1_q2',
        questionEn: 'Which poetic device is used in "pale as a late winter’s moon"?',
        questionHi: '"pale as a late winter’s moon" में कौन-सा अलंकार (Figure of Speech) है?',
        optionsEn: ['Metaphor', 'Simile', 'Oxymoron', 'Apostrophe'],
        optionsHi: ['Metaphor', 'Simile (उपमा)', 'Oxymoron', 'Apostrophe'],
        correctIndex: 1,
        explanationEn: 'The explicit comparison using "as" makes it a Simile.',
        explanationHi: '"as" के प्रयोग से तुलना होने के कारण यह Simile है।',
      },
      {
        id: 'fl_po1_q3',
        questionEn: 'What were the poet’s parting words to her mother?',
        questionHi: 'माँ से विदा लेते समय कवयित्री ने क्या कहा?',
        optionsEn: ['Goodbye, Amma', 'Take care, Amma', 'See you soon, Amma', 'Don’t worry, Amma'],
        optionsHi: ['Goodbye, Amma', 'Take care, Amma', 'See you soon, Amma', 'Don’t worry, Amma'],
        correctIndex: 2,
        explanationEn: 'All she said was, "see you soon, Amma."',
        explanationHi: 'उन्होंने कहा था: "see you soon, Amma."',
      },
    ],
  },
  {
    id: 'flamingo_c12_po2',
    section: 'poetry',
    chapterNo: 10,
    title: 'Poetry 2: An Elementary School Classroom in a Slum',
    titleHi: 'पद्य 2: An Elementary School Classroom in a Slum',
    author: 'Stephen Spender (1909–1995)',
    pages: 'Book pp. 142–146 (PDF pp. 143–147)',
    bookNotesEn: `📖 Central Idea — Social Injustice & Class Inequality
Stephen Spender exposes the grim plight of impoverished slum children trapped in hopelessness and urges authorities (governor, inspector, visitor) to free them through meaningful education.
• The children: faces like "rootless weeds" (Simile); tall girl with weighed-down head (ill and exhausted); paper-seeming boy with rat's eyes (thin, hungry and weak); stunted heir of twisted bones (inherited disability); unnoted sweet boy dreaming of a squirrel's game.
• Irony on "sour cream" walls: Shakespeare's head, cloudless dawn, domes, Tyrolese Valley, and an open-handed world map contrast bitterly with their "foggy" future under a "lead sky" and "slums as big as doom" (Simile).
• Appeal & ending: Break open the "catacombs" (Simile) of poverty and let children run on gold sands into azure waves—"History theirs whose language is the sun."`,
    bookNotesHi: `📖 केंद्रीय भाव (Central Idea)
स्टीफ़न स्पेंडर झुग्गी-झोपड़ी में रहने वाले बच्चों की दयनीय स्थिति और सामाजिक असमानता को उजागर करते हैं। वे राज्यपाल, निरीक्षक और आगंतुक से अपील करते हैं कि वे इन बच्चों को अँधेरे भविष्य की क़ैद से बाहर निकालकर शिक्षा और खुली दुनिया दें। कविता का प्रसिद्ध संदेश है: "इतिहास उन्हीं का होता है जिनकी भाषा सूर्य जैसी तेजस्वी होती है।"`,
    solutionEn: `Q1. Match the descriptions of the slum children:
• Tall girl with her head weighed down → ill and exhausted.
• Paper-seeming boy with rat's eyes → thin, hungry and weak.
• Stunted, unlucky heir of twisted bones → has an inherited disability.
• His eyes live in a dream (squirrel's game) → full of hope in the future.

Q2. What does the poet want for the children of the slums?
Ans: He wants them freed from cramped, foggy slums so they can learn from nature (green fields, gold sands) and enjoy equal opportunity in education.`,
    solutionHi: `प्रश्न 1. झुग्गी के बच्चों का मिलान:
• सिर झुकी लंबी लड़की → बीमार व थकी हुई।
• कागज़ जैसा दुबला लड़का → पतला, भूखा व कमज़ोर।
• मुड़ी हड्डियों वाला लड़का → जन्मजात अक्षमता।
• गिलहरी के खेल का सपना देखने वाला → भविष्य के प्रति आशावान।

प्रश्न 2. कवि बच्चों के लिए क्या चाहता है?
उत्तर: वह चाहता है कि उन्हें अंधेरी झुग्गियों से बाहर निकालकर प्रकृति व समान शिक्षा के अवसर दिए जाएँ।`,
    keyPointsEn: [
      'Walls described as "sour cream" (faded, unpleasant).',
      'Tyrolese Valley lies in the Austrian Alpine Province.',
      'Key line: "History theirs whose language is the sun."',
    ],
    keyPointsHi: [
      'दीवारों का रंग: "sour cream" (फीका व उदास)।',
      'प्रसिद्ध पंक्ति: "History theirs whose language is the sun."',
    ],
    mcqs: [
      {
        id: 'fl_po2_q1',
        questionEn: 'The "tall girl with her head weighed down" means she is:',
        questionHi: '"सिर झुकी हुई लंबी लड़की" से तात्पर्य है कि वह है:',
        optionsEn: ['ill and exhausted', 'bent with shame', 'untidy', 'proud'],
        optionsHi: ['बीमार और थकी हुई', 'शर्म से झुकी', 'अव्यवस्थित', 'घमंडी'],
        correctIndex: 0,
        explanationEn: 'Textbook Think It Out (a): she is ill and exhausted.',
        explanationHi: 'पाठ्यपुस्तक के अनुसार वह बीमार और थकी हुई है।',
      },
      {
        id: 'fl_po2_q2',
        questionEn: 'The "paper-seeming boy with rat’s eyes" means he is:',
        questionHi: '"कागज़ जैसे दुबले व चूहे जैसी आँखों वाले लड़के" का अर्थ है:',
        optionsEn: ['sly and secretive', 'thin, hungry and weak', 'unpleasant looking', 'cheerful'],
        optionsHi: ['चालाक', 'पतला, भूखा और कमज़ोर', 'अप्रिय दिखने वाला', 'प्रसन्न'],
        correctIndex: 1,
        explanationEn: 'Textbook Think It Out (b): thin, hungry and weak.',
        explanationHi: 'वह अत्यंत दुबला, भूखा और कमज़ोर है।',
      },
      {
        id: 'fl_po2_q3',
        questionEn: 'The "stunted, unlucky heir of twisted bones" means the boy:',
        questionHi: '"मुड़ी हड्डियों का अभागा उत्तराधिकारी" का अर्थ है:',
        optionsEn: ['has an inherited disability', 'was short and bony', 'was very poor', 'was playing'],
        optionsHi: ['जन्मजात अक्षमता (inherited disability)', 'छोटा और पतला', 'बहुत गरीब', 'खेल रहा था'],
        correctIndex: 0,
        explanationEn: 'Textbook Think It Out (c): he has an inherited disability.',
        explanationHi: 'उसे अपने पिता से मिली जन्मजात बीमारी/अक्षमता है।',
      },
    ],
  },
  {
    id: 'flamingo_c12_po3',
    section: 'poetry',
    chapterNo: 11,
    title: 'Poetry 3: Keeping Quiet',
    titleHi: 'पद्य 3: Keeping Quiet (शांत रहना)',
    author: 'Pablo Neruda (1904–1973, 1971 Nobel Prize)',
    pages: 'Book pp. 147–150 (PDF pp. 148–151)',
    bookNotesEn: `📖 Central Idea — Quiet Introspection & Universal Brotherhood
Chilean poet Pablo Neruda (born Neftali Ricardo Reyes Basoalto, 1971 Nobel laureate) urges humanity to pause and "count to twelve" (symbolising 12 hours or months), keep still, speak no language, and stop moving our "arms" (a pun meaning both limbs and weapons).
This creates an "exotic moment" without rush or engines. Fishermen will not harm whales; the salt-gatherer will notice his hurt hands; warmongers (green wars, wars with gas, wars with fire—a "victory with no survivors") will put on clean clothes and walk with their brothers in the shade.
Crucial clarification: Neruda does NOT advocate total inactivity or death ("I want no truck with death"). Instead, he uses the Earth symbol: in winter a seed/nature looks dead, yet later proves vividly alive—teaching life under apparent stillness.`,
    bookNotesHi: `📖 केंद्रीय भाव (Central Idea)
नोबेल विजेता (1971) कवि पाब्लो नेरुदा पूरी मानवता से आग्रह करते हैं कि हम "बारह तक गिनें" (12 घंटे/महीने), थोड़ी देर बिल्कुल शांत रहें, कोई भाषा न बोलें और अपने हाथ/हथियार (arms) रोक दें। इससे आत्मनिरीक्षण का एक अद्भुत क्षण मिलेगा। मछुआरे व्हेल को नुकसान नहीं पहुँचाएँगे, नमक एकत्र करने वाला अपने घायल हाथ देख पाएगा और युद्ध करने वाले लोग भाइयों की तरह साथ चलेंगे। कवि स्पष्ट करते हैं कि वे "निष्क्रियता या मृत्यु" नहीं चाहते, बल्कि पृथ्वी से सीखने को कहते हैं जो सर्दी में शांत (मृत-सी) दिखती है पर भीतर से जीवित रहती है।`,
    solutionEn: `Q1. What will counting up to twelve and keeping still help us achieve?
Ans: It will pause our mad rush and destructive activities, allowing quiet introspection and mutual understanding among all humans.

Q2. Does the poet advocate total inactivity and death?
Ans: No. He clearly states "I want no truck with death." Total stillness here means pausing to reflect on life, just like the Earth rests in winter before springing back to life.

Q3. What symbol from Nature does the poet invoke?
Ans: The Earth itself, which appears dead under winter's stillness but later proves alive with new growth.`,
    solutionHi: `प्रश्न 1. क्या कवि पूर्ण निष्क्रियता और मृत्यु का समर्थन करते हैं?
उत्तर: नहीं, वे स्पष्ट लिखते हैं "I want no truck with death." वे केवल आत्मचिंतन का विराम चाहते हैं।

प्रश्न 2. कवि ने प्रकृति का कौन-सा प्रतीक लिया है?
उत्तर: पृथ्वी का—जो सर्दी में शांत (मृत-सी) लगती है पर बाद में जीवन से खिल उठती है।`,
    keyPointsEn: [
      'Pun on "arms": both human limbs and weapons.',
      '"I want no truck with death" → no association with death.',
      'Wars mentioned: green wars, wars with gas, wars with fire.',
    ],
    keyPointsHi: [
      '"arms" में श्लेष (Pun): हाथ तथा हथियार दोनों अर्थ।',
      'युद्ध के प्रकार: green wars, wars with gas, wars with fire।',
    ],
    mcqs: [
      {
        id: 'fl_po3_q1',
        questionEn: 'Up to which number does Pablo Neruda ask us to count?',
        questionHi: 'पाब्लो नेरुदा हमें किस संख्या तक गिनने के लिए कहते हैं?',
        optionsEn: ['ten', 'twelve', 'twenty', 'hundred'],
        optionsHi: ['दस', 'बारह (twelve)', 'बीस', 'सौ'],
        correctIndex: 1,
        explanationEn: 'The poem opens with: "Now we will count to twelve."',
        explanationHi: 'कविता की पहली पंक्ति में बारह तक गिनने का आह्वान है।',
      },
      {
        id: 'fl_po3_q2',
        questionEn: 'In which year did Pablo Neruda win the Nobel Prize for Literature?',
        questionHi: 'पाब्लो नेरुदा को साहित्य का नोबेल पुरस्कार किस वर्ष मिला था?',
        optionsEn: ['1965', '1969', '1971', '1975'],
        optionsHi: ['1965', '1969', '1971', '1975'],
        correctIndex: 2,
        explanationEn: 'Pablo Neruda won the Nobel Prize for Literature in 1971.',
        explanationHi: 'उन्हें 1971 में साहित्य का नोबेल पुरस्कार मिला था।',
      },
      {
        id: 'fl_po3_q3',
        questionEn: 'What does the Earth teach us according to the poet?',
        questionHi: 'कवि के अनुसार पृथ्वी हमें क्या सिखाती है?',
        optionsEn: ['when everything seems dead, it later proves alive', 'to fight wars', 'to stay silent forever', 'to leave nature'],
        optionsHi: ['जब सब मृत लगे, तब भी भीतर जीवन रहता है', 'युद्ध करना', 'सदा चुप रहना', 'प्रकृति छोड़ना'],
        correctIndex: 0,
        explanationEn: 'Just as earth seems dead in winter, life exists under apparent stillness.',
        explanationHi: 'पृथ्वी सर्दी में शांत दिखकर भी भीतर जीवन सँजोए रखती है।',
      },
    ],
  },
  {
    id: 'flamingo_c12_po4',
    section: 'poetry',
    chapterNo: 12,
    title: 'Poetry 4: A Thing of Beauty',
    titleHi: 'पद्य 4: A Thing of Beauty (सुंदर वस्तु)',
    author: 'John Keats (1795–1821)',
    pages: 'Book pp. 151–154 (PDF pp. 152–155)',
    bookNotesEn: `📖 Central Idea — Eternal Joy of Beauty
Excerpted from John Keats's epic poem "Endymion: A Poetic Romance" (the tale of young shepherd Endymion seeking Moon Goddess Cynthia on Mount Latmos).
"A thing of beauty is a joy forever / Its loveliness increases; it will never pass into nothingness." It provides a peaceful bower (shady shelter), sweet dreams, health, and quiet breathing.
Even though life brings despondence, inhuman dearth of noble natures, gloomy days, and o'er-darkened ways, beauty acts like a "flowery band to bind us to the earth" (Metaphor) and lifts away the pall from our dark spirits.
List of things of beauty: the sun, the moon, old and young trees (giving shady boon to simple sheep), daffodils, clear rills (small cooling streams), mid-forest musk-rose blooms, the "grandeur of the dooms" of mighty dead, and "lovely tales" we have heard or read. Ends with: "An endless fountain of immortal drink / Pouring unto us from the heaven's brink."`,
    bookNotesHi: `📖 केंद्रीय भाव (Central Idea)
जॉन कीट्स के महाकाव्य "Endymion: A Poetic Romance" से ली गई यह कविता बताती है कि सुंदर वस्तु हमेशा के लिए आनंद का स्रोत है—उसकी सुंदरता कभी कम नहीं होती, बल्कि बढ़ती जाती है। जीवन की निराशा, दुख और अंधेरे के बीच सुंदरता हमें "फूलों की माला" (flowery band) की तरह पृथ्वी से जोड़े रखती है। सूर्य, चंद्रमा, वृक्ष, डैफ़ोडिल फूल, ठंडी नदियाँ (clear rills), कस्तूरी गुलाब, महान पूर्वजों की गाथाएँ और सुंदर कहानियाँ स्वर्ग के किनारे से बहने वाले "अमर पेय के अनंत झरने" जैसी हैं।`,
    solutionEn: `Q1. List the things of beauty mentioned in the poem.
Ans: The sun, moon, old and young trees, daffodils, clear rills, mid-forest musk-rose blooms, grandeur of the dooms of the mighty dead, and all lovely tales.

Q2. What makes human beings love life in spite of troubles and sufferings?
Ans: Things of beauty remove the pall of sadness from our dark spirits and act as a soothing "flowery band" binding us joyfully to the earth.

Q3. Explain "grandeur of the dooms".
Ans: It refers to the magnificent, inspiring glory associated with the deaths/sacrifices of noble, mighty ancestors remembered through history and legend.`,
    solutionHi: `प्रश्न 1. कविता में वर्णित सुंदर वस्तुओं की सूची बताएँ।
उत्तर: सूर्य, चंद्रमा, पुराने व नए पेड़, डैफ़ोडिल के फूल, स्वच्छ झरने (clear rills), जंगली कस्तूरी गुलाब, महान पूर्वजों का गौरव और सुंदर कहानियाँ।

प्रश्न 2. दुखों के बावजूद मनुष्य जीवन से प्रेम क्यों करता है?
उत्तर: सुंदर वस्तुएँ हमारी निराशा को दूर कर हमें आशा और शांति देती हैं।`,
    keyPointsEn: [
      'Excerpt from Keats’s "Endymion: A Poetic Romance".',
      'Metaphors: "flowery band", "endless fountain of immortal drink".',
      'Provides quiet bower, sweet dreams, health, and quiet breathing.',
    ],
    keyPointsHi: [
      'महाकाव्य "Endymion" का अंश।',
      'रूपक (Metaphor): "flowery band", "endless fountain of immortal drink"।',
    ],
    mcqs: [
      {
        id: 'fl_po4_q1',
        questionEn: 'From which poem by John Keats is "A Thing of Beauty" excerpted?',
        questionHi: '"A Thing of Beauty" जॉन कीट्स की किस कविता का अंश है?',
        optionsEn: ['Ode to Autumn', 'Endymion', 'La Belle Dame', 'Hyperion'],
        optionsHi: ['Ode to Autumn', 'Endymion', 'La Belle Dame', 'Hyperion'],
        correctIndex: 1,
        explanationEn: 'It is an excerpt from "Endymion: A Poetic Romance".',
        explanationHi: 'यह "Endymion: A Poetic Romance" का अंश है।',
      },
      {
        id: 'fl_po4_q2',
        questionEn: 'What does a thing of beauty provide us instead of fading away?',
        questionHi: 'सुंदर वस्तु हमें क्या प्रदान करती है?',
        optionsEn: ['a joy forever', 'temporary pleasure', 'sorrow', 'wealth'],
        optionsHi: ['सदा रहने वाला आनंद (joy forever)', 'अस्थायी सुख', 'दुख', 'धन'],
        correctIndex: 0,
        explanationEn: 'Opening line: "A thing of beauty is a joy forever."',
        explanationHi: 'पहली पंक्ति: "A thing of beauty is a joy forever."',
      },
      {
        id: 'fl_po4_q3',
        questionEn: 'Where does the "endless fountain of immortal drink" pour from?',
        questionHi: 'अमर पेय का अनंत झरना कहाँ से बरसता है?',
        optionsEn: ['a deep river', 'the forest', 'the heaven’s brink', 'the desert'],
        optionsHi: ['गहरी नदी से', 'जंगल से', 'स्वर्ग के किनारे से (heaven’s brink)', 'रेगिस्तान से'],
        correctIndex: 2,
        explanationEn: 'Final line: "Pouring unto us from the heaven’s brink."',
        explanationHi: 'अंतिम पंक्ति: "Pouring unto us from the heaven’s brink."',
      },
    ],
  },
  {
    id: 'flamingo_c12_po5',
    section: 'poetry',
    chapterNo: 13,
    title: 'Poetry 5: A Roadside Stand',
    titleHi: 'पद्य 5: A Roadside Stand (सड़क किनारे की दुकान)',
    author: 'Robert Frost (1874–1963)',
    pages: 'Book pp. 155–159 (PDF pp. 156–160)',
    bookNotesEn: `📖 Central Idea — Urban-Rural Inequality & Plight of the Poor
American poet Robert Frost paints a deeply sympathetic portrait of poor rural folk running a little new shed beside a busy highway, longing not for charity ("a dole of bread") but for a little city cash to uplift their lives.
"The little old house was out with a little new shed... That pathetically pled" (Personification). Yet the polished city traffic speeds past—complaining that clumsy paint spoiled the view and signs with N and S were turned wrong! They sell wild berries in wooden quarts and crook-necked golden squash with silver warts.
Frost sharply criticises selfish politicians and agencies as "greedy good-doers, beneficent beasts of prey" (Oxymoron & Alliteration) who soothe the poor into sleep while serving their own profit. Of a thousand selfish passing cars: one stops only to ask prices, one reverses plowing up grass, one asks directions, and one asks for a gallon of gas! The poet is moved by their "childish longing in vain" waiting for the squeal of brakes.`,
    bookNotesHi: `📖 केंद्रीय भाव (Central Idea)
अमेरिकी कवि रॉबर्ट फ़्रॉस्ट सड़क किनारे छोटी सी दुकान चलाने वाले गरीब ग्रामीण लोगों के दर्द और शहरी-ग्रामीण असमानता का वर्णन करते हैं। वे भीख ("dole of bread") नहीं, बल्कि अपनी उपज (जंगली बेर, कद्दू/squash) बेचकर कुछ शहरी पैसा चाहते हैं। चमचमाती कारें बिना रुके गुज़र जाती हैं और उल्टा उनके पेंट व N/S के गलत बोर्ड पर नाराज़ होती हैं। कवि स्वार्थी नेताओं को "greedy good-doers, beneficent beasts of prey" (Oxymoron) कहते हैं। हज़ार कारों में एक भी खरीदारी के लिए नहीं रुकती—कोई रास्ता पूछती है, कोई पेट्रोल (gas) माँगती है।`,
    solutionEn: `Q1. What was the plea of the folk who had put up the roadside stand?
Ans: They did not beg for charity ("a dole of bread"); they earnestly hoped city passers-by would buy their goods (wild berries, golden squash) so they could earn some cash and improve their lives.

Q2. What is the "childish longing" the poet refers to? Why is it "in vain"?
Ans: The rural stand-owners longingly wait all day by the open window for the sound of brakes and a paying customer. It is "in vain" because city motorists almost never stop to buy anything.

Q3. Identify the poetic device in "greedy good-doers" and "beneficent beasts of prey".
Ans: Oxymoron (two contradictory qualities placed together) and Alliteration (repetition of 'g' and 'b' sounds).`,
    solutionHi: `प्रश्न 1. सड़क किनारे दुकान लगाने वालों की क्या प्रार्थना थी?
उत्तर: वे भीख नहीं बल्कि शहरवासियों से थोड़ी नकदी की अपेक्षा रखते थे ताकि उनका जीवन बेहतर हो सके।

प्रश्न 2. "childish longing" को व्यर्थ ("in vain") क्यों कहा गया है?
उत्तर: क्योंकि वे पूरा दिन ब्रेक की आवाज़ और ग्राहक का इंतज़ार करते हैं, पर कोई कार खरीदारी के लिए नहीं रुकती।

प्रश्न 3. "greedy good-doers" और "beneficent beasts of prey" में कौन-सा अलंकार है?
उत्तर: Oxymoron (विरोधाभास) और Alliteration (अनुप्रास)।`,
    keyPointsEn: [
      'Goods sold: wild berries in wooden quarts & crook-necked golden squash.',
      'Oxymorons: "greedy good-doers", "beneficent beasts of prey".',
      'Four reasons cars stop: prices, turn around, ask directions, ask for gas.',
    ],
    keyPointsHi: [
      'बेची जाने वाली वस्तुएँ: जंगली बेर (wild berries) और सुनहरा कद्दू (golden squash)।',
      'अलंकार: Oxymoron — "greedy good-doers", "beneficent beasts of prey"।',
    ],
    mcqs: [
      {
        id: 'fl_po5_q1',
        questionEn: 'What did the roadside stand offer for sale?',
        questionHi: 'सड़क किनारे की दुकान पर क्या बेचा जाता था?',
        optionsEn: ['wild berries and golden squash', 'clothes and toys', 'tea and samosa', 'books and pens'],
        optionsHi: ['जंगली बेर और सुनहरा कद्दू (squash)', 'कपड़े और खिलौने', 'चाय और समोसे', 'किताबें और पेन'],
        correctIndex: 0,
        explanationEn: 'They offered wild berries in wooden quarts and crook-necked golden squash.',
        explanationHi: 'वहाँ जंगली बेर और सुनहरा कद्दू बेचा जाता था।',
      },
      {
        id: 'fl_po5_q2',
        questionEn: 'Which figure of speech is used in "beneficent beasts of prey"?',
        questionHi: '"beneficent beasts of prey" में कौन-सा अलंकार है?',
        optionsEn: ['Simile', 'Oxymoron', 'Apostrophe', 'Onomatopoeia'],
        optionsHi: ['Simile', 'Oxymoron (विरोधाभास)', 'Apostrophe', 'Onomatopoeia'],
        correctIndex: 1,
        explanationEn: 'Putting "beneficent" (kind) with "beasts of prey" (predators) is an Oxymoron.',
        explanationHi: 'दो विरोधी शब्दों के एक साथ प्रयोग से यह Oxymoron है।',
      },
      {
        id: 'fl_po5_q3',
        questionEn: 'What did one car arrogantly ask to buy at the roadside stand?',
        questionHi: 'एक कार चालक ने दुकान पर घमंड से क्या ख़रीदना चाहा?',
        optionsEn: ['a gallon of gas', 'wild berries', 'golden squash', 'fresh water'],
        optionsHi: ['एक गैलन गैस/पेट्रोल (gas)', 'जंगली बेर', 'सुनहरा कद्दू', 'ताज़ा पानी'],
        correctIndex: 0,
        explanationEn: 'One car stopped to ask if they could sell a gallon of gas.',
        explanationHi: 'उसने पूछा था कि क्या वे एक गैलन गैस (पेट्रोल) बेच सकते हैं।',
      },
    ],
  },
];

export function buildClass12FlamingoChapters(medium: LibraryMedium): LibraryChapter[] {
  const isHi = medium === 'hindi';
  return CLASS_12_FLAMINGO_CHAPTERS.map((ch) => {
    const mcqs: LibraryMcq[] = ch.mcqs.map((m) => ({
      id: m.id,
      question: isHi ? m.questionHi : m.questionEn,
      options: isHi ? m.optionsHi : m.optionsEn,
      correctIndex: m.correctIndex,
      explanation: isHi ? m.explanationHi : m.explanationEn,
      subject: isHi ? 'अंग्रेज़ी (Flamingo)' : 'English (Flamingo)',
      chapter: isHi ? ch.titleHi : ch.title,
      keyPoints: isHi ? ch.keyPointsHi : ch.keyPointsEn,
      formulaOrRule: ch.formulaOrRule,
    }));

    return {
      id: ch.id,
      chapterNo: ch.chapterNo,
      title: ch.title,
      titleHi: ch.titleHi,
      bookNotes: ch.bookNotesEn,
      bookNotesHi: ch.bookNotesHi,
      solutionTitle: `${ch.title} — UP Board Solved Q&A`,
      solutionTitleHi: `${ch.titleHi} — UP बोर्ड हल सहित प्रश्नोत्तर`,
      solutionBody: ch.solutionEn,
      solutionBodyHi: ch.solutionHi,
      keyPoints: ch.keyPointsEn,
      keyPointsHi: ch.keyPointsHi,
      formulaOrRule: ch.formulaOrRule,
      example: ch.exampleEn,
      exampleHi: ch.exampleHi,
      examTip: ch.examTipEn,
      examTipHi: ch.examTipHi,
      mcqs,
    };
  });
}

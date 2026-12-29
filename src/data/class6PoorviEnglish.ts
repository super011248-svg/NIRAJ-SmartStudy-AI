import type { LibraryChapter, LibraryMcq, LibraryMedium } from './bookLibraryCatalog';

export interface PoorviChapterData {
  id: string;
  unitNumber: number;
  unitTitle: string;
  unitTitleHi: string;
  chapterNo: number;
  title: string;
  titleHi: string;
  author: string;
  pages: string;
  genre: 'story' | 'poem' | 'comic' | 'dialogue' | 'letter' | 'article' | 'biography';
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
    keyPointsEn?: string[];
    keyPointsHi?: string[];
  }>;
}

export const CLASS_6_POORVI_CHAPTERS: PoorviChapterData[] = [
  // ===================== UNIT 1: FABLES AND FOLK TALES =====================
  {
    id: 'poorvi_c6_u1_ch1',
    unitNumber: 1,
    unitTitle: 'Fables and Folk Tales',
    unitTitleHi: 'नीतिकथाएँ और लोककथाएँ',
    chapterNo: 1,
    title: 'Unit 1 · Ch 1: A Bottle of Dew',
    titleHi: 'यूनिट 1 · पाठ 1: A Bottle of Dew (ओस की एक बोतल)',
    author: 'Sudha Murty',
    pages: 'pp. 1–12 (Transcript p. 36)',
    genre: 'story',
    bookNotesEn: `📖 Story Summary (NCERT Class 6 Poorvi — Reprint 2026–27)
Rama Natha was the son of a rich landlord who left him large tracts of land. Instead of farming, he believed a magic potion could turn any object into gold. People cheated him often, yet he did not give up. His wife Madhumati was worried about losing all their money.
One day, sage Mahipati came to town. Rama Natha asked him about the magic potion. The sage replied that he must plant banana trees, water and care for them himself, and collect five litres of morning dew during winter. Only then would the sage chant magic words over the dew.
Over six years, Rama Natha worked hard and built a huge banana plantation while Madhumati sold the bananas in the market. When he finally brought five litres of dew, the sage muttered over the water and told him to sprinkle it on a copper vessel. Nothing turned to gold! Rama Natha felt cheated, but the sage called Madhumati forward with a big box full of gold coins—earned honestly from selling bananas! The sage taught him: true wealth comes from hard work, not magic.

📝 Glossary / Word Meanings
• large tracts of land — large areas of land
• potion — a liquid with magical properties
• give up — stop trying
• dew — small drops of water on leaves formed during night
• chant — repeat or sing a word/phrase
• tended — looked after
• muttered — spoke in a low voice
• precious — valuable
• wisdom — deep understanding

🎧 Listening Transcript (p. 36)
Madhumati's banana routine in order: (1) visits her mother and gives two dozen bananas → (2) goes to the market to sell → (3) meets old friend Kalawati → (4) gifts Kalawati a dozen bananas → (5) decides to go home → (6) gives two bananas to a hungry little boy → (7) gifts a bunch to her neighbour.

🌴 Let Us Explore — Blue Java Banana
Known as the "Ice Cream banana" because of its creamy taste and blue skin. Grown in South East Asia and Hawaii; plants grow 15–20 feet tall.`,
    bookNotesHi: `📖 कहानी का सारांश (NCERT कक्षा 6 Poorvi — पुनर्मुद्रण 2026–27)
रामनाथ एक अमीर ज़मींदार का बेटा था, जिसके पास बड़ी-बड़ी ज़मीनें थीं। खेती करने के बजाय उसका मानना था कि कोई जादुई औषधि (magic potion) किसी भी चीज़ को सोने में बदल सकती है। कई लोगों ने उसे ठगा, फिर भी उसने प्रयास नहीं छोड़ा। उसकी पत्नी मधुमती पैसों की बर्बादी देखकर बहुत चिंतित थी।
एक दिन प्रसिद्ध साधु महिपति नगर में आए। उन्होंने रामनाथ से कहा कि वह खुद केले के पौधे लगाए, उनकी देखभाल करे और सर्दियों में पत्तियों से 5 लीटर सुबह की ओस इकट्ठा करे। छह साल तक कड़ी मेहनत करके रामनाथ ने केले का विशाल बाग खड़ा कर दिया और मधुमती ने बाज़ार में केले बेचे। जब 5 लीटर ओस तांबे के बर्तन पर छिड़कने से कुछ न हुआ, तो साधु ने मधुमती को सोने के सिक्कों से भरा संदूक लाने को कहा। यह सारी कमाई केले बेचने और परिश्रम से आई थी। शिक्षा: असली धन जादू से नहीं, कठिन परिश्रम से बनता है।

📝 शब्दार्थ (Glossary)
• large tracts of land — ज़मीन के बड़े क्षेत्र
• potion — जादुई तरल / औषधि
• give up — हार मान लेना / प्रयास छोड़ना
• dew — ओस की बूँदें
• chant — मंत्र दोहराना / जाप करना
• tended — देखभाल की
• muttered — धीमी आवाज़ में बुदबुदाया
• precious — कीमती / मूल्यवान
• wisdom — गहरी समझ / बुद्धिमानी

🎧 सुनने का अंश (Transcript, पृ. 36)
मधुमती का सही क्रम: (1) माँ से मिलकर दो दर्जन केले दिए → (2) बाज़ार बेचने गई → (3) सहेली कलावती से मिली → (4) कलावती को एक दर्जन केले दिए → (5) घर लौटने का सोचा → (6) भूखे बच्चे को दो केले दिए → (7) पड़ोसी को एक गुच्छा दिया।

🌴 विशेष तथ्य — Blue Java Banana
इसे "आइसक्रीम बनाना" भी कहते हैं क्योंकि इसकी त्वचा नीली और स्वाद क्रीमी होता है। यह दक्षिण-पूर्व एशिया व हवाई में उगता है।`,
    solutionEn: `✅ Let Us Discuss (pp. 3 & 5)
1. Rama Natha believed there was a magic potion that could turn any object into gold.
2. Sage Mahipati tricked him wisely into planting and tending banana trees for 6 years so he would learn the value of hard work.
3. Yes, he could collect 5 litres of dew because he planted rows and rows of banana plants across his large fields.
4. Rama Natha was angry because sprinkling the dew on a copper vessel did not turn it into gold; he felt he had wasted six precious years.
5. While Rama Natha tended the plantation, Madhumati gathered the bananas and sold them in the market, earning stacks of gold coins.

✅ Let Us Think and Reflect (pp. 6–7)
• Event Order MCQ: (b) B, A, D, C, E (gave bottle → sage smiled → muttered → dropped water on copper vessel → waited).
• Fill in the blank: sprinkled (Seeing that the plant had dried up, the gardener sprinkled some water on it.)
• True / False:
  A. Madhumati was troubled about what her husband did. — True
  B. Rama Natha was very happy digging his fields. — False
  C. The sage wanted to show the right path to Rama Natha. — True
• Before vs After meeting the sage:
  Before: Ignored land, searched for magic potion, got cheated and wasted money.
  After: Cleaned fields, planted banana trees, worked hard, earned honest wealth and realised wisdom.

✅ Let Us Learn — Vocabulary & Grammar (pp. 8–10)
1. Paragraph Fill-in: huge, luck, difficult, promised, cheated, remember. (Extra unused words: spending, market)
2. Homophones (same sound, different spelling & meaning):
   • I / eye (body part for seeing)
   • your / you're (short form of 'you are')
   • dew / due (happening in future)
   • son / sun (star giving light/heat)
   • one / won (past tense of win)
   • ate / eight (number 8)
   • see / sea (large salty water body)
3. Connecting Words Sentences:
   • The children submitted their work before the deadline.
   • He did not want to try rock climbing because of his fear of heights.
   • The children ran towards the gate as soon as the bell rang.
   • Nitin was late to school today as there was a traffic jam.
4. Sound of 's' (/s/ vs /z/):
   • /s/ sound: sand, sea, sage, promising
   • /z/ sound: beds, clothes, was, keys, bags, nose, wisdom, trees`,
    solutionHi: `✅ आओ चर्चा करें (Let Us Discuss — पृ. 3 और 5)
1. रामनाथ को विश्वास था कि एक जादुई औषधि होती है जो किसी भी चीज़ को सोना बना सकती है।
2. साधु महिपति ने समझदारी से उसे 6 साल केले की खेती करने का काम दिया ताकि वह परिश्रम का महत्व सीखे।
3. हाँ, उसने बड़े खेतों में बहुत सारे केले के पेड़ लगाए, इसलिए वह ओस इकट्ठा कर पाया।
4. वह गुस्सा था क्योंकि तांबे के बर्तन पर ओस छिड़कने से सोना नहीं बना और उसे लगा कि उसके 6 साल बर्बाद हो गए।
5. रामनाथ ने बाग की देखभाल की और मधुमती ने केले बाज़ार में बेचकर सोने के सिक्के कमाए।

✅ सोचें और समझें (Let Us Think and Reflect — पृ. 6–7)
• घटनाओं का सही क्रम: (b) B, A, D, C, E।
• रिक्त स्थान: sprinkled (छिड़का)।
• सही / गलत: A = सही (True), B = गलत (False), C = सही (True)।

✅ व्याकरण और शब्द-भंडार (Let Us Learn — पृ. 8–10)
1. रिक्त स्थान: huge, luck, difficult, promised, cheated, remember।
2. समोच्चारित शब्द (Homophones): I/eye, your/you're, dew/due, son/sun, one/won, ate/eight, see/sea।
3. योजक शब्द (Connecting Words): before (से पहले), because (क्योंकि), as soon as (जैसे ही), as (चूँकि/क्योंकि)।
4. 's' का उच्चारण: /s/ (sand, sea), /z/ (beds, clothes, was, keys, bags, nose)।`,
    keyPointsEn: [
      'Author: Sudha Murty — Moral: Hard work creates real wealth, not magic.',
      'Sage Mahipati asked for 5 litres of winter morning dew collected over 6 years.',
      'Homophones sound alike but differ in spelling and meaning (dew/due, ate/eight).',
      'Blue Java banana is called the "Ice Cream banana" due to its creamy taste.',
    ],
    keyPointsHi: [
      'लेखिका: सुधा मूर्ति — शिक्षा: असली धन जादू से नहीं, कड़ी मेहनत से बनता है।',
      'साधु महिपति ने 6 साल में 5 लीटर सर्दी की ओस इकट्ठा करने को कहा।',
      'Homophones की ध्वनि समान होती है, पर वर्तनी और अर्थ अलग (dew/due, ate/eight)।',
      'Blue Java केले को "आइसक्रीम बनाना" भी कहते हैं।',
    ],
    formulaOrRule: 'Homophones = Same Sound + Different Spelling + Different Meaning',
    exampleEn: 'I ate eight bananas for breakfast today.',
    exampleHi: 'मैंने आज नाश्ते में आठ (eight) केले खाए (ate)।',
    examTipEn: 'Remember the event order B, A, D, C, E and Madhumati transcript order.',
    examTipHi: 'घटना क्रम (B, A, D, C, E) और मधुमती का क्रम परीक्षा में अक्सर पूछा जाता है।',
    mcqs: [
      {
        id: 'p_c6_1_1',
        questionEn: 'How many litres of morning dew did Sage Mahipati ask Rama Natha to collect?',
        questionHi: 'साधु महिपति ने रामनाथ से कितने लीटर सुबह की ओस इकट्ठा करने को कहा?',
        optionsEn: ['Two litres', 'Three litres', 'Five litres', 'Ten litres'],
        optionsHi: ['दो लीटर', 'तीन लीटर', 'पाँच लीटर', 'दस लीटर'],
        correctIndex: 2,
        explanationEn: 'Sage Mahipati told Rama Natha to collect five litres of winter morning dew from banana leaves.',
        explanationHi: 'साधु महिपति ने केले की पत्तियों से 5 लीटर सर्दी की सुबह की ओस इकट्ठा करने को कहा था।',
      },
      {
        id: 'p_c6_1_2',
        questionEn: 'Who sold the bananas in the market and stored the gold coins?',
        questionHi: 'बाज़ार में केले किसने बेचे और सोने के सिक्के सहेजे?',
        optionsEn: ['Sage Mahipati', 'Madhumati', 'Kalawati', 'Rama Natha'],
        optionsHi: ['साधु महिपति', 'मधुमती', 'कलावती', 'रामनाथ'],
        correctIndex: 1,
        explanationEn: 'Rama Natha’s wife Madhumati gathered the banana crop and sold it in the market.',
        explanationHi: 'रामनाथ की पत्नी मधुमती ने केले बेचकर सोने के सिक्कों से भरा संदूक जमा किया।',
      },
      {
        id: 'p_c6_1_3',
        questionEn: 'Which pair is a correct example of homophones from the chapter?',
        questionHi: 'इस पाठ से समोच्चारित शब्द (Homophone) की सही जोड़ी कौन-सी है?',
        optionsEn: ['dew – due', 'give – take', 'happy – sad', 'gold – silver'],
        optionsHi: ['dew – due', 'give – take', 'happy – sad', 'gold – silver'],
        correctIndex: 0,
        explanationEn: 'Homophones have the same sound but different spellings and meanings, like dew and due.',
        explanationHi: 'Homophones की ध्वनि समान पर वर्तनी व अर्थ भिन्न होते हैं, जैसे dew और due।',
      },
      {
        id: 'p_c6_1_4',
        questionEn: 'What is the other popular name of the Blue Java banana?',
        questionHi: 'Blue Java केले का दूसरा लोकप्रिय नाम क्या है?',
        optionsEn: ['Golden banana', 'Ice Cream banana', 'Silver banana', 'Honey banana'],
        optionsHi: ['गोल्डन बनाना', 'आइसक्रीम बनाना', 'सिल्वर बनाना', 'हनी बनाना'],
        correctIndex: 1,
        explanationEn: 'Blue Java banana is called the Ice Cream banana because it is creamy and tastes like ice cream.',
        explanationHi: 'क्रीमी स्वाद और नीले रंग के कारण Blue Java केले को आइसक्रीम बनाना कहा जाता है।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u1_ch2',
    unitNumber: 1,
    unitTitle: 'Fables and Folk Tales',
    unitTitleHi: 'नीतिकथाएँ और लोककथाएँ',
    chapterNo: 2,
    title: 'Unit 1 · Ch 2: The Raven and the Fox (Poem)',
    titleHi: 'यूनिट 1 · पाठ 2: The Raven and the Fox (कौआ और लोमड़ी)',
    author: 'Jean de La Fontaine',
    pages: 'pp. 13–19 (Transcript p. 37)',
    genre: 'poem',
    bookNotesEn: `📖 Poem Summary (4 Stanzas — Jean de La Fontaine)
Mr Raven sits perched on a tree limb holding a tasty morsel of food in his great big beak. Reynard the clever Fox looks up and desires the food. Using sweet flattery, the Fox praises the Raven’s feathers and begs him to sing so the birds of the woods would call him King.
Forgetting that his voice is only a harsh croak, the proud Raven opens his beak to sing—and the morsel falls straight to the Fox! Reynard laughs and teaches him a sharp lesson: ignore sweet words that make you glow; foolish pride is unwise.

📝 Glossary / Word Meanings
• perched — sat on a branch
• morsel — a small piece of food
• seek — to look for something
• pride — feeling that you are better than others
• eyed — looked with interest at something
• limb — branch of a tree
• woods — a smaller area of forest with similar trees

🎧 Listening Transcript (p. 37)
After losing his food, the crow felt sad but realised: "Even if I don't have beautiful feathers, I'm smart." He went on a journey to warn other animals: "Do not let pride lose what you have."`,
    bookNotesHi: `📖 कविता का सारांश (4 पद्य — जीन डी ला फॉन्टेन)
मिस्टर रेवेन (कौआ) पेड़ की एक डाल पर चोंच में रोटी/भोजन का टुकड़ा (morsel) लिए बैठा था। चतुर लोमड़ी रेनार्ड की नज़र उस भोजन पर पड़ी। लोमड़ी ने झूठी प्रशंसा करते हुए कहा कि तुम्हारे पंख बहुत सुंदर हैं, अगर तुम गाओ तो जंगल के पक्षी तुम्हें राजा कहेंगे।
रेवेन भूल गया कि उसकी आवाज़ केवल कर्कश काँव-काँव (croak) है। उसने मूर्खतापूर्ण घमंड में चोंच खोली और भोजन नीचे गिर गया। लोमड़ी हँसकर सीख देती है: झूठी मीठी बातों को नज़रअंदाज़ करो और घमंड कभी मत करो।

📝 शब्दार्थ
• perched — डाल पर बैठा हुआ
• morsel — भोजन का छोटा टुकड़ा
• seek — खोजना / ढूँढना
• pride — घमंड / अहंकार
• eyed — लालच या रुचि से देखा
• limb — पेड़ की डाल
• woods — छोटा जंगल

🎧 सुनने का अंश (Transcript, पृ. 37)
भोजन खोने के बाद कौआ दुखी हुआ लेकिन उसने सीख ली कि "घमंड में अपनी चीज़ मत खोना।" वह दूसरे जानवरों को सावधान करने निकला।`,
    solutionEn: `✅ Let Us Discuss (pp. 14–15)
• Stanza 1: (i) bird, (ii) Reynard, (iii) a piece of food.
• Stanza 2: (i) good-looking, (ii) sing, (iii) woods.
• Stanza 3: (i) forgot, (ii) sing, (iii) food.
• Stanza 4: (i) laughed, (ii) unwise, (iii) lesson.
• Match meanings: perched→(iv), morsel→(i), seek→(v), pride→(iii), eyed→(ii), limb→(vii), woods→(vi).

✅ Let Us Think and Reflect (pp. 15–16)
• MCQ: 'Such feathers' refer to → A. shiny and beautiful.
• Analogy: Fox : clever :: Raven : foolish.
• Why did the Raven forget his croak? Because he was flattered by the Fox's sweet praise and became foolishly proud.
• How did Reynard make him sing? By calling him handsome and saying birds would make him King if he sang.

✅ Let Us Learn (pp. 16–18)
• Rhyming Words:
  Stanza 1: limb–him, beak–seek
  Stanza 2: word–bird, sing–King
  Stanza 3: joke–croak, pride–eyed
  Stanza 4: know–glow, unwise–surprise
• Alliteration: "great big beak" (/b/), "song of sweet" (/s/).
• Opposites: perched–flew, forgot–remembered, foolish–wise, pride–humility, laughed–cried, ignore–notice, glow–dim. (Extra unused: happy, silly)
• Listening T/F (p. 18): 1. Unhappy = True · 2. Thought feathers made him smart = False · 3. Tell friends not to be proud = True.`,
    solutionHi: `✅ आओ चर्चा करें (pp. 14–15)
• Stanza 1: bird, Reynard, a piece of food.
• Stanza 2: good-looking, sing, woods.
• Stanza 3: forgot, sing, food.
• Stanza 4: laughed, unwise, lesson.

✅ सोचें और समझें (pp. 15–16)
• MCQ: 'Such feathers' का अर्थ = A. चमकदार और सुंदर (shiny and beautiful)।
• उपमा: Fox : clever :: Raven : foolish (मूर्ख)।
• रेनार्ड ने प्रशंसा व चापलूसी करके रेवेन को गाने के लिए उकसाया।

✅ व्याकरण (pp. 16–18)
• तुकांत शब्द: limb–him, beak–seek, word–bird, sing–King, joke–croak, pride–eyed, know–glow, unwise–surprise।
• अनुप्रास (Alliteration): big beak, song of sweet।
• विलोम: perched–flew, forgot–remembered, foolish–wise, pride–humility, laughed–cried, ignore–notice, glow–dim।
• Listening T/F: 1=True, 2=False, 3=True।`,
    keyPointsEn: [
      'Poet: Jean de La Fontaine; clever Fox is named Reynard.',
      'Alliteration repeats initial consonant sounds (big beak, song of sweet).',
      'Moral: Ignore false flattery; pride is unwise.',
    ],
    keyPointsHi: [
      'कवि: जीन डी ला फॉन्टेन; चतुर लोमड़ी का नाम रेनार्ड (Reynard)।',
      'अनुप्रास अलंकार (Alliteration) में शुरुआती व्यंजन ध्वनि दोहराई जाती है (big beak)।',
      'शिक्षा: झूठी प्रशंसा से बचें और घमंड न करें।',
    ],
    formulaOrRule: 'Alliteration = Repeated beginning consonant sound in close words',
    exampleEn: 'For the Raven held in his great big beak.',
    exampleHi: 'कौए ने अपनी बड़ी चोंच (big beak) में भोजन पकड़ा था।',
    mcqs: [
      {
        id: 'p_c6_2_1',
        questionEn: 'What is the name of the clever fox in "The Raven and the Fox"?',
        questionHi: '"The Raven and the Fox" कविता में चतुर लोमड़ी का नाम क्या है?',
        optionsEn: ['Buntee', 'Reynard', 'Rama', 'Gajaraj'],
        optionsHi: ['बंटी', 'रेनार्ड', 'रामा', 'गजराज'],
        correctIndex: 1,
        explanationEn: 'The clever fox in the poem is named Reynard.',
        explanationHi: 'कविता में चतुर लोमड़ी का नाम Reynard है।',
      },
      {
        id: 'p_c6_2_2',
        questionEn: 'Complete the analogy: Fox : clever :: Raven : ________',
        questionHi: 'उपमा पूरी करें: Fox : clever :: Raven : ________',
        optionsEn: ['wise', 'foolish', 'strong', 'kind'],
        optionsHi: ['wise', 'foolish', 'strong', 'kind'],
        correctIndex: 1,
        explanationEn: 'The Fox is described as clever, while the Raven acts in "foolish pride".',
        explanationHi: 'लोमड़ी चतुर है और कौआ मूर्खतापूर्ण घमंड में अपना भोजन खो देता है।',
      },
      {
        id: 'p_c6_2_3',
        questionEn: 'Which phrase is an example of alliteration from the poem?',
        questionHi: 'कविता में अनुप्रास अलंकार (Alliteration) का उदाहरण कौन-सा है?',
        optionsEn: ['woods would', 'big beak', 'small voice', 'green tree'],
        optionsHi: ['woods would', 'big beak', 'small voice', 'green tree'],
        correctIndex: 1,
        explanationEn: '"big beak" repeats the /b/ sound at the start of both words.',
        explanationHi: '"big beak" में दोनों शब्द /b/ ध्वनि से शुरू होते हैं।',
      },
      {
        id: 'p_c6_2_4',
        questionEn: 'What is the opposite of "pride" used in the lesson?',
        questionHi: 'पाठ में "pride" (घमंड) का विलोम शब्द क्या है?',
        optionsEn: ['anger', 'humility', 'joy', 'wisdom'],
        optionsHi: ['anger', 'humility', 'joy', 'wisdom'],
        correctIndex: 1,
        explanationEn: 'Humility (नम्रता) is the opposite of pride (घमंड).',
        explanationHi: 'Pride (घमंड) का सही विलोम Humility (विनम्रता) है।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u1_ch3',
    unitNumber: 1,
    unitTitle: 'Fables and Folk Tales',
    unitTitleHi: 'नीतिकथाएँ और लोककथाएँ',
    chapterNo: 3,
    title: 'Unit 1 · Ch 3: Rama to the Rescue (Comic)',
    titleHi: 'यूनिट 1 · पाठ 3: Rama to the Rescue (रामा ने बचाया)',
    author: 'Script: Luis M. Fernandes (Amar Chitra Katha)',
    pages: 'pp. 20–35 (Transcript p. 38)',
    genre: 'comic',
    bookNotesEn: `📖 Story Summary (Tamil Nadu Folktale)
One night, a village man and his wife hear a thief digging his way into their house. They know the village kotwal (policeman) is named Rama. Keeping calm, they think of a clever trick. Loud enough for the thief to hear, they pretend to discuss naming their future baby boy "Rama."
The husband acts out how he would call "Rama!" softly in the house, louder in the yard, and very loudly if in the street. Suddenly, both shout "RAMA! RAMA!" loudly! Hearing his name, Kotwal Rama rushes in, spots the hole, and arrests the thief. Moral: Quick thinking and cleverness solve dangerous problems.

📝 Glossary / Word Meanings
• wonder — a feeling of surprise
• yard — an area outside a building
• chatter — talk for a long time about unimportant things
• instead — in place of someone or something
• closely — carefully
• perhaps — maybe

🎧 Listening Transcript (p. 38)
Security guard announcement: (1) robbery has been happening, (2) tell adults, (3) safety is the main thing, (4) dial 100 in case of emergency.`,
    bookNotesHi: `📖 कहानी का सारांश (तमिलनाडु की लोककथा)
एक रात एक पति-पत्नी ने किसी चोर को अपने घर में सेंध लगाते सुना। गाँव के कोतवाल का नाम रामा था। घबराने के बजाय उन्होंने समझदारी से एक तरकीब निकाली। चोर को सुनाते हुए वे बातें करने लगे कि यदि उनका बेटा हुआ तो उसका नाम "रामा" रखेंगे।
वे दिखावा करते हैं कि घर में धीरे, आँगन में तेज़ और गली में बहुत ज़ोर से पुकारेंगे। तभी दोनों ज़ोर से चिल्लाते हैं—"RAMA! RAMA!" आवाज़ सुनते ही कोतवाल रामा दौड़ता हुआ आता है और चोर को गिरफ्तार कर लेता है। शिक्षा: सूझबूझ और चतुराई से बड़ी समस्या हल की जा सकती है।

📝 शब्दार्थ
• wonder — आश्चर्य
• yard — आँगन / घर के बाहर की जगह
• chatter — बेकार की गपशप
• instead — के बजाय
• closely — ध्यानपूर्वक
• perhaps — शायद`,
    solutionEn: `✅ Let Us Discuss & Reflect (pp. 22–27)
• Odd one out: (1) children, (2) guest, Kotwal.
• T/F: (1) Man tells plan to wife = True · (2) Thief wants jewels = False (money).
• Match meanings: wonder→(vi), yard→(iii), chatter→(iv), instead→(i), closely→(ii), perhaps→(v).
• MCQ: 'Ssssh!' means → D. be silent · 'Oh, Oh!' shows → A. surprise.

✅ Let Us Learn — Grammar (pp. 27–32)
1. Contractions: what's = what is, I'll = I will, I'd = I would, we'll = we will, that's = that is, we're = we are, don't = do not, you'll = you will, must've = must have.
2. Present Progressive (am/is/are + verb-ing):
   • I am studying in Grade 6. / My friend is reading. / We are playing. / The teachers are sitting. / My mother is cooking.
3. Adverbs Fill-in (p. 31):
   • Box 1: quickly, smoothly, beautifully, gracefully, hurriedly.
   • Story box: peacefully, slowly, tirelessly, honestly, sweetly.
4. Sentence Types:
   • Exclamatory (!): Wow, what an intelligent man he is! / Oh, how big the hole is!
   • Interrogative (?): Do you like to read comic books? / What is your favourite story?
5. Listening Blanks (p. 32): 1. robbery · 2. adults · 3. safety · 4. 100.`,
    solutionHi: `✅ चर्चा और बोध (pp. 22–27)
• असंगत छाँटें: children; guest, Kotwal।
• सही/गलत: 1 = True, 2 = False (गहने नहीं, पैसे)।
• 'Ssssh!' = D. शांत रहो (be silent); 'Oh, Oh!' = A. आश्चर्य (surprise)।

✅ व्याकरण (pp. 27–32)
1. संक्षिप्त रूप (Contractions): what's (what is), I'll (I will), I'd (I would), we'll (we will), that's (that is), we're (we are), don't (do not), you'll (you will), must've (must have)।
2. Present Progressive: am/is/are + क्रिया-ing (अभी चल रहा काम)।
3. क्रिया-विशेषण (Adverbs): quickly, smoothly, beautifully, gracefully, hurriedly; तथा गद्यांश में peacefully, slowly, tirelessly, honestly, sweetly।
4. वाक्य प्रकार: विस्मयादिबोधक (!) और प्रश्नवाचक (?)।
5. Listening: 1. robbery, 2. adults, 3. safety, 4. 100।`,
    keyPointsEn: [
      'Folktale from Tamil Nadu; Kotwal (village policeman) is named Rama.',
      'Present progressive uses am/is/are + verb-ing for ongoing actions.',
      'Adverbs describe how, when, or where a verb happens (softly, loudly, closely).',
      'Emergency police helpline number mentioned: 100.',
    ],
    keyPointsHi: [
      'तमिलनाडु की लोककथा; गाँव के कोतवाल का नाम रामा है।',
      'Present progressive में am/is/are + verb-ing लगता है।',
      'Adverbs क्रिया की विशेषता बताते हैं (softly, loudly, closely)।',
      'आपातकालीन पुलिस नंबर: 100।',
    ],
    formulaOrRule: 'Present Progressive = Subject + am / is / are + V-ing',
    exampleEn: 'Somebody is trying to get in. ("is trying" = happening now)',
    exampleHi: 'कोई अंदर आने की कोशिश कर रहा है। (अभी चल रहा काम)',
    mcqs: [
      {
        id: 'p_c6_3_1',
        questionEn: 'What does the word "kotwal" mean in "Rama to the Rescue"?',
        questionHi: '"Rama to the Rescue" पाठ में "kotwal" का अर्थ क्या है?',
        optionsEn: ['Village thief', 'Village policeman', 'Shopkeeper', 'Landlord'],
        optionsHi: ['चोर', 'गाँव का पुलिसकर्मी / कोतवाल', 'दुकानदार', 'ज़मींदार'],
        correctIndex: 1,
        explanationEn: 'Rama was the village kotwal (policeman / thaanedar).',
        explanationHi: 'रामा गाँव का कोतवाल यानी पुलिसकर्मी था।',
      },
      {
        id: 'p_c6_3_2',
        questionEn: 'What is the expanded form of the contraction "must\'ve"?',
        questionHi: '"must\'ve" का पूरा रूप (expanded form) क्या है?',
        optionsEn: ['must of', 'must have', 'must ever', 'must be'],
        optionsHi: ['must of', 'must have', 'must ever', 'must be'],
        correctIndex: 1,
        explanationEn: 'In English contractions, "must\'ve" stands for "must have".',
        explanationHi: '"must\'ve" संक्षिप्त रूप है जिसका पूर्ण रूप "must have" है।',
      },
      {
        id: 'p_c6_3_3',
        questionEn: 'Which tense is used in "The teachers are sitting in the staff room"?',
        questionHi: '"The teachers are sitting in the staff room" किस काल में है?',
        optionsEn: ['Simple Past', 'Present Progressive', 'Simple Future', 'Past Perfect'],
        optionsHi: ['Simple Past', 'Present Progressive', 'Simple Future', 'Past Perfect'],
        correctIndex: 1,
        explanationEn: '"are + sitting" describes an action happening at the moment of speaking (Present Progressive).',
        explanationHi: '"are sitting" वर्तमान में चल रहे कार्य (Present Progressive) को दर्शाता है।',
      },
      {
        id: 'p_c6_3_4',
        questionEn: 'Which punctuation mark ends an exclamatory sentence?',
        questionHi: 'विस्मयादिबोधक वाक्य के अंत में कौन-सा चिह्न लगता है?',
        optionsEn: ['Question mark (?)', 'Exclamation mark (!)', 'Comma (,)', 'Colon (:)'],
        optionsHi: ['प्रश्नवाचक (?)', 'विस्मयादिबोधक (!)', 'अल्पविराम (,)', 'अर्द्धविराम (:)'],
        correctIndex: 1,
        explanationEn: 'Exclamatory sentences express strong feelings and end with an exclamation mark (!).',
        explanationHi: 'तीव्र भाव दिखाने वाले विस्मयादिबोधक वाक्यों के अंत में (!) लगता है।',
      },
    ],
  },

  // ===================== UNIT 2: FRIENDSHIP =====================
  {
    id: 'poorvi_c6_u2_ch4',
    unitNumber: 2,
    unitTitle: 'Friendship',
    unitTitleHi: 'मित्रता',
    chapterNo: 4,
    title: 'Unit 2 · Ch 1: The Unlikely Best Friends',
    titleHi: 'यूनिट 2 · पाठ 1: The Unlikely Best Friends (अनूठी दोस्ती)',
    author: 'Subba Rao (Adapted from Jataka Tale)',
    pages: 'pp. 39–51 (Transcript p. 71)',
    genre: 'story',
    bookNotesEn: `📖 Story Summary (Adapted from a Jataka Tale)
Gajaraj, the royal elephant, lived in luxury inside the royal stables with a kind mahout, yet he felt lonely because he had no friend to play with. One day, a tired stray dog wandered into the stables. Gajaraj pushed crumbs of food towards him, and the dog wagged his tail joyfully. Soon they bathed and splashed together at the pond every day.
Later, a farmer recognised the dog as his lost pet "Buntee" and took him home. Both Gajaraj and Buntee stopped eating out of grief. Seeing their love, the wise farmer untied Buntee—who sprinted straight back to Gajaraj! Both hugged happily, and even the mahout and farmer became friends.
Bonus real-life friendship: Tarra the elephant and Bella the dog!

📝 Key Vocabulary
• strayed (wandered away) • munching (chewing loudly) • convey (express) • crumbs (tiny food pieces) • accompanied (went with) • plunging (jumping into water) • yelped (sharp cry) • delighted (very happy) • winced (shrank from pain) • chores (daily tasks) • joyous (happy) • relieved (free from worry).`,
    bookNotesHi: `📖 कहानी का सारांश (जातक कथा पर आधारित)
गजराज नामक शाही हाथी राजमहल के अस्तबल में आराम से रहता था, पर कोई दोस्त न होने से अकेला था। एक दिन एक भूखा आवारा कुत्ता वहाँ आया। गजराज ने उसे भोजन के टुकड़े दिए और दोनों पक्के दोस्त बन गए। वे रोज़ तालाब में साथ नहाते और खेलते।
एक दिन एक किसान ने कुत्ते को पहचान लिया—वह उसका खोया हुआ कुत्ता "बंटी" था—और वह उसे घर ले गया। जुदाई में दोनों ने खाना-पीना छोड़ दिया। अंत में किसान ने बंटी को छोड़ दिया, और बंटी भागकर गजराज के पास लौट आया। महावत और किसान भी मित्र बन गए।`,
    solutionEn: `✅ Let Us Think and Reflect
• Analogy 1: mahout : kind :: Gajaraj : sad / lonely
• Analogy 2: Gajaraj : Buntee :: mahout : farmer
• Why did both stop eating? Because they missed each other deeply after being separated.
• What did the farmer do? He realised their true friendship and untied Buntee so the dog could return to Gajaraj.

✅ Let Us Learn — Opposites & Grammar
• Crossword Opposites: started→finished, appeared→disappeared, cruel→kind, happy→distressed/sad, ignored→touched, hate→love, cried→laughed, awake→asleep, calm→worried, lost→found.
• Past Tenses: Simple Past (ate, ran), Past Progressive (was eating, were playing), Past Perfect (had finished).
• Conjunctions: "neither...nor" (negative pair) and "either...or" (choice between two).`,
    solutionHi: `✅ सोचें और समझें
• उपमा: mahout : kind :: Gajaraj : lonely/sad; Gajaraj : Buntee :: mahout : farmer।
• दोनों ने खाना क्यों छोड़ा? क्योंकि वे एक-दूसरे को बहुत याद कर रहे थे।
• विलोम शब्द: finished, disappeared, kind, distressed/sad, touched, love, laughed, asleep, worried, found।
• काल: Simple Past, Past Progressive, Past Perfect। 'neither...nor' (न तो... न ही), 'either...or' (या तो... या)।`,
    keyPointsEn: [
      'Origin: Adapted from a traditional Jataka tale by Subba Rao.',
      'Characters: Gajaraj (elephant), Buntee (dog), kind mahout, farmer.',
      'Real-life example in chapter: Elephant Tarra and dog Bella.',
    ],
    keyPointsHi: [
      'स्रोत: जातक कथा (लेखक: सुब्बा राव)।',
      'पात्र: गजराज (हाथी), बंटी (कुत्ता), दयालु महावत और किसान।',
      'वास्तविक उदाहरण: हाथी तारा और कुत्ता बेला की दोस्ती।',
    ],
    formulaOrRule: 'neither ... nor = negative both | either ... or = choice of one',
    mcqs: [
      {
        id: 'p_c6_4_1',
        questionEn: 'What was the name of the stray dog who befriended Gajaraj?',
        questionHi: 'गजराज से दोस्ती करने वाले कुत्ते का असली नाम क्या था?',
        optionsEn: ['Tommy', 'Buntee', 'Moti', 'Bella'],
        optionsHi: ['टॉमी', 'बंटी', 'मोती', 'बेला'],
        correctIndex: 1,
        explanationEn: 'The farmer recognised the dog as his lost pet named Buntee.',
        explanationHi: 'किसान ने उसे अपने खोए हुए कुत्ते "बंटी" के रूप में पहचाना।',
      },
      {
        id: 'p_c6_4_2',
        questionEn: 'Why did both Gajaraj and Buntee stop eating?',
        questionHi: 'गजराज और बंटी दोनों ने खाना क्यों बंद कर दिया?',
        optionsEn: ['Food was bad', 'They had fever', 'They missed each other', 'They were angry'],
        optionsHi: ['खाना खराब था', 'उन्हें बुखार था', 'वे एक-दूसरे को याद कर रहे थे', 'वे नाराज़ थे'],
        correctIndex: 2,
        explanationEn: 'Separation made both friends sad so they lost appetite.',
        explanationHi: 'बिछड़ने के दुख में दोनों ने खाना बंद कर दिया।',
      },
      {
        id: 'p_c6_4_3',
        questionEn: '"The Unlikely Best Friends" is adapted from which ancient collection?',
        questionHi: 'यह कहानी किस प्राचीन कथा संग्रह से प्रेरित है?',
        optionsEn: ['Panchatantra', 'Jataka Tales', 'Arabian Nights', 'Hitopadesha'],
        optionsHi: ['पंचतंत्र', 'जातक कथाएँ', 'अरेबियन नाइट्स', 'हितोपदेश'],
        correctIndex: 1,
        explanationEn: 'The story is adapted from a Jataka tale.',
        explanationHi: 'यह कहानी जातक कथा से ली गई है।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u2_ch5',
    unitNumber: 2,
    unitTitle: 'Friendship',
    unitTitleHi: 'मित्रता',
    chapterNo: 5,
    title: 'Unit 2 · Ch 2: A Friend\'s Prayer (Poem)',
    titleHi: 'यूनिट 2 · पाठ 2: A Friend\'s Prayer (मित्र की प्रार्थना)',
    author: 'Jill Wolf',
    pages: 'pp. 52–58 (Transcript p. 72)',
    genre: 'poem',
    bookNotesEn: `📖 Poem Summary (Jill Wolf)
The poet prays that friendship always remains the most important thing in life. Feeling blessed by special friends, the speaker wants to do more than just share hopes and plans—to use the heart to see clearly, never judge friends from afar, and love them exactly as they are.

🎧 Listening Transcript (p. 72)
Ajay and Dhiraj go to a shop and buy a comic book to read together on the park bench.`,
    bookNotesHi: `📖 कविता का सारांश (जिल वुल्फ)
कवि प्रार्थना करते हैं कि जीवन में मित्रता हमेशा सबसे महत्वपूर्ण रहे। वे खुद को धन्य मानते हैं और केवल योजनाएँ बाँटने के बजाय दिल से दोस्तों को समझना चाहते हैं, दूर से उनकी आलोचना न करें और उन्हें वैसे ही स्वीकार कर प्यार करें जैसे वे हैं।

🎧 Transcript (पृ. 72): अजय और धीरज एक कॉमिक बुक खरीदकर पार्क की बेंच पर साथ पढ़ते हैं।`,
    solutionEn: `✅ Let Us Think and Reflect
• MCQ: The speaker is B. caring and B. thoughtful.
• Words similar to "blessed": grateful, thankful, fortunate.
• Qualities of a true friend: loyal, helpful, kind, caring, honest.
• Listening (p. 72): Ajay and Dhiraj bought a comic book to read on the park bench.`,
    solutionHi: `✅ मुख्य उत्तर
• MCQ: कवि B. caring (परवाह करने वाले) और B. thoughtful (विचारशील) हैं।
• 'blessed' के समानार्थी: grateful, thankful (आभारी/धन्य)।
• अच्छे मित्र के गुण: ईमानदार, दयालु, मददगार, वफादार।`,
    keyPointsEn: [
      'Poet: Jill Wolf — True friendship accepts friends as they are.',
      'Listening fact: Ajay & Dhiraj buy a comic book.',
    ],
    keyPointsHi: [
      'कवि: जिल वुल्फ — सच्ची दोस्ती दोस्तों को बिना किसी शर्त के स्वीकार करती है।',
    ],
    mcqs: [
      {
        id: 'p_c6_5_1',
        questionEn: 'Who wrote the poem "A Friend\'s Prayer"?',
        questionHi: '"A Friend\'s Prayer" कविता किसने लिखी है?',
        optionsEn: ['Sudha Murty', 'Jill Wolf', 'Georgia Heard', 'Daphne Lister'],
        optionsHi: ['सुधा मूर्ति', 'जिल वुल्फ', 'जॉर्जिया हर्ड', 'डैफने लिस्टर'],
        correctIndex: 1,
        explanationEn: 'Jill Wolf is the poet of "A Friend\'s Prayer".',
        explanationHi: '"A Friend\'s Prayer" की कवयित्री Jill Wolf हैं।',
      },
      {
        id: 'p_c6_5_2',
        questionEn: 'What does the speaker want to use in order to truly see friends?',
        questionHi: 'कवि दोस्तों को सही तरह से देखने के लिए किसका उपयोग करना चाहते हैं?',
        optionsEn: ['Binoculars', 'Their heart', 'A mirror', 'Spectacles'],
        optionsHi: ['दूरबीन', 'अपना दिल (Heart)', 'दर्पण', 'चश्मा'],
        correctIndex: 1,
        explanationEn: 'The speaker prays to "use my heart to see" instead of judging from afar.',
        explanationHi: 'कवि अपने दिल से दोस्तों को समझने की प्रार्थना करते हैं।',
      },
      {
        id: 'p_c6_5_3',
        questionEn: 'In the listening transcript, what do Ajay and Dhiraj buy?',
        questionHi: 'सुनने के अंश में अजय और धीरज क्या खरीदते हैं?',
        optionsEn: ['Ice cream', 'Comic book', 'Football', 'Paint box'],
        optionsHi: ['आइसक्रीम', 'कॉमिक बुक', 'फुटबॉल', 'पेंट बॉक्स'],
        correctIndex: 1,
        explanationEn: 'Ajay and Dhiraj buy a comic book to read on the park bench.',
        explanationHi: 'दोनों पार्क बेंच पर पढ़ने के लिए एक कॉमिक बुक खरीदते हैं।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u2_ch6',
    unitNumber: 2,
    unitTitle: 'Friendship',
    unitTitleHi: 'मित्रता',
    chapterNo: 6,
    title: 'Unit 2 · Ch 3: The Chair (+ Save Water Poster)',
    titleHi: 'यूनिट 2 · पाठ 3: The Chair (कुर्सी)',
    author: 'Poorvi Textbook Story',
    pages: 'pp. 59–70 (Transcript p. 73, Poster p. 74)',
    genre: 'story',
    bookNotesEn: `📖 Story Summary
Mario loved boasting that he had tons of friends at school. His grandfather bet him a fruit chaat that most of them were not true friends, and gave him an "invisible magic chair" from the attic. When Mario tried sitting on it at school, he fell flat twice while classmates laughed. Determined, he tried a third time—and remained suspended mid-air! Looking back, he realised his three true friends—Guneet, Asma, and Deepa—were holding him up!

📝 Vocabulary
• showed off (boasted) • accepted (agreed) • readily (willingly) • attic (top storage room) • invisible (cannot be seen) • determined (firmly decided).

💧 Bonus Poster (p. 74): Save Water — turn off taps, fix leaks, reuse rainwater.`,
    bookNotesHi: `📖 कहानी का सारांश
मारियो को शेखी बघारने की आदत थी कि उसके बहुत दोस्त हैं। दादाजी ने फ्रूट चाट की शर्त लगाकर उसे अटारी से एक "अदृश्य जादुई कुर्सी" दी। स्कूल में बैठने की कोशिश में वह दो बार गिरा और ज़्यादातर बच्चे हँसे। तीसरी बार वह हवा में ही बैठा रह गया—क्योंकि उसके तीन सच्चे दोस्त गुनीत, अस्मा और दीपा उसे थामे हुए थे!`,
    solutionEn: `✅ Key Exercise Answers
• MCQ: Mario is A. strong-willed (determined).
• True friends who held Mario up: Guneet, Asma, and Deepa.
• Bet prize: fruit chaat.
• Root Words & Suffixes: friend+ly, sudden+ly, talk+ing, carry+ing, call+ed, show+ed; magical, careful/caring, celebration, laughing/laughed, wonderful, helpful, friendship, courageous.
• Transcript (p. 73): Story about Manu and Monika.`,
    solutionHi: `✅ मुख्य उत्तर
• MCQ: मारियो A. strong-willed (दृढ़ निश्चयी) है।
• तीन सच्चे दोस्त: गुनीत, अस्मा और दीपा।
• शर्त का इनाम: फ्रूट चाट (fruit chaat)।
• प्रत्यय (Suffixes): friendly, suddenly, talking, magical, wonderful, helpful, friendship, courageous।`,
    keyPointsEn: [
      'Three true friends: Guneet, Asma, and Deepa.',
      'Grandfather bet a fruit chaat to teach Mario who real friends are.',
      'Suffixes (-ly, -ful, -ship, -ous) form new parts of speech.',
    ],
    keyPointsHi: [
      'मारियो के तीन सच्चे दोस्त: गुनीत, अस्मा और दीपा।',
      'दादाजी ने फ्रूट चाट की शर्त लगाई थी।',
    ],
    mcqs: [
      {
        id: 'p_c6_6_1',
        questionEn: 'Who were Mario\'s three true friends who held him up?',
        questionHi: 'मारियो को सहारा देने वाले तीन सच्चे दोस्त कौन थे?',
        optionsEn: [
          'Guneet, Asma, and Deepa',
          'Ajay, Dhiraj, and Manu',
          'Rama, Surya, and Prabhat',
          'Amber, Viktor, and Maya',
        ],
        optionsHi: [
          'गुनीत, अस्मा और दीपा',
          'अजय, धीरज और मनु',
          'रामा, सूर्य और प्रभात',
          'अंबर, विक्टर और माया',
        ],
        correctIndex: 0,
        explanationEn: 'Guneet, Asma, and Deepa caught and held Mario up on his third attempt.',
        explanationHi: 'गुनीत, अस्मा और दीपा ने तीसरी बार मारियो को गिरने से बचाकर थाम लिया।',
      },
      {
        id: 'p_c6_6_2',
        questionEn: 'What did Mario\'s grandfather bet with him?',
        questionHi: 'दादाजी ने मारियो से किस चीज़ की शर्त लगाई थी?',
        optionsEn: ['Chocolates', 'Fruit chaat', 'A bicycle', 'Story books'],
        optionsHi: ['चॉकलेट', 'फ्रूट चाट', 'साइकिल', 'कहानियों की किताबें'],
        correctIndex: 1,
        explanationEn: 'Grandfather bet Mario a fruit chaat.',
        explanationHi: 'दादाजी ने फ्रूट चाट की शर्त लगाई थी।',
      },
      {
        id: 'p_c6_6_3',
        questionEn: 'Which word means a storage room just under the roof of a house?',
        questionHi: 'घर की छत के नीचे बने सामान रखने के कमरे को क्या कहते हैं?',
        optionsEn: ['Yard', 'Attic', 'Stable', 'Cellar'],
        optionsHi: ['Yard', 'Attic', 'Stable', 'Cellar'],
        correctIndex: 1,
        explanationEn: 'Grandfather brought the "invisible chair" down from the attic.',
        explanationHi: 'अटारी (Attic) छत के ठीक नीचे का कमरा होता है।',
      },
    ],
  },

  // ===================== UNIT 3: NURTURING NATURE =====================
  {
    id: 'poorvi_c6_u3_ch7',
    unitNumber: 3,
    unitTitle: 'Nurturing Nature',
    unitTitleHi: 'प्रकृति का संरक्षण',
    chapterNo: 7,
    title: 'Unit 3 · Ch 1: Neem Baba',
    titleHi: 'यूनिट 3 · पाठ 1: Neem Baba (नीम बाबा)',
    author: 'S. I. Farooqi',
    pages: 'pp. 75–84 (Transcript p. 101)',
    genre: 'dialogue',
    bookNotesEn: `📖 Summary (Personified Dialogue)
A girl named Amber talks with Neem Baba (the neem tree). Born millions of years ago in North India or Myanmar, neem is called Arishta, Nimba, and Nimbaca in Sanskrit. The name "Neem" came from Iranians, and its scientific name Azadirachta indica comes from Persian "Azad Darakhte Hindi".
Scientists honour it as: "bitter grace of God", "nature's gift to man", "cleanliness-parting tree", "magic tree", and "tree of the twentieth century".
Uses: twigs clean teeth, leaves heal measles/germs, bark treats cough, flowers make eye kajal, seed powder protects crops from locusts/termites & stops mosquito breeding, stores grains safely, makes soaps/toothpastes, gives termite-proof wood and purifies air.

🎧 Listening Transcript (p. 101): Peepal Baba started planting trees at age 11 in Pune.`,
    bookNotesHi: `📖 सारांश (संवाद — लेखक: एस. आई. फ़ारूक़ी)
अंबर नामक बच्ची नीम के पेड़ (नीम बाबा) से बात करती है। नीम की उत्पत्ति लाखों वर्ष पहले उत्तर भारत / म्यांमार में हुई। संस्कृत में इसके नाम हैं—अरिष्ट, निम्ब, निम्बका। ईरानियों ने "नीम" नाम दिया। वैज्ञानिक नाम Azadirachta indica (फ़ारसी "आज़ाद दरख्ते हिंदी" से)।
उपयोग: दातुन, खसरा/कीटाणु रोधी पत्तियाँ, खाँसी की छाल, आँखों का काजल, फसलों व अनाज को टिड्डियों/दीमक से बचाना, मच्छर रोकना और हवा शुद्ध करना।
🎧 Transcript (पृ. 101): पीपल बाबा ने 11 साल की उम्र में पुणे से पेड़ लगाना शुरू किया।`,
    solutionEn: `✅ Let Us Learn — Compound Words & Verbs
• Open compounds: neem oil, well known, well trained, seed powder
• Closed compounds: something, childhood, grandmother
• Hyphenated compounds: cleanliness-parting, thought-provoking
• Irregular Verb Match: become→became, find→found, make→made, discover→discovered, tell→told, give→gave.`,
    solutionHi: `✅ व्याकरण — समास शब्द (Compound Words) और क्रियाएँ
• Open: neem oil, well known, well trained, seed powder
• Closed: something, childhood, grandmother
• Hyphenated: cleanliness-parting, thought-provoking
• Verb Forms: become–became, find–found, make–made, discover–discovered, tell–told, give–gave।`,
    keyPointsEn: [
      'Scientific name of Neem: Azadirachta indica.',
      'Sanskrit names: Arishta, Nimba, Nimbaca; Iranian origin of "Neem".',
      'Known as "tree of the twentieth century" and "magic tree".',
    ],
    keyPointsHi: [
      'नीम का वैज्ञानिक नाम: Azadirachta indica।',
      'संस्कृत नाम: अरिष्ट, निम्ब, निम्बका।',
      'पीपल बाबा ने 11 वर्ष की आयु में पुणे से वृक्षारोपण शुरू किया।',
    ],
    mcqs: [
      {
        id: 'p_c6_7_1',
        questionEn: 'What is the scientific name of the neem tree?',
        questionHi: 'नीम के पेड़ का वैज्ञानिक नाम क्या है?',
        optionsEn: ['Ficus religiosa', 'Azadirachta indica', 'Mangifera indica', 'Ocimum tenuiflorum'],
        optionsHi: ['Ficus religiosa', 'Azadirachta indica', 'Mangifera indica', 'Ocimum tenuiflorum'],
        correctIndex: 1,
        explanationEn: 'Azadirachta indica comes from the Persian phrase "Azad Darakhte Hindi".',
        explanationHi: 'नीम का वैज्ञानिक नाम Azadirachta indica है।',
      },
      {
        id: 'p_c6_7_2',
        questionEn: 'Which people gave the tree its popular name "Neem"?',
        questionHi: 'नीम को यह नाम किन लोगों ने दिया था?',
        optionsEn: ['Greeks', 'Iranians', 'Romans', 'Chinese'],
        optionsHi: ['यूनानी', 'ईरानी (Iranians)', 'रोमन', 'चीनी'],
        correctIndex: 1,
        explanationEn: 'The name "Neem" was given by the Iranians.',
        explanationHi: '"Neem" नाम ईरानियों द्वारा दिया गया था।',
      },
      {
        id: 'p_c6_7_3',
        questionEn: 'Which of these is a hyphenated compound word?',
        questionHi: 'इनमें से कौन-सा हाइफ़नेटेड (hyphenated) यौगिक शब्द है?',
        optionsEn: ['childhood', 'neem oil', 'cleanliness-parting', 'grandmother'],
        optionsHi: ['childhood', 'neem oil', 'cleanliness-parting', 'grandmother'],
        correctIndex: 2,
        explanationEn: '"cleanliness-parting" connects two words using a hyphen (-).',
        explanationHi: '"cleanliness-parting" में दोनों शब्दों के बीच हाइफ़न (-) लगा है।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u3_ch8',
    unitNumber: 3,
    unitTitle: 'Nurturing Nature',
    unitTitleHi: 'प्रकृति का संरक्षण',
    chapterNo: 8,
    title: 'Unit 3 · Ch 2: What a Bird Thought (Poem)',
    titleHi: 'यूनिट 3 · पाठ 2: What a Bird Thought (पक्षी ने क्या सोचा)',
    author: 'Anonymous',
    pages: 'pp. 85–92 (Transcript p. 102)',
    genre: 'poem',
    bookNotesEn: `📖 Poem Summary (4 Stages of Expanding World)
1. Egg: A little bird first lived in a small, round, pale-blue shell and thought the whole world was made of it.
2. Nest: Next, it lived in a cosy straw nest with its mother and thought the world was made of straw.
3. Tree Leaves: Fluttering out, it saw green leaves everywhere and believed the world was made of leaves.
4. Sky & Beyond: Finally, flying beyond the tree for grown-up labours, the bird realised the world is huge—and still wonders how the whole world is made!

🎧 Listening Transcript (p. 102): Parrot named Paro — bright, fly, blue, trees, stories.`,
    bookNotesHi: `📖 कविता का सारांश (पक्षी की बढ़ती दुनिया — 4 चरण)
1. अंडा (pale-blue round shell) → 2. तिनकों का घोंसला (straw nest) → 3. हरे पत्ते (green leaves) → 4. खुले आसमान में उड़ान (labour/grown-up life)। हर चरण में पक्षी की समझ बढ़ती जाती है।`,
    solutionEn: `✅ Key Answers
• Stage words: round, straw, leaves, flew.
• MCQ: Nest was made of B. straw · "I said" means C. spoke.
• Rhyming words: well–shell, other–mother, find–blind, labours–neighbours.
• Vocabulary: pale (light colour), fluttered (moved lightly and quickly), at length (finally), labour (hard work).`,
    solutionHi: `✅ मुख्य उत्तर
• 4 चरण शब्द: round, straw, leaves, flew।
• MCQ: घोंसला B. straw (तिनकों) से बना था; "I said" = C. spoke।
• तुकांत शब्द: well–shell, other–mother, find–blind, labours–neighbours।`,
    keyPointsEn: [
      'Expanding world sequence: pale-blue shell → straw nest → green leaves → wide sky.',
      'Parrot in listening transcript is named Paro.',
    ],
    keyPointsHi: [
      'क्रम: नीला अंडा → तिनकों का घोंसला → हरे पत्ते → खुला आकाश।',
    ],
    mcqs: [
      {
        id: 'p_c6_8_1',
        questionEn: 'What was the bird\'s nest made of?',
        questionHi: 'पक्षी का घोंसला किस चीज़ से बना था?',
        optionsEn: ['Mud', 'Straw', 'Stone', 'Cotton'],
        optionsHi: ['मिट्टी', 'तिनकों (Straw)', 'पत्थर', 'रुई'],
        correctIndex: 1,
        explanationEn: 'The bird lived next in a little nest made of straw.',
        explanationHi: 'पक्षी का दूसरा घर तिनकों (straw) से बना घोंसला था।',
      },
      {
        id: 'p_c6_8_2',
        questionEn: 'Which word in the poem rhymes with "labours"?',
        questionHi: 'कविता में "labours" का तुकांत शब्द कौन-सा है?',
        optionsEn: ['mother', 'neighbours', 'leaves', 'shell'],
        optionsHi: ['mother', 'neighbours', 'leaves', 'shell'],
        correctIndex: 1,
        explanationEn: 'In stanza 4, "labours" rhymes with "neighbours".',
        explanationHi: 'चौथे पद्य में "labours" का तुकांत शब्द "neighbours" है।',
      },
      {
        id: 'p_c6_8_3',
        questionEn: 'What does the word "fluttered" mean?',
        questionHi: '"fluttered" शब्द का अर्थ क्या है?',
        optionsEn: ['Slept deeply', 'Moved lightly and quickly', 'Sang loudly', 'Dug a hole'],
        optionsHi: ['गहरी नींद सोना', 'हल्के और तेज़ी से हिलना/उड़ना', 'ज़ोर से गाना', 'गड्ढा खोदना'],
        correctIndex: 1,
        explanationEn: '"Fluttered" means moved lightly and quickly (like small wings).',
        explanationHi: 'Fluttered का अर्थ पंख फड़फड़ाकर हल्के-तेज़ उड़ना है।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u3_ch9',
    unitNumber: 3,
    unitTitle: 'Nurturing Nature',
    unitTitleHi: 'प्रकृति का संरक्षण',
    chapterNo: 9,
    title: 'Unit 3 · Ch 3: Spices that Heal Us',
    titleHi: 'यूनिट 3 · पाठ 3: Spices that Heal Us (औषधीय मसाले)',
    author: 'Letter from Daadi',
    pages: 'pp. 93–100 (Transcript p. 102)',
    genre: 'letter',
    bookNotesEn: `📖 Summary (Daadi's Letter to Vikram & Vaibhavi)
Indian kitchen spices act as natural home remedies:
• Haldi (Turmeric): energy, digestion, body pain.
• Methi (Fenugreek): sugar level & body weight control.
• Jeera (Cumin): digestion & sleeplessness.
• Heeng (Asafoetida): gas, cough & cold.
• Dalchini (Cinnamon) & Laung (Clove): toothache relief.
• Adrak (Ginger): cough/cold & pain (used for 4000+ years).
• Kali mirch (Black pepper): digestion & body pain.
• Saunf (Fennel) & Ajwain (Carom): digestion.
• Elaichi (Cardamom): digestion, respiratory troubles & bad breath.

🎧 Listening Transcript (p. 102): Tulsi — "Queen of Herbs" (basil family), controls glucose & cholesterol, aids breathing/digestion, used in mouthwash/toothpaste/sanitisers.`,
    bookNotesHi: `📖 सारांश (दादी का विक्रम और वैभवी के नाम पत्र)
• हल्दी: ऊर्जा, पाचन, शरीर दर्द • मेथी: शुगर व वज़न नियंत्रण • जीरा: पाचन व अच्छी नींद • हींग: गैस, खाँसी-जुकाम • दालचीनी व लौंग: दाँत दर्द • अदरक: सर्दी-जुकाम व दर्द (4000+ वर्षों से उपयोगी) • काली मिर्च: पाचन व दर्द • सौंफ व अजवायन: पाचन • इलायची: पाचन, श्वास व मुँह की बदबू।
🎧 Tulsi (तुलसी) — "जड़ी-बूटियों की रानी (Queen of Herbs)"।`,
    solutionEn: `✅ Key Answers
• MCQ: Which spice is NOT used for body pain? → 2. Fennel seeds (saunf).
• Modal Verbs Grammar:
  may = polite suggestion/possibility · should = advice · can = ability · must = strong compulsion · need to = necessity · used to = past habit.`,
    solutionHi: `✅ मुख्य उत्तर
• कौन-सा मसाला शरीर दर्द के लिए नहीं है? → 2. सौंफ (Fennel seeds)।
• Modal Verbs: may (संभावना/सुझाव), should (सलाह), can (क्षमता), must (अनिवार्यता), need to (आवश्यकता), used to (पुरानी आदत)।`,
    keyPointsEn: [
      'Clove (laung) and cinnamon (dalchini) relieve toothache.',
      'Tulsi is hailed as the "Queen of Herbs".',
      'Ginger (adrak) has been used in India for over 4000 years.',
    ],
    keyPointsHi: [
      'दाँत दर्द में लौंग और दालचीनी उपयोगी हैं।',
      'तुलसी को "Queen of Herbs" कहते हैं।',
    ],
    mcqs: [
      {
        id: 'p_c6_9_1',
        questionEn: 'Which spices are helpful for relieving toothache?',
        questionHi: 'दाँत दर्द में आराम देने वाले मसाले कौन-से हैं?',
        optionsEn: ['Fennel and cumin', 'Cinnamon and clove', 'Turmeric and methi', 'Cardamom and ajwain'],
        optionsHi: ['सौंफ और जीरा', 'दालचीनी और लौंग', 'हल्दी और मेथी', 'इलायची और अजवायन'],
        correctIndex: 1,
        explanationEn: 'Daadi explains that cinnamon (dalchini) and clove (laung) help with toothache.',
        explanationHi: 'दालचीनी और लौंग दाँत के दर्द में राहत देते हैं।',
      },
      {
        id: 'p_c6_9_2',
        questionEn: 'Which plant is called the "Queen of Herbs" in the listening transcript?',
        questionHi: 'किस पौधे को "Queen of Herbs" (जड़ी-बूटियों की रानी) कहा जाता है?',
        optionsEn: ['Mint', 'Tulsi', 'Aloe vera', 'Coriander'],
        optionsHi: ['पुदीना', 'तुलसी', 'एलोवेरा', 'धनिया'],
        correctIndex: 1,
        explanationEn: 'Tulsi (holy basil) is celebrated as the Queen of Herbs.',
        explanationHi: 'तुलसी को जड़ी-बूटियों की रानी कहा जाता है।',
      },
      {
        id: 'p_c6_9_3',
        questionEn: 'Which modal verb expresses strong advice?',
        questionHi: 'सलाह देने के लिए कौन-सी modal verb का उपयोग होता है?',
        optionsEn: ['should', 'used to', 'can', 'might'],
        optionsHi: ['should', 'used to', 'can', 'might'],
        correctIndex: 0,
        explanationEn: '"Should" is used to give advice (e.g., You should drink warm water).',
        explanationHi: 'सलाह देने के लिए "should" का प्रयोग किया जाता है।',
      },
    ],
  },

  // ===================== UNIT 4: SPORTS AND WELLNESS =====================
  {
    id: 'poorvi_c6_u4_ch10',
    unitNumber: 4,
    unitTitle: 'Sports and Wellness',
    unitTitleHi: 'खेल और स्वास्थ्य',
    chapterNo: 10,
    title: 'Unit 4 · Ch 1: Change of Heart',
    titleHi: 'यूनिट 4 · पाठ 1: Change of Heart (हृदय परिवर्तन)',
    author: 'Poorvi Textbook Story',
    pages: 'pp. 103–114 (Transcript p. 128)',
    genre: 'story',
    bookNotesEn: `📖 Story Summary
Prabhat hated losing and cheated on the scoreboard during the last-Friday badminton match against relaxed new student Surya. Though he won, Prabhat couldn't feel happy. Watching Surya cheerfully try and miss basketball shots for ten minutes taught him real sporting spirit: enjoying the game matters more than winning or losing.

🏅 Bio-sketches in Chapter
• Deepika Kumari: Archer from Jharkhand; won 2010 Commonwealth Games gold.
• Neeraj Chopra: Javelin thrower from Khandra (Haryana); first Asian Olympic gold in javelin, Paris 2024 silver.

🎧 Listening Transcript (p. 128): Friday matches (chess, kho-kho, badminton); Sarita–Nupur chosen for chess, Vani scorekeeper, Xydium Sports Club sponsor, Class VI-B vs VI-D kho-kho.`,
    bookNotesHi: `📖 कहानी का सारांश
प्रभात को हारना बिल्कुल पसंद नहीं था और उसने नए छात्र सूर्य के खिलाफ बैडमिंटन स्कोरबोर्ड पर बेईमानी की। जीतने के बाद भी वह खुश नहीं हो सका। बाद में उसने सूर्य को बास्केटबॉल में खुशी-खुशी खेलते देखा और समझा कि असली खेल भावना जीत-हार से ऊपर खेल का आनंद लेना है।
🏅 खिलाड़ी: दीपिका कुमारी (तीरंदाज़, झारखंड — 2010 CWG स्वर्ण) और नीरज चोपड़ा (भाला फेंक, खंडरा, हरियाणा — ओलंपिक स्वर्ण व पेरिस 2024 रजत)।`,
    solutionEn: `✅ Key Answers
• MCQ: Prabhat was C. afraid of losing · After cheating he felt B. unhappy.
• Word-splitting game: BADMINTON → BAD, ADMIN, MINT, IN, TON, ON.
• Grammar: Past Perfect (had + V3) vs Simple Past (V2) vs Past Progressive (was/were + V-ing).`,
    solutionHi: `✅ मुख्य उत्तर
• MCQ: प्रभात C. हारने से डरता था (afraid of losing); बाद में उसे B. दुख (unhappy) हुआ।
• शब्द-विभाजन: BADMINTON → BAD, ADMIN, MINT, IN, TON, ON।
• व्याकरण: Past Perfect (had + V3) — जो काम पहले पूरा हो चुका हो।`,
    keyPointsEn: [
      'True sporting spirit = enjoying the game honestly, not cheating to win.',
      'Deepika Kumari (archery, Jharkhand) & Neeraj Chopra (javelin, Haryana).',
      'Past Perfect formula: Subject + had + V3.',
    ],
    keyPointsHi: [
      'सच्ची खेल भावना: ईमानदारी से खेल का आनंद लेना।',
      'दीपिका कुमारी (तीरंदाज़ी) व नीरज चोपड़ा (भाला फेंक)।',
    ],
    formulaOrRule: 'Past Perfect = Subject + had + Past Participle (V3)',
    mcqs: [
      {
        id: 'p_c6_10_1',
        questionEn: 'Against whom did Prabhat cheat on the badminton scoreboard?',
        questionHi: 'प्रभात ने बैडमिंटन स्कोरबोर्ड पर किसके खिलाफ बेईमानी की?',
        optionsEn: ['Vani', 'Surya', 'Sarita', 'Nupur'],
        optionsHi: ['वाणी', 'सूर्य', 'सरिता', 'नूपुर'],
        correctIndex: 1,
        explanationEn: 'Prabhat cheated against Surya, a relaxed new student.',
        explanationHi: 'प्रभात ने नए छात्र सूर्य के खिलाफ स्कोर बदलकर बेईमानी की थी।',
      },
      {
        id: 'p_c6_10_2',
        questionEn: 'Which sport is Deepika Kumari famous for?',
        questionHi: 'दीपिका कुमारी किस खेल के लिए प्रसिद्ध हैं?',
        optionsEn: ['Badminton', 'Archery', 'Javelin', 'Swimming'],
        optionsHi: ['बैडमिंटन', 'तीरंदाज़ी (Archery)', 'भाला फेंक', 'तैराकी'],
        correctIndex: 1,
        explanationEn: 'Deepika Kumari is a celebrated archer from Jharkhand who won gold at the 2010 CWG.',
        explanationHi: 'दीपिका कुमारी झारखंड की प्रसिद्ध तीरंदाज़ हैं।',
      },
      {
        id: 'p_c6_10_3',
        questionEn: 'Which Indian state is javelin star Neeraj Chopra from?',
        questionHi: 'नीरज चोपड़ा किस राज्य से हैं?',
        optionsEn: ['Punjab', 'Haryana', 'Gujarat', 'Odisha'],
        optionsHi: ['पंजाब', 'हरियाणा', 'गुजरात', 'ओडिशा'],
        correctIndex: 1,
        explanationEn: 'Neeraj Chopra hails from Khandra village in Haryana.',
        explanationHi: 'नीरज चोपड़ा हरियाणा के खंडरा गाँव से हैं।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u4_ch11',
    unitNumber: 4,
    unitTitle: 'Sports and Wellness',
    unitTitleHi: 'खेल और स्वास्थ्य',
    chapterNo: 11,
    title: 'Unit 4 · Ch 2: The Winner (Poem)',
    titleHi: 'यूनिट 4 · पाठ 2: The Winner (विजेता)',
    author: 'Georgia Heard',
    pages: 'pp. 115–121',
    genre: 'poem',
    bookNotesEn: `📖 Poem Summary (Georgia Heard)
Children play ball joyfully next to a creek in the neighbour's field. They run fast until they are breathless. As evening turns black, the cold grass aches their feet, trees creep close, and darkness falls—"game's over. Night wins!"

✨ Poetic Device: Personification ("Night wins!" gives Night a human action—winning a game).`,
    bookNotesHi: `📖 कविता का सारांश (जॉर्जिया हर्ड)
बच्चे पड़ोसी के मैदान में नाले के पास गेंद खेलते हैं जब तक शाम गहरी काली नहीं हो जाती, घास ठंडी नहीं पड़ती और रात नहीं जीत जाती ("Night wins!")।
अलंकार: मानवीकरण (Personification) — रात को मनुष्य की तरह विजेता दिखाया गया है।`,
    solutionEn: `✅ Key Answers
• MCQ 1: C. running fast results in being breathless.
• MCQ 2: A. time for play has ended.
• Sports Riddles Answers: 1. Football · 2. Kabaddi · 3. Swimming · 4. Yoga / Breathing Exercise.`,
    solutionHi: `✅ मुख्य उत्तर
• MCQ: C. तेज़ दौड़ने से साँस फूल जाती है; A. खेलने का समय समाप्त हो गया है।
• पहेलियों के उत्तर: 1. फुटबॉल, 2. कबड्डी, 3. तैराकी, 4. योग/प्राणायाम।`,
    keyPointsEn: [
      'Poet: Georgia Heard; literary device: Personification ("Night wins!").',
      'Riddle answers: Football, Kabaddi, Swimming, Yoga.',
    ],
    keyPointsHi: [
      'कवयित्री: जॉर्जिया हर्ड; अलंकार: मानवीकरण ("Night wins!")।',
    ],
    mcqs: [
      {
        id: 'p_c6_11_1',
        questionEn: 'Who wins at the end of the poem "The Winner"?',
        questionHi: '"The Winner" कविता के अंत में कौन जीतता है?',
        optionsEn: ['The children', 'Night', 'The trees', 'The creek'],
        optionsHi: ['बच्चे', 'रात (Night)', 'पेड़', 'नाला'],
        correctIndex: 1,
        explanationEn: 'The poem ends with "game\'s over. Night wins!"',
        explanationHi: 'कविता का अंत होता है—खेल ख़त्म, रात जीत गई!',
      },
      {
        id: 'p_c6_11_2',
        questionEn: 'Which poetic device is used in "Night wins!"?',
        questionHi: '"Night wins!" में कौन-सा अलंकार है?',
        optionsEn: ['Simile', 'Personification', 'Alliteration', 'Rhyme'],
        optionsHi: ['उपमा', 'मानवीकरण (Personification)', 'अनुप्रास', 'तुकबंदी'],
        correctIndex: 1,
        explanationEn: 'Giving a non-living concept ("Night") the human quality of winning is personification.',
        explanationHi: 'रात को मानव की तरह विजेता बताना मानवीकरण अलंकार है।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u4_ch12',
    unitNumber: 4,
    unitTitle: 'Sports and Wellness',
    unitTitleHi: 'खेल और स्वास्थ्य',
    chapterNo: 12,
    title: 'Unit 4 · Ch 3: Yoga—A Way of Life',
    titleHi: 'यूनिट 4 · पाठ 3: Yoga—A Way of Life (योग: जीवन शैली)',
    author: 'Poorvi Informational Passage',
    pages: 'pp. 122–127 (Transcript p. 129, Riddles p. 130)',
    genre: 'article',
    bookNotesEn: `📖 Summary
Yoga originated in ancient India (Sanskrit root "yuj" = to join or unite body, mind & soul). Sage Patanjali compiled the Yoga Sutras.
• Benefits: flexibility, endurance, balance, reduces stress & anxiety, improves sleep, concentration, immunity & heart health.
• International Yoga Day: 21 June (UNGA adopted on 11 Dec 2014 with 193 member states).
• WHO mYoga App: launched 20 June 2021.
• Sindhu–Sarasvati seals (2700 BC) show yoga postures.

🎧 Transcript (p. 129): Grandfather is 65 years old; started yoga at age 16.
🧩 "Who Am I?" Riddles (p. 130): Seven (remove 's' = even) · Watermelon · Shadow · Eye.`,
    bookNotesHi: `📖 सारांश
योग की उत्पत्ति प्राचीन भारत में हुई (संस्कृत धातु "युज" = जोड़ना)। महर्षि पतंजलि ने "योग सूत्र" संकलित किए।
• अंतर्राष्ट्रीय योग दिवस: 21 जून (UNGA द्वारा 11 दिसंबर 2014 को स्वीकृत)।
• WHO mYoga ऐप: 20 जून 2021 को लॉन्च।
• लाभ: लचीलापन, सहनशक्ति, तनाव में कमी, बेहतर नींद, एकाग्रता व हृदय स्वास्थ्य।
🧩 पहेलियाँ (पृ. 130): Seven ('s' हटाओ तो even), तरबूज़, परछाई, आँख।`,
    solutionEn: `✅ Key Answers
• Grammar: practice (noun, e.g., daily practice) vs practise (verb, e.g., I practise yoga every morning).
• Transcript (p. 129): Grandfather is 65 yrs old and began yoga at age 16.
• Riddles: 1. Seven, 2. Watermelon, 3. Shadow, 4. Eye.`,
    solutionHi: `✅ मुख्य उत्तर
• practice (संज्ञा = अभ्यास) बनाम practise (क्रिया = अभ्यास करना)।
• दादाजी की आयु 65 वर्ष है; उन्होंने 16 वर्ष की आयु में योग शुरू किया था।`,
    keyPointsEn: [
      'Sanskrit root "yuj" means to join or unite; Sage Patanjali wrote Yoga Sutras.',
      'International Yoga Day = 21 June (adopted by UNGA 11 Dec 2014).',
      'WHO launched the mYoga app on 20 June 2021.',
    ],
    keyPointsHi: [
      'योग संस्कृत शब्द "युज" से बना है; महर्षि पतंजलि ने योग सूत्र लिखे।',
      'अंतर्राष्ट्रीय योग दिवस: 21 जून। WHO mYoga ऐप: 20 जून 2021।',
    ],
    mcqs: [
      {
        id: 'p_c6_12_1',
        questionEn: 'What does the Sanskrit root word "yuj" mean?',
        questionHi: 'संस्कृत शब्द "युज" (yuj) का क्या अर्थ है?',
        optionsEn: ['To run', 'To join or unite', 'To sleep', 'To fight'],
        optionsHi: ['दौड़ना', 'जोड़ना या एक करना', 'सोना', 'लड़ना'],
        correctIndex: 1,
        explanationEn: 'Yoga comes from Sanskrit "yuj", meaning to join or unite body and mind.',
        explanationHi: 'योग शब्द संस्कृत धातु "युज" से बना है जिसका अर्थ जोड़ना है।',
      },
      {
        id: 'p_c6_12_2',
        questionEn: 'Who compiled the ancient Yoga Sutras?',
        questionHi: '"योग सूत्र" (Yoga Sutras) का संकलन किसने किया था?',
        optionsEn: ['Aryabhata', 'Sage Patanjali', 'Chanakya', 'Valmiki'],
        optionsHi: ['आर्यभट्ट', 'महर्षि पतंजलि', 'चाणक्य', 'वाल्मीकि'],
        correctIndex: 1,
        explanationEn: 'Sage Patanjali systematically compiled the Yoga Sutras.',
        explanationHi: 'महर्षि पतंजलि ने योग सूत्र का संकलन किया था।',
      },
      {
        id: 'p_c6_12_3',
        questionEn: 'When is International Yoga Day celebrated every year?',
        questionHi: 'अंतर्राष्ट्रीय योग दिवस प्रतिवर्ष कब मनाया जाता है?',
        optionsEn: ['5 June', '21 June', '15 August', '29 August'],
        optionsHi: ['5 जून', '21 जून', '15 अगस्त', '29 अगस्त'],
        correctIndex: 1,
        explanationEn: '21 June is celebrated globally as International Yoga Day.',
        explanationHi: 'प्रतिवर्ष 21 जून को अंतर्राष्ट्रीय योग दिवस मनाया जाता है।',
      },
    ],
  },

  // ===================== UNIT 5: CULTURE AND TRADITION =====================
  {
    id: 'poorvi_c6_u5_ch13',
    unitNumber: 5,
    unitTitle: 'Culture and Tradition',
    unitTitleHi: 'संस्कृति और परंपरा',
    chapterNo: 13,
    title: 'Unit 5 · Ch 1: Hamara Bharat — Incredible India!',
    titleHi: 'यूनिट 5 · पाठ 1: Hamara Bharat (हमारा भारत)',
    author: 'Ek Bharat, Shreshtha Bharat Feature',
    pages: 'pp. 131–140 (Transcript p. 162)',
    genre: 'article',
    bookNotesEn: `📖 Summary — 4 Folk Arts in "Kalakritiyon ka Bharat"
• Aipan (Akanksha, Uttarakhand): Traditional rice flour paste art painted on geru (red clay) walls and floors.
• Dhokra (Priyaranjan, Odisha): 4,000-year-old lost-wax brass metal craft.
• Coconut Shell Craft (Chitra, Kerala): Biodegradable bowls, cups, and jewellery.
• Kondapalli Toys (Balamurali, Andhra Pradesh): 400-year-old soft wood toys joined with makku (tamarind seed & sawdust paste).
• Also mentioned: Madhubani painting (Bihar, natural colours).

🎧 Listening Transcript (p. 162): Sushil from Jabalpur, MP talks about Gakkad Bharta (roasted wheat balls + brinjal/tomato bharta + ghee).`,
    bookNotesHi: `📖 सारांश — "कलाकृतियों का भारत" की 4 प्रमुख लोक कलाएँ
• ऐपण (आकांक्षा, उत्तराखंड): गेरू मिट्टी पर चावल के पेस्ट से चित्रकारी।
• ढोकरा (प्रियरंजन, ओडिशा): 4000 वर्ष पुरानी पीतल शिल्प कला।
• नारियल खोल शिल्प (चित्रा, केरल): पर्यावरण-अनुकूल कटोरे व आभूषण।
• कोंडापल्ली खिलौने (बालमुरली, आंध्र प्रदेश): 400 वर्ष पुरानी लकड़ी व मक्कू (इमली के बीज+बुरादा) कला।
• मधुबनी पेंटिंग (बिहार)।
🎧 Transcript (पृ. 162): जबलपुर (म.प्र.) के सुशील — गक्कड़ भरता।`,
    solutionEn: `✅ Key Answers
• Sequence Words: to begin, first, then, after that, next, finally, at last.
• Grammar: Simple Present tense adds -s/-es with he, she, it (singular third person).
• Dish from MP transcript: Gakkad Bharta.`,
    solutionHi: `✅ मुख्य उत्तर
• क्रम-सूचक शब्द (Sequence words): first, then, next, after that, finally, at last।
• Simple Present: he/she/it के साथ क्रिया में -s/-es जुड़ता है।`,
    keyPointsEn: [
      'Aipan → Uttarakhand; Dhokra → Odisha; Coconut shell → Kerala; Kondapalli → Andhra Pradesh.',
      'Kondapalli paste "makku" = tamarind seed + sawdust.',
      'Madhubani painting belongs to Bihar.',
    ],
    keyPointsHi: [
      'ऐपण (उत्तराखंड), ढोकरा (ओडिशा), नारियल खोल (केरल), कोंडापल्ली (आंध्र प्रदेश)।',
      'मधुबनी पेंटिंग बिहार की प्रसिद्ध लोक कला है।',
    ],
    mcqs: [
      {
        id: 'p_c6_13_1',
        questionEn: 'Which state is famous for Aipan folk art?',
        questionHi: 'ऐपण (Aipan) लोक कला किस राज्य की प्रसिद्ध कला है?',
        optionsEn: ['Kerala', 'Uttarakhand', 'Odisha', 'Bihar'],
        optionsHi: ['केरल', 'उत्तराखंड', 'ओडिशा', 'बिहार'],
        correctIndex: 1,
        explanationEn: 'Akanksha presents Aipan, a traditional art of Uttarakhand using rice flour paste on geru.',
        explanationHi: 'ऐपण उत्तराखंड की पारंपरिक लोक कला है।',
      },
      {
        id: 'p_c6_13_2',
        questionEn: 'Dhokra metal craft from Odisha is about how many years old?',
        questionHi: 'ओडिशा की ढोकरा पीतल कला लगभग कितनी पुरानी है?',
        optionsEn: ['400 years', '1,000 years', '4,000 years', '100 years'],
        optionsHi: ['400 वर्ष', '1,000 वर्ष', '4,000 वर्ष', '100 वर्ष'],
        correctIndex: 2,
        explanationEn: 'Dhokra is a 4,000-year-old lost-wax brass metal craft from Odisha.',
        explanationHi: 'ढोकरा लगभग 4,000 वर्ष पुरानी पीतल शिल्प कला है।',
      },
      {
        id: 'p_c6_13_3',
        questionEn: 'Kondapalli toys come from which Indian state?',
        questionHi: 'कोंडापल्ली खिलौने किस राज्य से संबंधित हैं?',
        optionsEn: ['Andhra Pradesh', 'Tamil Nadu', 'Karnataka', 'Gujarat'],
        optionsHi: ['आंध्र प्रदेश', 'तमिलनाडु', 'कर्नाटक', 'गुजरात'],
        correctIndex: 0,
        explanationEn: 'Kondapalli wooden toys are a 400-year-old craft from Andhra Pradesh.',
        explanationHi: 'कोंडापल्ली खिलौने आंध्र प्रदेश के प्रसिद्ध खिलौने हैं।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u5_ch14',
    unitNumber: 5,
    unitTitle: 'Culture and Tradition',
    unitTitleHi: 'संस्कृति और परंपरा',
    chapterNo: 14,
    title: 'Unit 5 · Ch 2: The Kites (Poem)',
    titleHi: 'यूनिट 5 · पाठ 2: The Kites (पतंगें)',
    author: 'Daphne Lister',
    pages: 'pp. 141–150 (Transcript p. 163)',
    genre: 'poem',
    bookNotesEn: `📖 Poem Summary (Daphne Lister)
A child watches colourful kites fly high like birds and wishes to be small and light as air—to climb onto a kite, drift on its paper wings, hear wild wind songs, and look down across the park and rooftops while people below stare in wonder.

✨ Extra Facts
• Parts of a kite: nose, spine, cover, kite line, tail, reel.
• Types of kites: Parafoil, Delta, Rokkaku, Diamond-shaped, Box kite.
• 13th-century Marathi saint Namadeva called the kite "gudi".
🎧 Listening Transcript (p. 163): Kite festival in January (Makar Sankranti / Uttarayan in Gujarat, Rajasthan, Telangana; Punjab Baisakhi/Basant Panchami).`,
    bookNotesHi: `📖 कविता का सारांश (डैफने लिस्टर)
बच्चा हवा में रंग-बिरंगी पतंगों को चिड़ियों की तरह उड़ते देखता है और चाहता है कि वह हवा जितना हल्का होकर पतंग पर बैठ सके और ऊपर से पूरा पार्क व छतें देख सके।
पतंग के भाग: nose, spine, cover, kite line, tail, reel। मकर संक्रांति / उत्तरायण (जनवरी) में पतंग महोत्सव मनाया जाता है।`,
    solutionEn: `✅ Key Answers
• Simile examples: "like coloured birds", "light as air".
• Alliteration examples: "wind-whipped", "wild wind".
• Cinquain: A structured 5-line poem format.`,
    solutionHi: `✅ मुख्य उत्तर
• उपमा (Simile): "like coloured birds", "light as air"।
• अनुप्रास (Alliteration): "wind-whipped", "wild wind"।
• Cinquain: 5 पंक्तियों की विशेष कविता।`,
    keyPointsEn: [
      'Poet: Daphne Lister; Similes: "like coloured birds", "light as air".',
      '13th-century Marathi saint Namadeva called the kite "gudi".',
    ],
    keyPointsHi: [
      'कवयित्री: डैफने लिस्टर। संत नामदेव ने पतंग को "गुड़ी" कहा था।',
    ],
    mcqs: [
      {
        id: 'p_c6_14_1',
        questionEn: 'What does the poet compare kites to in the sky?',
        questionHi: 'कवि आकाश में उड़ती पतंगों की तुलना किससे करते हैं?',
        optionsEn: ['Clouds', 'Coloured birds', 'Aeroplanes', 'Stars'],
        optionsHi: ['बादल', 'रंग-बिरंगे पक्षी (Coloured birds)', 'हवाई जहाज़', 'तारे'],
        correctIndex: 1,
        explanationEn: 'The poem uses the simile "like coloured birds".',
        explanationHi: 'कविता में पतंगों की तुलना "like coloured birds" से की गई है।',
      },
      {
        id: 'p_c6_14_2',
        questionEn: 'In which month is Uttarayan / Makar Sankranti kite festival celebrated?',
        questionHi: 'उत्तरायण / मकर संक्रांति पतंग महोत्सव किस महीने मनाया जाता है?',
        optionsEn: ['January', 'April', 'August', 'December'],
        optionsHi: ['जनवरी', 'अप्रैल', 'अगस्त', 'दिसंबर'],
        correctIndex: 0,
        explanationEn: 'Makar Sankranti / Uttarayan is celebrated in January.',
        explanationHi: 'मकर संक्रांति / उत्तरायण जनवरी में मनाया जाता है।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u5_ch15',
    unitNumber: 5,
    unitTitle: 'Culture and Tradition',
    unitTitleHi: 'संस्कृति और परंपरा',
    chapterNo: 15,
    title: 'Unit 5 · Ch 3: Ila Sachani: Embroidering Dreams with her Feet',
    titleHi: 'यूनिट 5 · पाठ 3: Ila Sachani (पैरों से सपनों की कढ़ाई)',
    author: 'Poorvi Biography',
    pages: 'pp. 151–159 (Transcript p. 164)',
    genre: 'biography',
    bookNotesEn: `📖 Biography Summary
Born in Amreli and raised in Moti Vavdi (Bhavnagar, Gujarat), Ila Sachani was born without usable hands. With determination, her mother and grandmother taught her Kathiawar embroidery using her feet! She also mastered Kachhi, Kashmiri, and Lucknowi styles. A Surat government office displayed her artwork at a state exhibition, bringing her national awards and the President's Medal.
Also featured: Pranav M. Balasubramaniam (Palakkad, Kerala).

🎧 Listening Transcript (p. 164): Kathiawar embroidery uses bright threads, chain stitch, small mirrors, squares, triangles, and flowers on caps, ghagras, and shirts.`,
    bookNotesHi: `📖 जीवनी सारांश
इला सचानी का जन्म अमरेली में हुआ और वह मोटी वावड़ी (भावनगर, गुजरात) में रहीं। जन्म से उनके हाथ काम नहीं करते थे। माँ और दादी की मदद से उन्होंने अपने पैरों से काठियावाड़ी कढ़ाई सीखी और कच्छी, कश्मीरी व लखनवी शैलियों में भी महारत पाई। उन्हें राष्ट्रीय पुरस्कार और राष्ट्रपति पदक (President's Medal) मिला।`,
    solutionEn: `✅ Key Answers
• Synonyms: tiny–small, wonderful–fantastic, quiet–silent, task–work, tough–difficult.
• Scrambled Antonyms: HUGE, TERRIBLE, NOISY, PASTIME, EASY.
• Quantity words: countable (many/few) vs uncountable (much/little); both (some/lots of).`,
    solutionHi: `✅ मुख्य उत्तर
• समानार्थी: tiny–small, wonderful–fantastic, quiet–silent, task–work, tough–difficult।
• विलोम: HUGE, TERRIBLE, NOISY, PASTIME, EASY।
• मात्रात्मक शब्द: many/few (गणनीय), much/little (अगणनीय), some/lots of (दोनों)।`,
    keyPointsEn: [
      'Ila Sachani mastered Kathiawar embroidery using her feet.',
      'Awards: National awards and the President\'s Medal.',
      'Hometown: Moti Vavdi, Bhavnagar, Gujarat (born in Amreli).',
    ],
    keyPointsHi: [
      'इला सचानी ने पैरों से काठियावाड़ी कढ़ाई कर राष्ट्रपति पदक जीता।',
      'निवास: मोटी वावड़ी, भावनगर, गुजरात।',
    ],
    mcqs: [
      {
        id: 'p_c6_15_1',
        questionEn: 'Which traditional embroidery did Ila Sachani first learn using her feet?',
        questionHi: 'इला सचानी ने सबसे पहले अपने पैरों से कौन-सी कढ़ाई सीखी थी?',
        optionsEn: ['Phulkari', 'Kathiawar embroidery', 'Kantha', 'Zardosi'],
        optionsHi: ['फुलकारी', 'काठियावाड़ी कढ़ाई', 'कांथा', 'ज़रदोज़ी'],
        correctIndex: 1,
        explanationEn: 'Her mother and grandmother taught her Kathiawar embroidery from Gujarat.',
        explanationHi: 'उनकी माँ और दादी ने उन्हें काठियावाड़ी कढ़ाई सिखाई।',
      },
      {
        id: 'p_c6_15_2',
        questionEn: 'Which state did Ila Sachani belong to?',
        questionHi: 'इला सचानी किस राज्य से थीं?',
        optionsEn: ['Rajasthan', 'Gujarat', 'Maharashtra', 'Kerala'],
        optionsHi: ['राजस्थान', 'गुजरात', 'महाराष्ट्र', 'केरल'],
        correctIndex: 1,
        explanationEn: 'She was born in Amreli and lived in Moti Vavdi, Bhavnagar, Gujarat.',
        explanationHi: 'इला सचानी गुजरात के भावनगर ज़िले की थीं।',
      },
    ],
  },
  {
    id: 'poorvi_c6_u5_ch16',
    unitNumber: 5,
    unitTitle: 'Culture and Tradition',
    unitTitleHi: 'संस्कृति और परंपरा',
    chapterNo: 16,
    title: 'Unit 5 · Ch 4: National War Memorial',
    titleHi: 'यूनिट 5 · पाठ 4: National War Memorial (राष्ट्रीय समर स्मारक)',
    author: 'Poorvi Tribute Poem & Intro',
    pages: 'pp. 160–161',
    genre: 'poem',
    bookNotesEn: `📖 Summary
The National War Memorial (Rashtriya Samar Smarak) stands in New Delhi. Established in February 2019, it honours brave Indian soldiers who sacrificed their lives defending the nation. Its eternal flame—Amar Jawan Jyoti—reminds every citizen of their courage, duty, and sacrifice.`,
    bookNotesHi: `📖 सारांश
राष्ट्रीय समर स्मारक (National War Memorial) नई दिल्ली में स्थित है। फ़रवरी 2019 में स्थापित यह स्मारक देश की रक्षा में बलिदान देने वाले वीर सैनिकों को समर्पित है। यहाँ की अमर जवान ज्योति उनके साहस और त्याग की सदैव याद दिलाती है।`,
    solutionEn: `✅ Key Takeaways
• Hindi name: Rashtriya Samar Smarak.
• Location: New Delhi · Established: February 2019.
• Eternal flame: Amar Jawan Jyoti.`,
    solutionHi: `✅ मुख्य बिंदु
• स्थान: नई दिल्ली · स्थापना: फ़रवरी 2019।
• अमर ज्वाला: अमर जवान ज्योति।`,
    keyPointsEn: [
      'Established in February 2019 in New Delhi.',
      'Honours brave soldiers with the Amar Jawan Jyoti eternal flame.',
    ],
    keyPointsHi: [
      'नई दिल्ली में फ़रवरी 2019 में स्थापित।',
      'वीर सैनिकों के सम्मान में अमर जवान ज्योति प्रज्वलित रहती है।',
    ],
    mcqs: [
      {
        id: 'p_c6_16_1',
        questionEn: 'When was the National War Memorial in New Delhi established?',
        questionHi: 'नई दिल्ली स्थित राष्ट्रीय समर स्मारक की स्थापना कब हुई थी?',
        optionsEn: ['January 2015', 'February 2019', 'August 2021', 'October 2017'],
        optionsHi: ['जनवरी 2015', 'फ़रवरी 2019', 'अगस्त 2021', 'अक्टूबर 2017'],
        correctIndex: 1,
        explanationEn: 'The National War Memorial was inaugurated in February 2019.',
        explanationHi: 'राष्ट्रीय समर स्मारक फ़रवरी 2019 में स्थापित किया गया था।',
      },
      {
        id: 'p_c6_16_2',
        questionEn: 'What is the name of the eternal flame burning at the National War Memorial?',
        questionHi: 'राष्ट्रीय समर स्मारक की अमर ज्वाला का नाम क्या है?',
        optionsEn: ['Shaurya Jyoti', 'Amar Jawan Jyoti', 'Bharat Jyoti', 'Vijay Jyoti'],
        optionsHi: ['शौर्य ज्योति', 'अमर जवान ज्योति', 'भारत ज्योति', 'विजय ज्योति'],
        correctIndex: 1,
        explanationEn: 'The eternal flame at the National War Memorial is the Amar Jawan Jyoti.',
        explanationHi: 'राष्ट्रीय समर स्मारक पर अमर जवान ज्योति प्रज्वलित रहती है।',
      },
    ],
  },
];

function toLibraryMcq(
  item: PoorviChapterData['mcqs'][number],
  chapterTitle: string,
  chapterTitleHi: string,
  medium: LibraryMedium
): LibraryMcq {
  const isHi = medium === 'hindi';
  return {
    id: item.id,
    question: isHi ? item.questionHi : item.questionEn,
    options: isHi ? item.optionsHi : item.optionsEn,
    correctIndex: item.correctIndex,
    explanation: isHi ? item.explanationHi : item.explanationEn,
    subject: isHi ? 'अंग्रेज़ी (Poorvi)' : 'English (Poorvi)',
    chapter: isHi ? chapterTitleHi : chapterTitle,
    keyPoints: isHi ? item.keyPointsHi : item.keyPointsEn,
  };
}

export function buildClass6PoorviChapters(medium: LibraryMedium): LibraryChapter[] {
  return CLASS_6_POORVI_CHAPTERS.map((ch) => ({
    id: ch.id,
    chapterNo: ch.chapterNo,
    title: ch.title,
    titleHi: ch.titleHi,
    bookNotes: `${ch.bookNotesEn}\n\n— Author / Source: ${ch.author} · ${ch.pages}`,
    bookNotesHi: `${ch.bookNotesHi}\n\n— लेखक / स्रोत: ${ch.author} · ${ch.pages}`,
    solutionTitle: `${ch.title} — Complete Solved Exercises`,
    solutionTitleHi: `${ch.titleHi} — संपूर्ण हल व व्याकरण`,
    solutionBody: ch.solutionEn,
    solutionBodyHi: ch.solutionHi,
    keyPoints: ch.keyPointsEn,
    keyPointsHi: ch.keyPointsHi,
    formulaOrRule: ch.formulaOrRule,
    example: ch.exampleEn,
    exampleHi: ch.exampleHi,
    examTip: ch.examTipEn,
    examTipHi: ch.examTipHi,
    mcqs: ch.mcqs.map((m) => toLibraryMcq(m, ch.title, ch.titleHi, medium)),
  }));
}

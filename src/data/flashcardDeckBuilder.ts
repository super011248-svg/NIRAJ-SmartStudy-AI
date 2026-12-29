import {
  BUILTIN_FLASHCARDS,
  type FlashcardClassLevel,
  type FlashcardDeckId,
  type FlashcardItem,
} from './flashcardDecks';
import { BOOSTER_FLASHCARDS_SCHOOLS } from './flashcardBoosterSchools';
import { BOOSTER_FLASHCARDS_COMP } from './flashcardBoosterComp';
import { CLASS_11_12_FORMULA_SHEETS } from './class11_12FormulaSheets';
import { CURATED_PYQ_BANK, type FrequentPyqQuestion } from './examPriorityData';
import { VERIFIED_GK_QUESTIONS } from './indianLeadersDb';

/**
 * Extra hand-crafted cards so decks with fewer PYQ matches (e.g. Reasoning, Class 10 Science,
 * Computer & Class 10 Maths) comfortably pass 105+ unique bilingual flashcards.
 */
const EXTRA_DECK_GUARANTEE_CARDS: FlashcardItem[] = [
  // ---- Reasoning & Quant (+22) ----
  { id: 'xrm-1', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · Banking', front: 'Compound Interest for 2 years shortcut (difference between CI and SI).', frontHi: '2 वर्षों के चक्रवृद्धि ब्याज (CI) और साधारण ब्याज (SI) का अंतर सूत्र:', back: 'CI − SI = P × (R / 100)²', backHi: 'CI − SI = P × (R / 100)²', definition: 'Effective 2-year CI rate = 2R + (R² / 100)%.', definitionHi: '2 वर्ष की प्रभावी CI दर = 2R + R²/100 %।', example: 'At P = ₹10,000, R = 10%, 2-yr CI − SI = ₹100.' },
  { id: 'xrm-2', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · Banking', front: '3-year CI − SI difference formula.', frontHi: '3 वर्षों के CI और SI का अंतर निकालने का सूत्र:', back: 'CI − SI = P × (R/100)² × (3 + R/100)', backHi: 'CI − SI = P × (R/100)² × (300 + R)/100', definition: 'Saves minutes compared to computing full CI and SI separately.', definitionHi: 'SSC CGL व RRB NTPC में बार-बार पूछा जाने वाला सूत्र।', example: 'At R = 10%, P = ₹1000 → CI − SI = ₹31.' },
  { id: 'xrm-3', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Successive discount formula for two discounts d₁% and d₂%.', frontHi: 'दो क्रमिक छूट (d₁% और d₂%) के बराबर एकल छूट का सूत्र:', back: 'Net Discount = d₁ + d₂ − (d₁ × d₂) / 100', backHi: 'समतुल्य छूट = d₁ + d₂ − (d₁d₂)/100', definition: 'Never just add discounts directly — always subtract their product/100.', definitionHi: 'जैसे 20% + 10% = 30 − 2 = 28% (30% नहीं!)।', example: '50% + 50% successive discount = 75% off.' },
  { id: 'xrm-4', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Marked Price (MP), Cost Price (CP), Discount (D%) & Profit (P%) relation.', frontHi: 'अंकित मूल्य (MP) और क्रय मूल्य (CP) के अनुपात का सीधा सूत्र:', back: 'MP / CP = (100 + Profit%) / (100 − Discount%)', backHi: 'MP / CP = (100 + लाभ%) / (100 − छूट%)', definition: 'One of the fastest one-line formulas in Profit & Loss.', definitionHi: 'लाभ और छूट दोनों प्रतिशत सीधे रखकर उत्तर पाएं।', example: '20% profit after 10% discount ⇒ MP/CP = 120/90 = 4:3.' },
  { id: 'xrm-5', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Average speed for equal distances at speeds S₁ and S₂.', frontHi: 'समान दूरी को S₁ और S₂ चाल से तय करने पर औसत चाल:', back: 'Average Speed = (2 × S₁ × S₂) / (S₁ + S₂)', backHi: 'औसत चाल = 2S₁S₂ / (S₁ + S₂)', definition: 'Do NOT take (S₁ + S₂)/2 unless the TIMES are equal.', definitionHi: 'यदि समय समान हो तभी (S₁+S₂)/2 लगता है।', example: '40 km/h and 60 km/h equal distance ⇒ 48 km/h.' },
  { id: 'xrm-6', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Convert km/h to m/s and m/s to km/h.', frontHi: 'km/h को m/s में और m/s को km/h में कैसे बदलें?', back: 'km/h → m/s: × 5/18  ·  m/s → km/h: × 18/5', backHi: 'km/h से m/s: × 5/18 · m/s से km/h: × 18/5', definition: 'Remember: 18 km/h = 5 m/s, 36 = 10, 54 = 15, 72 = 20, 90 = 25.', definitionHi: '18 का पहाड़ा याद रखने से सेकंड में बदलाव होता है।', example: '54 km/h = 15 m/s.' },
  { id: 'xrm-7', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Boat & Stream: Downstream (D) and Upstream (U) to Boat speed (B) & Stream (S).', frontHi: 'नाव व धारा में धारा के अनुकूल (D) व प्रतिकूल (U) से शांत जल में नाव की चाल:', back: 'Boat Speed = (D + U) / 2  ·  Stream Speed = (D − U) / 2', backHi: 'नाव की चाल = (D+U)/2 · धारा की चाल = (D−U)/2', definition: 'Always D = B + S (faster) and U = B − S (slower).', definitionHi: 'D और U क्रमशः डाउनस्ट्रीम और अपस्ट्रीम चाल हैं।', example: 'D = 14, U = 6 ⇒ Boat = 10 km/h, Stream = 4 km/h.' },
  { id: 'xrm-8', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Sum of first n natural numbers, odd numbers, and even numbers.', frontHi: 'प्रथम n प्राकृत, विषम और सम संख्याओं का योग सूत्र:', back: 'Natural: n(n+1)/2 · Odd: n² · Even: n(n+1)', backHi: 'प्राकृत: n(n+1)/2 · विषम: n² · सम: n(n+1)', definition: 'Averages: Natural = (n+1)/2 · Odd = n · Even = n+1.', definitionHi: 'औसत के लिए बस n से भाग दे दें।', example: 'Sum of first 10 odd numbers = 10² = 100.' },
  { id: 'xrm-9', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Algebra identity: If x + 1/x = k, what are x² + 1/x² and x³ + 1/x³?', frontHi: 'यदि x + 1/x = k हो, तो x² + 1/x² और x³ + 1/x³ का मान:', back: 'x² + 1/x² = k² − 2  ·  x³ + 1/x³ = k³ − 3k', backHi: 'x² + 1/x² = k² − 2 · x³ + 1/x³ = k³ − 3k', definition: 'If x − 1/x = k, signs flip: k² + 2 and k³ + 3k.', definitionHi: 'घटाव चिह्न होने पर +2 और +3k कर दें।', example: 'If x + 1/x = 4 ⇒ x² + 1/x² = 14, x³ + 1/x³ = 52.' },
  { id: 'xrm-10', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'HCF & LCM of Fractions formula.', frontHi: 'भिन्नों (Fractions) का HCF और LCM कैसे निकालें?', back: 'HCF = HCF(Numerators) / LCM(Denominators) · LCM = LCM(Num) / HCF(Den)', backHi: 'HCF = अंश का HCF / हर का LCM · LCM = अंश का LCM / हर का HCF', definition: 'Reduce every fraction to lowest terms BEFORE applying the formula.', definitionHi: 'पहले प्रत्येक भिन्न को सरलतम रूप में लिखें।', example: 'Always simplify 2/4 to 1/2 first!' },
  { id: 'xrm-11', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · RRB', front: 'Handshakes among n people at a party (each shakes hands once with every other).', frontHi: 'n लोगों की पार्टी में कुल कितनी बार हाथ मिलाए जाएंगे (Handshake)?', back: 'Total Handshakes = n(n − 1) / 2', backHi: 'कुल हैंडशेक = n(n−1)/2', definition: 'Same formula gives total matches in a single round-robin league.', definitionHi: 'यदि उपहार (Gift) दिए जाएं तो सूत्र n(n−1) होता है।', example: '10 people ⇒ 45 handshakes (90 gifts).' },
  { id: 'xrm-12', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'Reasoning · Coding', front: 'EJOTY shortcut for English alphabet positions (A=1 to Z=26).', frontHi: 'अंग्रेज़ी वर्णमाला के अक्षर क्रम याद करने की EJOTY ट्रिक:', back: 'E = 5 · J = 10 · O = 15 · T = 20 · Y = 25', backHi: 'E=5, J=10, O=15, T=20, Y=25', definition: 'Opposite letter pair sum is ALWAYS 27 (A↔Z, B↔Y, C↔X, M↔N).', definitionHi: 'विपरीत अक्षरों के क्रमों का योग सदैव 27 होता है।', example: 'Reverse position of K(11) = 27 − 11 = 16 (P).' },
  { id: 'xrm-13', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'Reasoning · Mirror', front: 'Mirror Image vs Water Image time trick for an analog clock.', frontHi: 'घड़ी का दर्पण प्रतिबिंब (Mirror) और जल प्रतिबिंब (Water) समय सूत्र:', back: 'Mirror: subtract from 11:60 (or 23:60) · Water: subtract from 18:30 (or 17:90)', backHi: 'दर्पण: 11:60 से घटाएँ · जल: 18:30 (या 17:90) से घटाएँ', definition: 'Fastest zero-diagram shortcut in Railway & UP Police exams.', definitionHi: '3:40 का दर्पण समय = 11:60 − 3:40 = 8:20।', example: '12:20 mirror → 23:60 − 12:20 = 11:40.' },
  { id: 'xrm-14', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'Reasoning · Clock', front: 'Angle between hour hand and minute hand at H:M.', frontHi: 'H बजकर M मिनट पर घंटे व मिनट की सुइयों के बीच कोण का सूत्र:', back: 'θ = |30H − 5.5M|   (if > 180°, reflex angle = 360° − θ)', backHi: 'कोण θ = |30H − (11/2)M|', definition: 'Hour hand moves 0.5°/min; minute hand moves 6°/min; relative speed = 5.5°/min.', definitionHi: 'मिनट सुई 6°/मिनट और घंटे की सुई 0.5°/मिनट चलती है।', example: 'At 3:30 → |90 − 165| = 75°.' },
  { id: 'xrm-15', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'Reasoning · Blood', front: 'Blood Relation: What is the difference between “A is the brother of B” and gender inference?', frontHi: 'रक्त संबंध (Blood Relation) प्रश्नों में सबसे बड़ी सामान्य गलती कौन सी है?', back: 'Never assume gender from a person’s name — only explicit relation words confirm gender', backHi: 'नाम से कभी लिंग (Male/Female) तय न करें — केवल संबंध शब्दों पर जाएँ', definition: 'Draw generation levels vertically and use + (male) / − (female) with = (couple).', definitionHi: 'पीढ़ी के हिसाब से ऊपर (माता-पिता) और नीचे (संतान) लिखें।', example: '“Son of my mother’s only son” = My son (if male speaker).' },
  { id: 'xrm-16', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'Reasoning · Letters', front: 'How many English capital letters look identical in a vertical Mirror Image?', frontHi: 'अंग्रेज़ी के कितने बड़े अक्षर दर्पण में बिल्कुल एक जैसे दिखते हैं?', back: '11 letters: A, H, I, M, O, T, U, V, W, X, Y', backHi: '11 अक्षर: A, H, I, M, O, T, U, V, W, X, Y', definition: 'Trick: “A HI MOTU VWXY”.', definitionHi: 'जल प्रतिबिंब में 9 अक्षर समान दिखते हैं: B, C, D, E, H, I, K, O, X।', example: 'Frequently asked in SSC CHSL/GD.' },
  { id: 'xrm-17', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'Reasoning · Series', front: 'Common Number Series patterns to check in order.', frontHi: 'नंबर सीरीज़ (Number Series) हल करने के 5 प्रमुख पैटर्न क्रम से:', back: '1. Difference / Double diff · 2. ×n ± k · 3. Squares/Cubes ± n · 4. Prime nos · 5. Alternating series', backHi: '1. अंतर/दोहरा अंतर · 2. गुणा±जोड़ · 3. वर्ग/घन · 4. अभाज्य · 5. एकांतर श्रेणी', definition: 'Slow growth → difference; fast jump → multiplication or power.', definitionHi: 'संख्या तेज़ी से बढ़े तो गुणा या घन जांचें।', example: '2, 6, 12, 20, 30 → n(n+1) → next 42.' },
  { id: 'xrm-18', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · Maths', front: 'Volume & CSA of a Right Circular Cylinder (radius r, height h).', frontHi: 'बेलन (Cylinder) का आयतन और वक्र पृष्ठीय क्षेत्रफल:', back: 'Volume = πr²h · CSA = 2πrh · TSA = 2πr(r + h)', backHi: 'आयतन = πr²h · वक्र पृष्ठ = 2πrh · संपूर्ण पृष्ठ = 2πr(r+h)', definition: 'Cone volume = ⅓ of cylinder with same r and h.', definitionHi: 'समान आधार व ऊँचाई वाले शंकु का आयतन बेलन का 1/3 होता है।', example: 'r = 7, h = 10 ⇒ V = 1540 cm³.' },
  { id: 'xrm-19', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · Maths', front: 'Volume & Surface Area of a Sphere and Hemisphere.', frontHi: 'गोले (Sphere) और अर्धगोले (Hemisphere) का आयतन व पृष्ठीय क्षेत्रफल:', back: 'Sphere: V = 4/3 πr³, SA = 4πr² · Hemisphere: V = 2/3 πr³, TSA = 3πr²', backHi: 'गोला: 4/3 πr³, 4πr² · अर्धगोला: 2/3 πr³, कुल पृष्ठ 3πr²', definition: 'Hemisphere CSA is 2πr², while TSA includes the flat circular base (2πr² + πr² = 3πr²).', definitionHi: 'अर्धगोले का संपूर्ण पृष्ठ 3πr² होता है।', example: 'Popular trap in SSC Mensuration.' },
  { id: 'xrm-20', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · Maths', front: 'LCM × HCF relationship for two positive integers a and b.', frontHi: 'दो संख्याओं a व b के लिए LCM और HCF का संबंध सूत्र:', back: 'LCM(a, b) × HCF(a, b) = a × b', backHi: 'LCM × HCF = पहली संख्या × दूसरी संख्या', definition: 'Valid ONLY for TWO numbers — does not generalize directly to three numbers.', definitionHi: 'ध्यान रखें: यह नियम केवल 2 संख्याओं पर लागू होता है।', example: 'If HCF=6, LCM=72, a=18 ⇒ b = (6×72)/18 = 24.' },
  { id: 'xrm-21', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'Reasoning · Dice', front: 'Standard Dice vs Ordinary Dice rule.', frontHi: 'मानक पासे (Standard Dice) और साधारण पासे में अंतर:', back: 'Standard: opposite faces sum to 7 (1↔6, 2↔5, 3↔4) · Ordinary: adjacent faces sum to 7', backHi: 'मानक: विपरीत फलकों का योग 7 · साधारण: संलग्न फलकों का योग 7', definition: 'If NO two visible adjacent faces add up to 7, treat it as a Standard Dice.', definitionHi: 'यदि सामने दिख रहे किन्हीं दो फलकों का योग 7 हो तो वह साधारण पासा है।', example: 'Visible 1, 2, 3 ⇒ Standard ⇒ opposite of 2 is 5.' },
  { id: 'xrm-22', classLevel: 'competitive', deck: 'gk_reasoning_math', subject: 'Reasoning & Quant', examTag: 'SSC · Probability', front: 'Probability of getting a sum of 7 with two fair dice.', frontHi: 'दो पासों को फेंकने पर योग 7 आने की प्रायिकता क्या है?', back: '6 / 36 = 1 / 6  (highest probability sum)', backHi: '6 / 36 = 1 / 6 (सबसे अधिक संभावना वाला योग)', definition: 'Favourable pairs: (1,6),(2,5),(3,4),(4,3),(5,2),(6,1).', definitionHi: 'कुल परिणाम 36 होते हैं; योग 2 या 12 की प्रायिकता 1/36।', example: 'Same denominator 36 for all two-dice problems.' },

  // ---- Class 10 Science (+18) ----
  { id: 'x10s-1', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 1', front: 'What is a Redox reaction? Give a classic example.', frontHi: 'रेडॉक्स अभिक्रिया (Redox Reaction) क्या है? एक उदाहरण दें।', back: 'A reaction where oxidation and reduction occur simultaneously (e.g., CuO + H₂ → Cu + H₂O)', backHi: 'जिस अभिक्रिया में उपचयन (ऑक्सीकरण) व अपचयन साथ-साथ हों', definition: 'CuO loses oxygen (reduced) and H₂ gains oxygen (oxidised).', definitionHi: 'CuO का अपचयन Cu में तथा H₂ का उपचयन H₂O में होता है।', example: 'ZnO + C → Zn + CO.' },
  { id: 'x10s-2', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 1', front: 'What is Rancidity (विकृतगंधिता) and how is it prevented?', frontHi: 'विकृतगंधिता (Rancidity) क्या है और इसे कैसे रोका जाता है?', back: 'Oxidation of fats/oils causing bad smell & taste · Prevented by flushing N₂ gas, airtight jars, antioxidants', backHi: 'तेल व वसा का उपचयन होकर दुर्गंध आना · रोकथाम: नाइट्रोजन गैस (चिप्स पैकेट), वायुरोधी डिब्बे', definition: 'Chips packets are flushed with unreactive nitrogen gas (N₂) instead of oxygen.', definitionHi: 'चिप्स की थैली में N₂ गैस भरने से ऑक्सीकरण रुक जाता है।', example: 'Keep fried food cool & sealed.' },
  { id: 'x10s-3', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 2', front: 'Chemical formula & uses of Baking Soda vs Washing Soda.', frontHi: 'बेकिंग सोडा और धावन सोडा के रासायनिक सूत्र व उपयोग लिखें।', back: 'Baking Soda: NaHCO₃ (antacid, bakery) · Washing Soda: Na₂CO₃·10H₂O (removes permanent hardness)', backHi: 'बेकिंग सोडा: NaHCO₃ · धावन सोडा: Na₂CO₃·10H₂O (जल की कठोरता दूर करने में)', definition: 'Heating NaHCO₃ produces CO₂ gas that makes cakes soft and spongy.', definitionHi: 'NaHCO₃ को गर्म करने पर CO₂ निकलती है जो केक को फुलाती है।', example: 'Plaster of Paris = CaSO₄·½H₂O.' },
  { id: 'x10s-4', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 2', front: 'pH range of Acid, Neutral, Base and Acid Rain.', frontHi: 'अम्ल, उदासीन, क्षार और अम्लीय वर्षा का pH मान क्या होता है?', back: 'Acid < 7 · Neutral = 7 · Base > 7 · Acid Rain < 5.6', backHi: 'अम्ल < 7 · उदासीन = 7 · क्षार > 7 · अम्लीय वर्षा < 5.6', definition: 'Tooth decay starts when mouth pH drops below 5.5.', definitionHi: 'मुँह का pH 5.5 से कम होने पर दाँतों का क्षय शुरू होता है।', example: 'Pure water pH = 7; Human blood pH ≈ 7.4.' },
  { id: 'x10s-5', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 3', front: 'What is Aqua Regia (अम्लराज)?', frontHi: 'अम्लराज (Aqua Regia) क्या होता है और इसका अनुपात क्या है?', back: 'Fresh mixture of conc. HCl and conc. HNO₃ in 3 : 1 ratio — dissolves Gold & Platinum', backHi: 'सांद्र HCl और सांद्र HNO₃ का 3 : 1 अनुपात में मिश्रण — यह सोने को घोल सकता है', definition: 'Highly corrosive fuming liquid named “Royal Water” by alchemists.', definitionHi: 'अकेले कोई भी अम्ल सोने को नहीं घोल सकता पर 3:1 मिश्रण घोल देता है।', example: 'Remember: 3 HCl : 1 HNO₃.' },
  { id: 'x10s-6', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 3', front: 'Difference between Calcination (निस्तापन) and Roasting (भर्जन).', frontHi: 'निस्तापन (Calcination) और भर्जन (Roasting) में मुख्य अंतर:', back: 'Calcination: heat carbonate ore in LIMITED/NO air · Roasting: heat sulphide ore in EXCESS air', backHi: 'निस्तापन: सीमित हवा में (कार्बोनेट अयस्क) · भर्जन: पर्याप्त हवा में (सल्फाइड अयस्क)', definition: 'Both convert concentrated ores into metal oxides for easy reduction.', definitionHi: 'दोनों का उद्देश्य अयस्क को धातु ऑक्साइड में बदलना है।', example: 'ZnCO₃ → ZnO + CO₂ (Calcination).' },
  { id: 'x10s-7', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 4', front: 'What is Esterification and Saponification?', frontHi: 'एस्टरीकरण (Esterification) और साबुनीकरण (Saponification) क्या हैं?', back: 'Esterification: Acid + Alcohol → sweet Ester · Saponification: Ester + NaOH → Soap + Glycerol', backHi: 'एस्टरीकरण: अम्ल+एल्कोहॉल → एस्टर · साबुनीकरण: एस्टर+NaOH → साबुन+ग्लिसरॉल', definition: 'Esters are used in perfumes and flavouring agents.', definitionHi: 'एस्टर मीठी गंध वाले यौगिक होते हैं जिनका उपयोग इत्र में होता है।', example: 'Soap cleans oily dirt by forming micelles.' },
  { id: 'x10s-8', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 4', front: 'General formulas of Alkanes, Alkenes, and Alkynes.', frontHi: 'एल्केन, एल्कीन और एल्काइन के सामान्य सूत्र लिखें।', back: 'Alkane: CₙH₂ₙ₊₂ · Alkene: CₙH₂ₙ · Alkyne: CₙH₂ₙ₋₂', backHi: 'एल्केन: CₙH₂ₙ₊₂ · एल्कीन: CₙH₂ₙ · एल्काइन: CₙH₂ₙ₋₂', definition: 'Alkanes are saturated (single bond); alkenes/alkynes are unsaturated (double/triple bond).', definitionHi: 'एल्केन संतृप्त; एल्कीन व एल्काइन असंतृप्त हाइड्रोकार्बन हैं।', example: 'CH₄ (methane), C₂H₄ (ethene), C₂H₂ (ethyne).' },
  { id: 'x10s-9', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 5', front: 'Functional unit of Kidney and its 3 key functions.', frontHi: 'वृक्क (Kidney) की कार्यात्मक इकाई क्या है?', back: 'Nephron (वृक्काणु) — filtration, selective reabsorption & tubular secretion', backHi: 'नेफ्रॉन (वृक्काणु) — निस्यंदन, पुनः अवशोषण व स्रावण', definition: 'Each human kidney has about 1 million nephrons.', definitionHi: 'यह रक्त से यूरिया जैसे अपशिष्ट हटाकर मूत्र बनाता है।', example: 'Glomerulus sits inside Bowman’s capsule.' },
  { id: 'x10s-10', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 6', front: 'Name 5 Plant Hormones and their primary role.', frontHi: '5 प्रमुख पादप हार्मोन और उनके कार्य बताएं।', back: 'Auxin (cell elongation) · Gibberellin (stem growth) · Cytokinin (cell division) · ABA (inhibits growth) · Ethylene (fruit ripening)', backHi: 'ऑक्सिन (वृद्धि) · जिबरेलिन (तने की लंबाई) · साइटोकाइनिन (कोशिका विभाजन) · ABA (वृद्धि रोकता) · एथिलीन (फल पकाना)', definition: 'Abscisic Acid (ABA) causes wilting of leaves during stress.', definitionHi: 'ABA को तनाव हार्मोन भी कहते हैं।', example: 'Frequent 3-mark UP/CBSE Board question.' },
  { id: 'x10s-11', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 7', front: 'Difference between Binary Fission and Multiple Fission with examples.', frontHi: 'द्विखंडन और बहुखंडन में अंतर (उदाहरण सहित) लिखें।', back: 'Binary: 1 parent → 2 daughters (Amoeba) · Multiple: 1 parent → many daughters (Plasmodium)', backHi: 'द्विखंडन: 2 संतति (अमीबा) · बहुखंडन: अनेक संतति (प्लाज़मोडियम)', definition: 'Both are asexual modes of reproduction in unicellular organisms.', definitionHi: 'ये एककोशिकीय जीवों में अलैंगिक जनन की विधियाँ हैं।', example: 'Hydra & Yeast reproduce by Budding.' },
  { id: 'x10s-12', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 8', front: 'Sex determination in humans: Which parent decides the baby’s gender?', frontHi: 'मनुष्य में बच्चे का लिंग निर्धारण किसके गुणसूत्र पर निर्भर करता है?', back: 'Father (X or Y sperm) — Mother always gives X; XX = girl, XY = boy', backHi: 'पिता के गुणसूत्र (X या Y) पर — XX लड़की, XY लड़का', definition: 'Probability of girl or boy is always 50% : 50%.', definitionHi: 'लड़का या लड़की होने की संभावना सदैव 50-50% होती है।', example: 'Humans have 23 pairs (46) chromosomes.' },
  { id: 'x10s-13', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 9', front: 'Power of Lens formula & SI unit.', frontHi: 'लेंस की क्षमता (Power of Lens) का सूत्र और SI मात्रक लिखें।', back: 'P = 1 / f (in metres) = 100 / f (in cm) · Unit: Dioptre (D)', backHi: 'P = 1/f (मीटर में) · मात्रक: डायोप्टर (D)', definition: 'Convex lens has POSITIVE (+) power; concave lens has NEGATIVE (−) power.', definitionHi: 'उत्तल लेंस की क्षमता (+), अवतल की (−) होती है।', example: 'f = −50 cm ⇒ P = −2 D (Myopia lens).' },
  { id: 'x10s-14', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 10', front: 'Myopia vs Hypermetropia: Cause & Corrective Lens.', frontHi: 'निकट दृष्टि दोष (Myopia) व दूर दृष्टि दोष (Hypermetropia) का निवारण:', back: 'Myopia (far blurry): Concave lens · Hypermetropia (near blurry): Convex lens', backHi: 'निकट दोष (दूर धुँधला): अवतल लेंस · दूर दोष (पास धुँधला): उत्तल लेंस', definition: 'Myopia forms image IN FRONT of retina; Hypermetropia forms image BEHIND retina.', definitionHi: 'प्रेस्बायोपिया (बुढ़ापा) में बाईफोकल लेंस प्रयुक्त होता है।', example: 'Remember: Mi-Co (Myopia → Concave).' },
  { id: 'x10s-15', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 10', front: 'Why does the sky appear blue and sunrise/sunset reddish?', frontHi: 'आकाश नीला और सूर्योदय/सूर्यास्त लाल क्यों दिखता है?', back: 'Rayleigh scattering of sunlight by air particles (blue scatters most; red scatters least)', backHi: 'प्रकाश के प्रकीर्णन (Scattering) के कारण — नीला अधिक व लाल सबसे कम प्रकीर्णित होता है', definition: 'From outer space (no atmosphere), the sky looks completely BLACK.', definitionHi: 'वायुमंडल न होने पर अंतरिक्ष यात्रियों को आकाश काला दिखता है।', example: 'Danger signals are red because red travels farthest without scattering.' },
  { id: 'x10s-16', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 11', front: '1 kWh (commercial unit of electrical energy) equals how many Joules?', frontHi: '1 यूनिट (1 kWh) विद्युत ऊर्जा कितने जूल (Joule) के बराबर होती है?', back: '1 kWh = 3.6 × 10⁶ J (3.6 Megajoules)', backHi: '1 kWh = 3.6 × 10⁶ जूल', definition: 'Electricity bill measures energy in units (1 unit = 1 kWh).', definitionHi: '1000 W का उपकरण 1 घंटे चले तो 1 यूनिट बिजली खर्च होती है।', example: 'Derivation: 1000 W × 3600 s = 3,600,000 J.' },
  { id: 'x10s-17', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 12', front: 'Fleming’s Left-Hand Rule vs Right-Hand Rule.', frontHi: 'फ्लेमिंग का बाएँ हाथ का नियम vs दाएँ हाथ का नियम कहाँ उपयोग होता है?', back: 'Left-Hand: Electric Motor (force on wire) · Right-Hand: Generator (induced current)', backHi: 'बायाँ हाथ: विद्युत मोटर (बल) · दायाँ हाथ: जनरेटर (प्रेरित धारा)', definition: 'Thumb = Motion/Force, Forefinger = Magnetic Field, Middle = Current.', definitionHi: 'तीनों उँगलियाँ परस्पर लंबवत (90°) रखी जाती हैं।', example: 'Easy trick: L-M (Left = Motor).' },
  { id: 'x10s-18', classLevel: 'class_10', deck: 'c10_science', subject: 'Science', examTag: 'Class 10 · Ch 13', front: 'What is the 10% Law of energy transfer in a food chain (Lindeman)?', frontHi: 'खाद्य श्रृंखला में ऊर्जा प्रवाह का 10% नियम (लिंडेमान) क्या है?', back: 'Only 10% of energy moves to the next trophic level; 90% is lost as heat/life activities', backHi: 'प्रत्येक अगले पोषी स्तर में केवल 10% ऊर्जा पहुँचती है, 90% ऊष्मा रूप में खर्च हो जाती है', definition: 'Explains why food chains rarely have more than 4–5 trophic levels.', definitionHi: 'ऊर्जा प्रवाह सदैव एकदिशीय (Unidirectional) होता है।', example: 'Plants 1000 J → Deer 100 J → Lion 10 J.' },

  // ---- Class 10 Maths (+12) ----
  { id: 'x10m-1', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Real Numbers', front: 'Prove strategy hint: Why is √2 or √3 irrational?', frontHi: '√2 को अपरिमेय (Irrational) सिद्ध करने की विधि का नाम:', back: 'Proof by Contradiction — assume √2 = p/q (coprime) and show both p & q share factor 2', backHi: 'विरोधाभास विधि (Contradiction Method) — p और q को सह-अभाज्य मानकर हल करें', definition: 'Guaranteed 3-mark question in UP & CBSE Class 10 Board.', definitionHi: 'यदि 2 | p² तो 2 | p होता है — यही मुख्य प्रमेय है।', example: 'Similarly proves √3, √5, 3+2√5 irrational.' },
  { id: 'x10m-2', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · AP', front: 'nth term & Sum of first n terms of an Arithmetic Progression (AP).', frontHi: 'समांतर श्रेणी (AP) का nवाँ पद और प्रथम n पदों का योग सूत्र:', back: 'aₙ = a + (n − 1)d  ·  Sₙ = (n/2)[2a + (n − 1)d] = (n/2)(a + l)', backHi: 'aₙ = a+(n−1)d · Sₙ = n/2(a + l)', definition: 'Common difference d = a₂ − a₁ (must be constant throughout).', definitionHi: 'अंतिम पद l ज्ञात होने पर छोटा सूत्र n/2(a+l) लगाएं।', example: '2, 5, 8, … → 10th term = 2 + 27 = 29.' },
  { id: 'x10m-3', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Quadratic', front: 'Nature of roots of ax² + bx + c = 0 from Discriminant D = b² − 4ac.', frontHi: 'विविक्तकर D = b² − 4ac से द्विघात समीकरण के मूलों की प्रकृति:', back: 'D > 0: 2 distinct real · D = 0: 2 equal real · D < 0: no real roots', backHi: 'D>0: भिन्न वास्तविक · D=0: समान वास्तविक · D<0: कोई वास्तविक मूल नहीं', definition: 'Quadratic Formula: x = [−b ± √(b² − 4ac)] / 2a.', definitionHi: 'मूल समान होने की शर्त: b² = 4ac।', example: 'x² − 4x + 4 = 0 ⇒ D = 0 ⇒ x = 2, 2.' },
  { id: 'x10m-4', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Triangles', front: 'State BPT (Basic Proportionality / Thales Theorem).', frontHi: 'थेल्स प्रमेय (BPT) क्या कहती है?', back: 'A line drawn parallel to one side of a triangle divides the other two sides in the SAME ratio', backHi: 'त्रिभुज की एक भुजा के समांतर रेखा अन्य दो भुजाओं को समान अनुपात में विभाजित करती है', definition: 'In ΔABC, if DE ∥ BC then AD/DB = AE/EC.', definitionHi: 'बोर्ड परीक्षा में सबसे अधिक पूछी जाने वाली प्रमेय।', example: 'Converse of BPT proves DE ∥ BC.' },
  { id: 'x10m-5', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Coord Geo', front: 'Section Formula dividing (x₁,y₁) and (x₂,y₂) internally in ratio m₁ : m₂.', frontHi: 'दो बिंदुओं को m₁ : m₂ में विभाजित करने वाले बिंदु का विभाजन सूत्र:', back: '((m₁x₂ + m₂x₁)/(m₁+m₂), (m₁y₂ + m₂y₁)/(m₁+m₂))', backHi: 'x = (m₁x₂+m₂x₁)/(m₁+m₂), y = (m₁y₂+m₂y₁)/(m₁+m₂)', definition: 'Midpoint (ratio 1:1): ((x₁+x₂)/2, (y₁+y₂)/2).', definitionHi: 'त्रिभुज का केंद्रक = ((x₁+x₂+x₃)/3, (y₁+y₂+y₃)/3)।', example: 'Distance formula = √[(x₂−x₁)² + (y₂−y₁)²].' },
  { id: 'x10m-6', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Trig', front: 'Three fundamental Trigonometric Identities.', frontHi: 'त्रिकोणमिति की तीन मुख्य सर्वसमिकाएँ लिखें।', back: 'sin²θ + cos²θ = 1 · 1 + tan²θ = sec²θ · 1 + cot²θ = cosec²θ', backHi: 'sin²θ+cos²θ=1 · 1+tan²θ=sec²θ · 1+cot²θ=cosec²θ', definition: 'Used to solve nearly every “Prove that” question in Class 10 board.', definitionHi: 'sec²θ − tan²θ = 1 से (secθ−tanθ)(secθ+tanθ) = 1 मिलता है।', example: 'Also tanθ = sinθ/cosθ.' },
  { id: 'x10m-7', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Circles', front: 'Relation between radius and tangent at the point of contact.', frontHi: 'वृत्त के स्पर्श बिंदु पर त्रिज्या और स्पर्श रेखा के बीच कोण:', back: 'Always 90° (perpendicular) · Two tangents from an external point are equal in length', backHi: 'सदैव 90° (लंबवत) · बाह्य बिंदु से खींची दोनों स्पर्श रेखाएँ बराबर होती हैं', definition: 'Maximum number of parallel tangents a circle can have is 2.', definitionHi: 'वृत्त पर अनंत स्पर्श रेखाएँ खींची जा सकती हैं।', example: 'Used heavily with Pythagoras Theorem.' },
  { id: 'x10m-8', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Areas', front: 'Area of Sector & Length of Arc of angle θ in circle of radius r.', frontHi: 'त्रिज्या r व कोण θ वाले त्रिज्यखंड का क्षेत्रफल और चाप की लंबाई:', back: 'Area = (θ/360°) × πr²  ·  Arc length = (θ/360°) × 2πr', backHi: 'क्षेत्रफल = (θ/360)πr² · चाप = (θ/360)2πr', definition: 'Area of Minor Segment = Area of Sector − Area of Triangle (½ r² sinθ).', definitionHi: 'वृत्तखंड का क्षेत्रफल = त्रिज्यखंड − त्रिभुज का क्षेत्रफल।', example: 'Clock minute hand sweeps 6° per minute.' },
  { id: 'x10m-9', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Stats', front: 'Empirical relationship between Mean, Median, and Mode.', frontHi: 'माध्य (Mean), माध्यिका (Median) और बहुलक (Mode) में अनुभवजन्य संबंध:', back: '3 Median = Mode + 2 Mean   (or Mode = 3 Median − 2 Mean)', backHi: 'बहुलक = 3 × माध्यिका − 2 × माध्य', definition: 'Classic 1-mark MCQ in every Class 10 board paper.', definitionHi: 'यदि माध्य = 20 और माध्यिका = 22, तो बहुलक = 66 − 40 = 26।', example: 'Must memorize verbatim!' },
  { id: 'x10m-10', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Stats', front: 'Class 10 Mode Formula for grouped data.', frontHi: 'वर्गीकृत आँकड़ों के लिए बहुलक (Mode) का सूत्र:', back: 'Mode = l + [(f₁ − f₀) / (2f₁ − f₀ − f₂)] × h', backHi: 'Mode = l + [(f₁−f₀)/(2f₁−f₀−f₂)] × h', definition: 'l = lower limit of modal class, f₁ = max freq, f₀ = previous freq, f₂ = next freq.', definitionHi: 'बहुलक वर्ग वह है जिसकी बारंबारता (f₁) सर्वाधिक हो।', example: 'h is the class size/width.' },
  { id: 'x10m-11', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Probability', front: 'Sum of probabilities of all elementary events & P(not E).', frontHi: 'सभी प्रारंभिक घटनाओं की प्रायिकता का योग और पूरक घटना P(Ē):', back: 'Sum = 1  ·  P(E) + P(not E) = 1  ·  Range: 0 ≤ P(E) ≤ 1', backHi: 'योग = 1 · P(E) + P(Ē) = 1 · मान हमेशा 0 से 1 के बीच', definition: 'Probability of an event can NEVER be negative or greater than 1.', definitionHi: 'असंभव घटना की प्रायिकता 0 और निश्चित घटना की 1 होती है।', example: 'If P(E) = 0.05 ⇒ P(not E) = 0.95.' },
  { id: 'x10m-12', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Polynomials', front: 'Sum & Product of zeroes of quadratic polynomial ax² + bx + c.', frontHi: 'द्विघात बहुपद ax² + bx + c के शून्यकों का योगफल व गुणनफल:', back: 'α + β = −b / a   ·   α × β = c / a', backHi: 'शून्यकों का योग = −b/a · गुणनफल = c/a', definition: 'Reconstruct polynomial: k[x² − (α+β)x + αβ].', definitionHi: 'शून्यक दिए होने पर बहुपद बनाने के लिए x² − (योग)x + गुणनफल।', example: 'For x² − 5x + 6: α+β = 5, αβ = 6.' },

  // ---- Class 10 Hindi (+12) ----
  { id: 'x10h-1', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · व्याकरण', front: 'रोला और सोरठा छंद की मात्रा पहचान लिखें।', frontHi: 'रोला और सोरठा छंद में कितनी-कितनी मात्राएँ होती हैं?', back: 'रोला: 4 चरण, प्रत्येक में 24 मात्राएँ (11-13 पर यति) · सोरठा: दोहे का उल्टा (11-13-11-13)', backHi: 'रोला: सम मात्रिक (24 मात्राएँ) · सोरठा: अर्धसम मात्रिक (विषम में 11, सम में 13)', definition: 'बोर्ड परीक्षा में परिभाषा व उदाहरण सहित 2 अंक में अनिवार्य।', definitionHi: 'सोरठा के विषम चरणों (1,3) के अंत में तुक मिलती है।', example: '“जेहि सुमिरत सिधि होइ…” (सोरठा)।' },
  { id: 'x10h-2', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · व्याकरण', front: 'हास्य रस और करुण रस का स्थायी भाव क्या है?', frontHi: 'हास्य रस और करुण रस के स्थायी भाव लिखें।', back: 'हास्य रस: हास · करुण रस: शोक', backHi: 'हास्य → हास · करुण → शोक', definition: 'विभाव, अनुभाव और संचारी भाव के संयोग से रस की निष्पत्ति होती है।', definitionHi: 'कक्षा 10 UP बोर्ड पाठ्यक्रम के दो मुख्य रस।', example: '“मणि खोए भुजंग सी जननी…” (करुण रस)।' },
  { id: 'x10h-3', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · गद्य', front: '‘मित्रता’ निबंध के लेखक कौन हैं?', frontHi: '‘मित्रता’ पाठ के लेखक और इसकी विधा बताएं।', back: 'आचार्य रामचंद्र शुक्ल · विधा: निबंध', backHi: 'आचार्य रामचंद्र शुक्ल (निबंध)', definition: 'वे हिंदी साहित्य के सर्वश्रेष्ठ आलोचक एवं निबंधकार थे।', definitionHi: 'प्रमुख रचनाएँ: चिंतामणि, रस मीमांसा, हिंदी साहित्य का इतिहास।', example: '“सच्चा मित्र पथ-प्रदर्शक होता है।”' },
  { id: 'x10h-4', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · गद्य', front: '‘ममता’ कहानी के लेखक और मुख्य पात्र का नाम लिखें।', frontHi: '‘ममता’ कहानी किसने लिखी और इसकी मुख्य नायिका कौन है?', back: 'जयशंकर प्रसाद · पात्र: ममता (मंत्री चूड़ामणि की पुत्री)', backHi: 'जयशंकर प्रसाद (रोहतास दुर्ग की ममता)', definition: 'ममता ने मुगल बादशाह हुमायूँ को आश्रय दिया था पर स्वर्ण-उपहार ठुकरा दिया।', definitionHi: 'यह कहानी त्याग, कर्तव्य और नारी स्वाभिमान का प्रतीक है।', example: 'अन्य रचनाएँ: कामायनी, आँसू, झरना, कंकाल।' },
  { id: 'x10h-5', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · काव्य', front: 'सूरदास के प्रमुख ग्रंथ और उनकी भाषा क्या थी?', frontHi: 'महाकवि सूरदास की भाषा और तीन प्रमुख ग्रंथ लिखें।', back: 'भाषा: ब्रजभाषा · ग्रंथ: सूरसागर, सूरसारावली, साहित्य लहरी', backHi: 'ब्रजभाषा · सूरसागर, सूरसारावली, साहित्य लहरी', definition: 'सूरदास वात्सल्य और श्रृंगार रस के सम्राट कहे जाते हैं।', definitionHi: 'भक्तिकाल की सगुण कृष्णभक्ति शाखा के प्रमुख कवि।', example: '“चरण कमल बंदौ हरि राई।” (रूपक अलंकार)।' },
  { id: 'x10h-6', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · काव्य', front: 'तुलसीदास की प्रमुख रचना ‘रामचरितमानस’ किस भाषा व छंद में है?', frontHi: '‘रामचरितमानस’ की रचना किस भाषा और मुख्य छंदों में हुई है?', back: 'भाषा: अवधी · छंद: दोहा व चौपाई (7 कांड)', backHi: 'अवधी भाषा · दोहा-चौपाई (कुल 7 कांड)', definition: 'कवितावली व विनयपत्रिका ब्रजभाषा में लिखी गई हैं।', definitionHi: 'प्रसिद्ध पंक्ति: “धनुष भंग” (बालकांड)।', example: 'भक्तिकाल की रामभक्ति शाखा के शिरोमणि।' },
  { id: 'x10h-7', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · व्याकरण', front: 'तत्सम और तद्भव में अंतर उदाहरण सहित लिखें।', frontHi: 'तत्सम और तद्भव शब्द क्या होते हैं?', back: 'तत्सम: संस्कृत के मूल रूप (अग्नि, दुग्ध) · तद्भव: बदले हुए रूप (आग, दूध)', backHi: 'तत्सम (संस्कृत से सीधे): सूर्य, दधि · तद्भव (परिवर्तित): सूरज, दही', definition: 'UP बोर्ड परीक्षा में प्रतिवर्ष 2–3 बहुविकल्पीय प्रश्न।', definitionHi: 'अश्रु→आँसू, कर्पूर→कपूर, ग्राम→गाँव।', example: '‘हस्त’ तत्सम और ‘हाथ’ तद्भव है।' },
  { id: 'x10h-8', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · व्याकरण', front: 'अलंकार पहचानें: “चरण कमल बंदौ हरि राई” एवं “पीपर पात सरिस मन डोला”।', frontHi: 'इन दोनों प्रसिद्ध पंक्तियों में कौन से अलंकार हैं?', back: '“चरण कमल...” = रूपक अलंकार · “पीपर पात सरिस...” = उपमा अलंकार', backHi: 'रूपक (अभेद आरोप) और उपमा (‘सरिस’ समानता वाचक)', definition: 'उपमा में सा, सी, से, सम, सरिस जैसे वाचक शब्द आते हैं।', definitionHi: 'उत्प्रेक्षा में मनु, मानो, जनु, जानो शब्द आते हैं।', example: '“सोहत ओढ़े पीत पट...” = उत्प्रेक्षा।' },
  { id: 'x10h-9', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · व्याकरण', front: 'वाच्य के कितने भेद होते हैं? उनके नाम लिखें।', frontHi: 'हिंदी व्याकरण में वाच्य (Voice) के कितने प्रकार हैं?', back: '3 भेद: कर्तृवाच्य, कर्मवाच्य और भाववाच्य', backHi: 'कर्तृवाच्य, कर्मवाच्य, भाववाच्य', definition: 'जहाँ कर्ता प्रमुख = कर्तृवाच्य; कर्म प्रमुख = कर्मवाच्य; भाव/असमर्थता प्रमुख = भाववाच्य।', definitionHi: '“मुझसे चला नहीं जाता” = भाववाच्य।', example: '“राम पुस्तक पढ़ता है” = कर्तृवाच्य।' },
  { id: 'x10h-10', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · व्याकरण', front: 'समास पहचानें: “चतुर्भुज”, “माता-पिता”, “नीलकमल”, “राजपुत्र”।', frontHi: 'चतुर्भुज, माता-पिता, नीलकमल व राजपुत्र में कौन से समास हैं?', back: 'चतुर्भुज: बहुव्रीहि/द्विगु · माता-पिता: द्वंद्व · नीलकमल: कर्मधारय · राजपुत्र: तत्पुरुष', backHi: 'द्वंद्व (दोनों पद प्रधान), कर्मधारय (विशेषण-विशेष्य), तत्पुरुष (कारक चिह्न लोप)', definition: 'दोनों पदों के बीच ‘और’ हो तो द्वंद्व समास होता है।', definitionHi: 'पहला पद संख्यावाचक हो तो द्विगु समास (जैसे: चौराहा, तिरंगा)।', example: '‘यथाशक्ति’ = अव्ययीभाव समास।' },
  { id: 'x10h-11', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · संस्कृत', front: '‘वाराणसी’ पाठ में वाराणसी किसके लिए प्रसिद्ध बताई गई है?', frontHi: 'संस्कृत खंड के ‘वाराणसी’ पाठ के अनुसार यह नगरी किसके लिए विख्यात है?', back: 'विद्या, कला, दर्शन, संस्कृत भाषा व रेशमी साड़ियों (कौशेय शाटिका) के लिए', backHi: 'विद्या, ज्ञान, संस्कृति, मंदिरों और रेशमी साड़ियों के लिए', definition: 'यह गंगा के तट पर स्थित अत्यंत प्राचीन नगरी है।', definitionHi: '“वाराणसी सुविख्याता प्राचीना नगरी।”', example: 'गद्यांश अनुवाद के लिए सबसे महत्वपूर्ण पाठ।' },
  { id: 'x10h-12', classLevel: 'class_10', deck: 'c10_hindi', subject: 'Hindi', examTag: 'Class 10 · व्याकरण', front: 'उपसर्ग व प्रत्यय में मूल अंतर क्या है?', frontHi: 'उपसर्ग (Prefix) और प्रत्यय (Suffix) में अंतर लिखें।', back: 'उपसर्ग: शब्द के पहले जुड़ते हैं (अ, अनु, सु, उप) · प्रत्यय: शब्द के अंत में (त्व, ता, ई, पन)', backHi: 'उपसर्ग आगे जुड़ते हैं · प्रत्यय पीछे जुड़ते हैं', definition: 'दोनों नए शब्द निर्माण कर अर्थ बदल देते हैं।', definitionHi: 'जैसे: अप + मान = अपमान (उपसर्ग); महान + ता = महानता (प्रत्यय)।', example: '‘सुखद’ में ‘सु’ नहीं, ‘सुख’ मूल + ‘द’ प्रत्यय।' },

  // ---- Class 10 Maths Extra (+15) ----
  { id: 'x10mx-1', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Linear Eq', front: 'Condition for unique, no, and infinite solutions of a₁x+b₁y+c₁=0 and a₂x+b₂y+c₂=0.', frontHi: 'दो रैखिक समीकरणों के अद्वितीय, कोई नहीं और अनंत हल की शर्तें:', back: 'Unique: a₁/a₂ ≠ b₁/b₂ · No sol (parallel): a₁/a₂ = b₁/b₂ ≠ c₁/c₂ · Infinite: a₁/a₂ = b₁/b₂ = c₁/c₂', backHi: 'अद्वितीय: a₁/a₂≠b₁/b₂ · समांतर (कोई हल नहीं): =≠ · संपाती (अनंत हल): ===', definition: 'Consistent pairs have at least one solution; inconsistent pairs are parallel lines.', definitionHi: 'प्रतिच्छेदी व संपाती रेखाएँ संगत; समांतर रेखाएँ असंगत होती हैं।', example: 'Guaranteed 1-mark MCQ in Class 10 Board.' },
  { id: 'x10mx-2', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Real Numbers', front: 'Fundamental Theorem of Arithmetic states what?', frontHi: 'अंकगणित की आधारभूत प्रमेय (Fundamental Theorem of Arithmetic) क्या कहती है?', back: 'Every composite number can be expressed uniquely as a product of primes (ignoring order)', backHi: 'प्रत्येक भाज्य संख्या को अभाज्य संख्याओं के अद्वितीय गुणनफल के रूप में लिखा जा सकता है', definition: 'Used to find HCF (lowest powers of common primes) & LCM (highest powers of all primes).', definitionHi: 'HCF = उभयनिष्ठ की न्यूनतम घात · LCM = सभी अभाज्यों की अधिकतम घात।', example: '12 = 2² × 3.' },
  { id: 'x10mx-3', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Real Numbers', front: 'When does a rational number p/q (in lowest form) have a terminating decimal?', frontHi: 'परिमेय संख्या p/q का दशमलव प्रसार सांत (Terminating) कब होता है?', back: 'When denominator q has prime factors ONLY of the form 2ⁿ × 5ᵐ', backHi: 'जब हर q के अभाज्य गुणनखंड केवल 2ⁿ × 5ᵐ के रूप में हों', definition: 'If any other prime (3, 7, 11...) remains in q, the decimal is non-terminating repeating.', definitionHi: 'अन्य कोई अभाज्य संख्या (जैसे 3 या 7) होने पर प्रसार असांत आवर्ती होता है।', example: '7/80 = 7/(2⁴×5) → terminating.' },
  { id: 'x10mx-4', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Trig Values', front: 'Exact values of sin 0°, 30°, 45°, 60°, 90°.', frontHi: 'sin 0°, 30°, 45°, 60° और 90° के सटीक मान लिखें।', back: '0 · 1/2 · 1/√2 · √3/2 · 1', backHi: '0, 1/2, 1/√2, √3/2, 1', definition: 'Trick: √0/2, √1/2, √2/2, √3/2, √4/2. Reverse order gives cos θ!', definitionHi: 'उल्टा क्रम लिख देने पर cos θ के सभी मान मिल जाते हैं।', example: 'tan 45° = 1, tan 60° = √3, tan 30° = 1/√3.' },
  { id: 'x10mx-5', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Heights', front: 'Difference between Angle of Elevation and Angle of Depression.', frontHi: 'उन्नयन कोण (Angle of Elevation) और अवनमन कोण (Angle of Depression) में अंतर:', back: 'Elevation: looking UP from horizontal · Depression: looking DOWN from horizontal (both equal as alternate angles)', backHi: 'उन्नयन: क्षैतिज से ऊपर देखना · अवनमन: क्षैतिज से नीचे देखना', definition: 'Always draw the horizontal line at the observer’s eye level first.', definitionHi: 'समांतर रेखाओं के कारण अवनमन कोण = उन्नयन कोण।', example: 'Heights & Distances (Ch 9).' },
  { id: 'x10mx-6', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Triangles', front: 'Ratio of areas of two similar triangles with corresponding sides a and b.', frontHi: 'दो समरूप त्रिभुजों के क्षेत्रफलों का अनुपात उनकी संगत भुजाओं से कैसे जुड़ा होता है?', back: 'Area₁ / Area₂ = (a / b)²  (square of ratio of corresponding sides/heights)', backHi: 'Area₁/Area₂ = (संगत भुजाओं का अनुपात)²', definition: 'Perimeters are in linear ratio a/b, while areas are in squared ratio a²/b².', definitionHi: 'यदि भुजाओं का अनुपात 2:3 तो क्षेत्रफलों का अनुपात 4:9 होगा।', example: 'Very frequent board MCQ.' },
  { id: 'x10mx-7', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Coord Geo', front: 'Collinearity check using Area of Triangle with vertices A, B, C.', frontHi: 'तीन बिंदु A, B, C संरेख (Collinear) कब कहलाते हैं?', back: 'When Area(ΔABC) = 0  OR  AB + BC = AC (using distance formula)', backHi: 'जब त्रिभुज ABC का क्षेत्रफल 0 हो (या AB + BC = AC)', definition: 'Distance from origin to (x, y) is √(x² + y²).', definitionHi: 'मूल बिंदु (0,0) से दूरी = √(x²+y²)।', example: 'Points (0,0), (3,4) → distance = 5.' },
  { id: 'x10mx-8', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Surface Area', front: 'Slant height (l), CSA & TSA of a Right Circular Cone (r, h).', frontHi: 'शंकु (Cone) की तिर्यक ऊँचाई (l), वक्र पृष्ठ व संपूर्ण पृष्ठ क्षेत्रफल:', back: 'l = √(r² + h²) · CSA = πrl · TSA = πr(l + r) · Volume = ⅓πr²h', backHi: 'l=√(r²+h²) · वक्र पृष्ठ=πrl · कुल पृष्ठ=πr(l+r) · आयतन=⅓πr²h', definition: 'Remember (3, 4, 5), (5, 12, 13), (7, 24, 25) Pythagorean triples for quick l.', definitionHi: '3-4-5 और 5-12-13 त्रिक से तिर्यक ऊँचाई तुरंत मिलती है।', example: 'r = 6, h = 8 ⇒ l = 10 cm.' },
  { id: 'x10mx-9', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Surface Area', front: 'TSA and Diagonal of a Cuboid (l, b, h) and Cube (side a).', frontHi: 'घनाभ और घन का संपूर्ण पृष्ठीय क्षेत्रफल एवं विकर्ण सूत्र:', back: 'Cuboid TSA = 2(lb+bh+hl), d = √(l²+b²+h²) · Cube TSA = 6a², d = a√3', backHi: 'घनाभ: 2(lb+bh+hl), d=√(l²+b²+h²) · घन: 6a², d=a√3', definition: 'When two cubes of edge a are joined, only length doubles (2a×a×a).', definitionHi: 'दो घनों को जोड़ने पर लंबाई 2a, पर चौड़ाई व ऊँचाई a ही रहती है।', example: 'Volume of Cube = a³.' },
  { id: 'x10mx-10', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Stats', front: 'Grouped Median Formula in Class 10 Statistics.', frontHi: 'वर्गीकृत आँकड़ों की माध्यिका (Median) ज्ञात करने का सूत्र:', back: 'Median = l + [((n/2) − cf) / f] × h', backHi: 'माध्यिका = l + [(n/2 − cf) / f] × h', definition: 'cf = cumulative frequency of the class PRECEDING the median class.', definitionHi: 'cf माध्यिका वर्ग से ठीक पहले वाले वर्ग की संचयी बारंबारता है।', example: 'n = total frequency = Σfᵢ.' },
  { id: 'x10mx-11', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Stats', front: 'Three methods to find Mean (माध्य) of grouped data.', frontHi: 'वर्गीकृत आँकड़ों का माध्य निकालने की तीनों विधियों के नाम व सूत्र:', back: 'Direct: Σfᵢxᵢ/Σfᵢ · Assumed Mean: a + Σfᵢdᵢ/Σfᵢ · Step-Deviation: a + (Σfᵢuᵢ/Σfᵢ)×h', backHi: 'प्रत्यक्ष · कल्पित माध्य · पग-विचलन विधि', definition: 'Class mark xᵢ = (Upper limit + Lower limit) / 2.', definitionHi: 'वर्ग चिह्न xᵢ = (ऊपरी सीमा + निचली सीमा) / 2।', example: 'Step-deviation simplifies large xᵢ values.' },
  { id: 'x10mx-12', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Probability', front: 'Standard deck of 52 playing cards breakdown.', frontHi: 'ताश के 52 पत्तों की गड्डी में रंग, सूट व फेस कार्ड की संख्या:', back: '26 Red + 26 Black · 4 suits × 13 · 12 Face Cards (4J, 4Q, 4K) · 4 Aces', backHi: '26 लाल व 26 काले · 12 फेस कार्ड (गुलाम, बेगम, बादशाह) · 4 इक्के', definition: 'Probability of drawing a Face Card = 12/52 = 3/13.', definitionHi: 'लाल बादशाह की प्रायिकता = 2/52 = 1/26।', example: 'Ace is NOT counted as a face card.' },
  { id: 'x10mx-13', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · AP', front: 'Condition for three numbers a, b, c to be in Arithmetic Progression.', frontHi: 'तीन संख्याएँ a, b, c समांतर श्रेणी (AP) में कब होती हैं?', back: '2b = a + c   (equivalently b − a = c − b)', backHi: '2b = a + c (अर्थात् बीच की संख्या अन्य दोनों का औसत)', definition: 'Finds missing terms quickly in 1-mark MCQs.', definitionHi: 'जैसे 2, k, 26 AP में हों तो 2k = 28 ⇒ k = 14।', example: 'Common difference d must stay equal.' },
  { id: 'x10mx-14', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Circles', front: 'Length of tangent from external point P at distance d from circle centre (radius r).', frontHi: 'वृत्त के केंद्र से d दूरी पर स्थित बाह्य बिंदु P से स्पर्श रेखा की लंबाई:', back: 'Tangent length t = √(d² − r²)', backHi: 'स्पर्श रेखा की लंबाई = √(d² − r²)', definition: 'Since tangent ⊥ radius, OP is always the hypotenuse of the right triangle.', definitionHi: 'क्योंकि केंद्र से बिंदु की दूरी (OP) हमेशा कर्ण होती है।', example: 'd = 13, r = 5 ⇒ t = 12 cm.' },
  { id: 'x10mx-15', classLevel: 'class_10', deck: 'c10_maths', subject: 'Maths', examTag: 'Class 10 · Polynomials', front: 'Relationship between number of zeroes of a polynomial and its graph.', frontHi: 'किसी बहुपद p(x) के ग्राफ से उसके वास्तविक शून्यकों की संख्या कैसे पता करें?', back: 'Equal to the number of points where the graph cuts or touches the X-axis', backHi: 'ग्राफ जितनी बार X-अक्ष को काटता या स्पर्श करता है', definition: 'A polynomial of degree n has AT MOST n real zeroes.', definitionHi: 'n घात के बहुपद के अधिकतम n शून्यक होते हैं।', example: 'Quadratic graph is a parabola (max 2 zeroes).' },

  // ---- Competitive General Science Extra (+20) ----
  { id: 'xgs-1', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'SI Units: Force, Work/Energy, Power, Pressure, Frequency.', frontHi: 'बल, कार्य/ऊर्जा, शक्ति, दाब और आवृत्ति के SI मात्रक लिखें।', back: 'Newton (N) · Joule (J) · Watt (W) · Pascal (Pa) · Hertz (Hz)', backHi: 'न्यूटन · जूल · वाट · पास्कल · हर्ट्ज़', definition: '1 Horsepower (HP) = 746 Watts.', definitionHi: '1 अश्वशक्ति (HP) = 746 वाट।', example: 'Asked in nearly every Railway & SSC exam.' },
  { id: 'xgs-2', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Water-soluble vs Fat-soluble Vitamins.', frontHi: 'जल में घुलनशील और वसा में घुलनशील विटामिन कौन से हैं?', back: 'Water-soluble: B & C · Fat-soluble: A, D, E, K (Trick: “KEDA”)', backHi: 'जल में: B, C · वसा में: A, D, E, K', definition: 'B & C are not stored long in the body, so they need regular dietary intake.', definitionHi: 'वसा में घुलनशील विटामिन यकृत में संचित हो जाते हैं।', example: 'Deficiency: A (night blindness), C (scurvy), D (rickets).' },
  { id: 'xgs-3', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · UPSC · GS', front: 'Chemical names of Vitamins A, B₁, C, D, E, K.', frontHi: 'विटामिन A, B₁, C, D, E और K के रासायनिक नाम:', back: 'A: Retinol · B₁: Thiamine · C: Ascorbic Acid · D: Calciferol · E: Tocopherol · K: Phylloquinone', backHi: 'रेटिनॉल · थायमीन · एस्कॉर्बिक अम्ल · कैल्सीफेरॉल · टोकोफेरॉल · फिलोक्विनोन', definition: 'Vitamin B₁₂ (Cyanocobalamin) contains Cobalt metal.', definitionHi: 'विटामिन B₁₂ में कोबाल्ट (Co) धातु पाई जाती है।', example: 'Vitamin K is essential for blood clotting.' },
  { id: 'xgs-4', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Universal Donor vs Universal Recipient Blood Groups.', frontHi: 'सर्वदाता (Universal Donor) और सर्वग्राही (Universal Recipient) रक्त समूह:', back: 'Universal Donor: O negative (O−) · Universal Recipient: AB positive (AB+)', backHi: 'सर्वदाता: O− · सर्वग्राही: AB+', definition: 'Blood groups were discovered by Karl Landsteiner (1900).', definitionHi: 'रक्त समूह की खोज कार्ल लैंडस्टीनर ने की थी।', example: 'AB blood group has both A, B antigens and NO antibodies.' },
  { id: 'xgs-5', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Largest organ, Largest gland, and Master gland in the human body.', frontHi: 'मानव शरीर का सबसे बड़ा अंग, सबसे बड़ी ग्रंथि और मास्टर ग्रंथि:', back: 'Largest Organ: Skin · Largest Gland: Liver · Master Gland: Pituitary', backHi: 'सबसे बड़ा अंग: त्वचा · बड़ी ग्रंथि: यकृत (Liver) · मास्टर ग्रंथि: पीयूष ग्रंथि', definition: 'Hypothalamus is called the “Master of the Master gland”.', definitionHi: 'सबसे छोटी हड्डी: स्टेपीज़ (कान); सबसे बड़ी हड्डी: फीमर (जांघ)।', example: 'Total bones in adult human = 206.' },
  { id: 'xgs-6', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Speed of light in vacuum vs Speed of sound in dry air (at 20°C).', frontHi: 'निर्वात में प्रकाश की चाल और हवा में ध्वनि की चाल कितनी होती है?', back: 'Light: 3 × 10⁸ m/s · Sound: ~343 m/s (sound CANNOT travel in vacuum)', backHi: 'प्रकाश: 3×10⁸ m/s · ध्वनि: ~343 m/s (निर्वात में नहीं चलती)', definition: 'Sound travels FASTEST in solids (steel > water > air) because particles are closest.', definitionHi: 'ध्वनि की चाल सबसे अधिक ठोस (इस्पात) में होती है।', example: 'That’s why lightning is seen before thunder is heard.' },
  { id: 'xgs-7', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Instrument used to measure Blood Pressure, Atmospheric Pressure, Humidity, Earthquake.', frontHi: 'रक्तचाप, वायुदाब, आर्द्रता और भूकंप मापने वाले यंत्रों के नाम:', back: 'Sphygmomanometer · Barometer · Hygrometer · Seismograph (Richter scale)', backHi: 'स्फिग्मोमैनोमीटर · बैरोमीटर · हाइग्रोमीटर · सिस्मोग्राफ', definition: 'Anemometer measures wind speed; Lactometer tests milk purity.', definitionHi: 'पाइरोमीटर अत्यंत उच्च तापमान (जैसे सूर्य का) मापता है।', example: 'Normal adult BP = 120/80 mmHg.' },
  { id: 'xgs-8', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Which acid is found in Vinegar, Lemon, Ant sting, Curd, Tomato, Apple?', frontHi: 'सिरका, नींबू, चींटी के डंक, दही, टमाटर और सेब में कौन से अम्ल होते हैं?', back: 'Acetic · Citric · Formic (Methanoic) · Lactic · Oxalic · Malic', backHi: 'एसीटिक · सिट्रिक · फॉर्मिक · लैक्टिक · ऑक्सैलिक · मैलिक', definition: 'Stomach gastric juice contains Hydrochloric Acid (HCl).', definitionHi: 'इमली में टार्टरिक अम्ल (Tartaric acid) पाया जाता है।', example: 'Guaranteed 1-mark GS question.' },
  { id: 'xgs-9', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Composition of Brass, Bronze, Solder, and Stainless Steel.', frontHi: 'पीतल (Brass), कांसा (Bronze), सोल्डर और स्टेनलेस स्टील किन धातुओं से बनते हैं?', back: 'Brass: Cu+Zn · Bronze: Cu+Sn · Solder: Pb+Sn · Stainless Steel: Fe+Cr+Ni+C', backHi: 'पीतल: तांबा+जस्ता · कांसा: तांबा+टिन · सोल्डर: सीसा+टिन', definition: 'Trick: “पिताजी” = पीतल (तांबा + जिंक).', definitionHi: 'तांबा + टिन = कांसा (सिंधु घाटी सभ्यता की मुख्य धातु)।', example: 'Amalgam always contains Mercury (Hg).' },
  { id: 'xgs-10', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Which metal is liquid at room temperature, and which non-metal is liquid?', frontHi: 'कमरे के ताप पर द्रव अवस्था में कौन सी धातु और कौन सी अधातु पाई जाती है?', back: 'Liquid Metal: Mercury (Hg) · Liquid Non-metal: Bromine (Br)', backHi: 'द्रव धातु: पारा (Hg) · द्रव अधातु: ब्रोमीन (Br)', definition: 'Graphite is the only non-metal that conducts electricity well.', definitionHi: 'हीरा प्रकृति का सबसे कठोर पदार्थ है (कार्बन का अपरूप)।', example: 'Sodium & Potassium are soft metals kept under kerosene.' },
  { id: 'xgs-11', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Lifespan of RBC, WBC, and Platelets in human blood.', frontHi: 'मानव रक्त में RBC, WBC और प्लेटलेट्स का जीवनकाल कितना होता है?', back: 'RBC: ~120 days · WBC: 1–7 days · Platelets: 7–10 days', backHi: 'RBC: ~120 दिन · WBC: कुछ दिन · प्लेटलेट्स: 7–10 दिन', definition: 'Spleen is called the “Graveyard of RBCs”.', definitionHi: 'प्लीहा (Spleen) को RBC का कब्रिस्तान कहते हैं।', example: 'Hemoglobin gives RBC its red colour and carries O₂.' },
  { id: 'xgs-12', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Normal human body temperature in °C, °F, and Kelvin.', frontHi: 'स्वस्थ मानव शरीर का सामान्य तापमान °C, °F और केल्विन में:', back: '37°C = 98.6°F = 310 K', backHi: '37°C = 98.6°F = 310 K', definition: '−40°C is the exact temperature where Celsius and Fahrenheit scales read the same.', definitionHi: '−40° पर सेल्सियस व फारेनहाइट दोनों समान होते हैं।', example: 'Conversion: F = (9/5)C + 32.' },
  { id: 'xgs-13', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Ozone layer lies in which atmospheric layer & which gas depletes it?', frontHi: 'ओजोन परत (O₃) वायुमंडल की किस परत में है और इसे कौन सी गैस नष्ट करती है?', back: 'Stratosphere (समताप मंडल) · Depleted by CFCs (Chlorofluorocarbons)', backHi: 'समताप मंडल · CFC गैसें (रोकथाम हेतु मॉन्ट्रियल प्रोटोकॉल 1987)', definition: 'Ozone Day is celebrated every year on 16 September.', definitionHi: 'ओजोन की मोटाई डॉबसन इकाई (DU) में मापी जाती है।', example: 'Blocks harmful UV-B radiation.' },
  { id: 'xgs-14', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'What is Dry Ice and Laughing Gas chemically?', frontHi: 'शुष्क बर्फ (Dry Ice) और हँसाने वाली गैस (Laughing Gas) के रासायनिक नाम:', back: 'Dry Ice: Solid CO₂ · Laughing Gas: Nitrous Oxide (N₂O)', backHi: 'शुष्क बर्फ: ठोस CO₂ · लाफिंग गैस: नाइट्रस ऑक्साइड (N₂O)', definition: 'Marsh Gas = Methane (CH₄); Bleaching Powder = CaOCl₂.', definitionHi: 'मार्श गैस = मेथेन (CH₄); विरंजक चूर्ण = CaOCl₂।', example: 'Dry ice sublimates directly from solid to gas.' },
  { id: 'xgs-15', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Cell organelles nicknamed Powerhouse, Suicidal Bag, Protein Factory, Control Centre.', frontHi: 'कोशिका का बिजलीघर, आत्महत्या की थैली, प्रोटीन फैक्ट्री और नियंत्रक किसे कहते हैं?', back: 'Mitochondria · Lysosome · Ribosome · Nucleus', backHi: 'माइटोकॉन्ड्रिया · लाइसोसोम · राइबोसोम · केंद्रक', definition: 'Mitochondria produce ATP energy via cellular respiration.', definitionHi: 'क्लोरोप्लास्ट को पादप कोशिका का “रसोईघर” कहते हैं।', example: 'Cell discovered by Robert Hooke (1665).' },
  { id: 'xgs-16', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · UPSC · Space', front: 'Chandrayaan-3 Vikram lander landing site name & National Space Day.', frontHi: 'चंद्रयान-3 के लैंडिंग स्थल का नाम और राष्ट्रीय अंतरिक्ष दिवस कब मनाया जाता है?', back: 'Shiv Shakti Point (Lunar South Pole) · National Space Day: 23 August', backHi: 'शिव शक्ति पॉइंट · 23 अगस्त (2023 की ऐतिहासिक सॉफ्ट लैंडिंग)', definition: 'India became the 1st nation to land near the Moon’s South Pole.', definitionHi: 'रोवर का नाम ‘प्रज्ञान’ और लैंडर का नाम ‘विक्रम’ था।', example: 'ISRO HQ: Bengaluru (founded 1969).' },
  { id: 'xgs-17', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Which diseases are caused by Virus, Bacteria, Protozoa, and Fungi?', frontHi: 'विषाणु, जीवाणु, प्रोटोजोआ व कवक से होने वाले 2-2 प्रमुख रोग:', back: 'Virus: Polio, Dengue · Bacteria: TB, Typhoid · Protozoa: Malaria · Fungi: Ringworm', backHi: 'वायरस: पोलियो, डेंगू · जीवाणु: TB, टायफाइड · प्रोटोजोआ: मलेरिया · कवक: दाद', definition: 'Antibiotics work ONLY against bacteria — never against viruses.', definitionHi: 'मलेरिया मादा एनोफिलीज मच्छर के माध्यम से प्लाज्मोडियम द्वारा फैलता है।', example: 'BCG vaccine protects against Tuberculosis (TB).' },
  { id: 'xgs-18', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'What is Escape Velocity on Earth?', frontHi: 'पृथ्वी का पलायन वेग (Escape Velocity) कितना होता है?', back: '11.2 km/s', backHi: '11.2 किमी/सेकंड', definition: 'On the Moon, escape velocity is only ~2.38 km/s — why it has no thick atmosphere.', definitionHi: 'किसी वस्तु को इस वेग से फेंकने पर वह पृथ्वी के गुरुत्वाकर्षण से बाहर निकल जाती है।', example: 'Independent of the projectile’s mass.' },
  { id: 'xgs-19', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'At what temperature does water have maximum density and minimum volume?', frontHi: 'जल का घनत्व किस तापमान पर अधिकतम होता है?', back: '4°C (1000 kg/m³ or 1 g/cm³)', backHi: '4°C तापमान पर (आयतन न्यूनतम होता है)', definition: 'Anomalous expansion lets lakes freeze only at the top while aquatic life survives below.', definitionHi: 'इसी कारण ठंडे प्रदेशों में बर्फ के नीचे मछलियाँ जीवित रहती हैं।', example: 'Ice floats because density of ice < water.' },
  { id: 'xgs-20', classLevel: 'competitive', deck: 'gk_science_gs', subject: 'General Science', examTag: 'SSC · RRB · GS', front: 'Primary colours of Light (Additive) vs Primary Pigments.', frontHi: 'प्रकाश के तीन प्राथमिक रंग (RGB) कौन से होते हैं?', back: 'Red, Green, and Blue (R + G + B = White light)', backHi: 'लाल, हरा और नीला (तीनों मिलकर श्वेत प्रकाश बनाते हैं)', definition: 'Red + Green = Yellow; Red + Blue = Magenta; Green + Blue = Cyan.', definitionHi: 'रंगीन टीवी व मोबाइल स्क्रीन RGB पिक्सल पर काम करती हैं।', example: 'Mnemonic: R-G-B.' },
];

function normalizeKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\u200B-\u200D\uFEFF]+/g, ' ')
    .replace(/[“”"'`.,!?;:()\[\]{}—–\-_/\\]/g, '')
    .trim()
    .slice(0, 140);
}

function getClassLevelOfDeck(deck: FlashcardDeckId): FlashcardClassLevel {
  if (
    deck === 'c10_science' ||
    deck === 'c10_maths' ||
    deck === 'c10_sst' ||
    deck === 'c10_english' ||
    deck === 'c10_hindi'
  ) {
    return 'class_10';
  }
  if (
    deck === 'gk_polity' ||
    deck === 'gk_science_gs' ||
    deck === 'gk_history_geo' ||
    deck === 'gk_reasoning_math' ||
    deck === 'gk_computer'
  ) {
    return 'competitive';
  }
  return 'class_12';
}

const DECK_SUBJECT_LABEL: Record<FlashcardDeckId, string> = {
  physics: 'Physics',
  chemistry: 'Chemistry',
  maths: 'Mathematics',
  biology: 'Biology',
  c12_hindi: 'Hindi Sahitya',
  c12_english: 'English',
  c10_science: 'Science',
  c10_maths: 'Maths',
  c10_sst: 'Social Science',
  c10_english: 'English',
  c10_hindi: 'Hindi',
  gk_polity: 'Polity & GK',
  gk_science_gs: 'General Science',
  gk_history_geo: 'History & Geography',
  gk_reasoning_math: 'Reasoning & Quant',
  gk_computer: 'Computer & AI',
};

const DEVANAGARI_RE = /[\u0900-\u097F]/;

function ensureBilingualFrontHi(front: string, frontHi?: string): string {
  const candidate = (frontHi || '').trim();
  if (candidate && DEVANAGARI_RE.test(candidate)) return candidate;
  const f = front.trim();

  const rules: [RegExp, string][] = [
    [/^Who is the poet of (.+)\?$/i, '$1 कविता के कवि कौन हैं?'],
    [/^Who is the author of (.+)\?$/i, '$1 के लेखक कौन हैं?'],
    [/^Who wrote (.+)\?$/i, '$1 किसने लिखा है?'],
    [/^Choose the synonym of (.+?)\.?$/i, '$1 का समानार्थी (Synonym) चुनें।'],
    [/^Choose the antonym of (.+?)\.?$/i, '$1 का विलोम शब्द (Antonym) चुनें।'],
    [/^Choose the past tense of (.+?)\.?$/i, '$1 का Past Tense (भूतकाल) रूप चुनें।'],
    [/^Choose the past participle of (.+?)\.?$/i, '$1 का Past Participle (तीसरा रूप) चुनें।'],
    [/^Choose the correct spelling\.?$/i, 'सही वर्तनी (Spelling) चुनें।'],
    [/^Choose the correct form:\s*(.+)$/i, 'सही क्रिया/शब्द रूप चुनें: $1'],
    [/^Choose the correct tense:\s*(.+)$/i, 'सही काल (Tense) चुनें: $1'],
    [/^Choose the correct article:\s*(.+)$/i, 'सही Article (a/an/the) चुनें: $1'],
    [/^Choose the correct preposition:\s*(.+)$/i, 'सही Preposition (संबंधबोधक) चुनें: $1'],
    [/^Choose the correct determiner:\s*(.+)$/i, 'सही Determiner चुनें: $1'],
    [/^Choose the correct relative pronoun:\s*(.+)$/i, 'सही Relative Pronoun चुनें: $1'],
    [/^Choose the correct reported speech:\s*(.+)$/i, 'सही Indirect Speech चुनें: $1'],
    [/^Choose the correct passive:\s*(.+)$/i, 'सही Passive Voice चुनें: $1'],
    [/^Choose the correct word:\s*(.+)$/i, 'सही शब्द चुनें: $1'],
    [/^Choose the correct conditional:\s*(.+)$/i, 'सही Conditional रूप चुनें: $1'],
    [/^Identify the figure of speech:\s*(.+)$/i, 'अलंकार (Figure of Speech) पहचानें: $1'],
    [/^Which of the following is (.+)\?$/i, 'निम्नलिखित में से कौन $1 है?'],
    [/^What is the meaning of (.+)\?$/i, '$1 का अर्थ क्या है?'],
    [/^Fill in the blank:\s*(.+)$/i, 'रिक्त स्थान भरें: $1'],
    [/^One word substitution:\s*(.+)$/i, 'अनेक शब्दों के लिए एक शब्द: $1'],
    [/^Choose the plural of (.+?)\.?$/i, '$1 का बहुवचन (Plural) चुनें।'],
  ];

  for (const [pattern, replacement] of rules) {
    if (pattern.test(f)) {
      return f.replace(pattern, replacement);
    }
  }
  return candidate || f;
}

function convertPyqToFlashcard(
  q: FrequentPyqQuestion,
  deck: FlashcardDeckId,
  prefix: string
): FlashcardItem | null {
  const answer = q.options?.[q.correctIndex];
  if (!answer || !q.question) return null;
  const answerHi = q.optionsHi?.[q.correctIndex] || answer;
  return {
    id: `${prefix}-${deck}-${q.id}`,
    classLevel: getClassLevelOfDeck(deck),
    deck,
    subject: DECK_SUBJECT_LABEL[deck],
    examTag: q.askedTag || q.subject,
    front: q.question,
    frontHi: ensureBilingualFrontHi(q.question, q.questionHi),
    back: answer,
    backHi: answerHi,
    definition: q.explanation || `${q.subject} · ${q.askedTag}`,
    definitionHi: q.explanationHi || q.explanation || answerHi,
    example: q.askedTagHi ? `परीक्षा संदर्भ: ${q.askedTagHi}` : undefined,
  };
}

function buildFormulaSheetCards(): FlashcardItem[] {
  const cards: FlashcardItem[] = [];
  for (const sheet of CLASS_11_12_FORMULA_SHEETS) {
    const deck: FlashcardDeckId =
      sheet.subject === 'Physics'
        ? 'physics'
        : sheet.subject === 'Chemistry'
          ? 'chemistry'
          : 'maths';
    const subjectLabel = DECK_SUBJECT_LABEL[deck];
    let idx = 0;
    for (const sec of sheet.sections) {
      if (sec.formulas) {
        for (const row of sec.formulas) {
          idx += 1;
          cards.push({
            id: `fs-${sheet.id}-f${idx}`,
            classLevel: 'class_12',
            deck,
            subject: subjectLabel,
            examTag: `${sheet.classLabel} · ${sheet.chapterLabel}`,
            front: `${row.name} — ${sheet.title}`,
            frontHi: `${row.name} (${sheet.titleHi})`,
            back: row.formula,
            backHi: row.note ? `${row.formula} · ${row.note}` : row.formula,
            definition: row.note
              ? `${sec.heading}: ${row.note}`
              : `${sec.heading} · ${sheet.title}`,
            definitionHi: row.note ? `${row.note} · ${sheet.goldenLineHi}` : sheet.goldenLineHi,
            example: sheet.coreIdeaHi,
          });
        }
      }
    }
    if (sheet.mostAskedQuestions) {
      sheet.mostAskedQuestions.forEach((maq, mIdx) => {
        const parts = maq.split('—').map((s) => s.trim());
        const qText = parts[0] || maq;
        cards.push({
          id: `fs-${sheet.id}-m${mIdx + 1}`,
          classLevel: 'class_12',
          deck,
          subject: subjectLabel,
          examTag: `${sheet.classLabel} · Most Asked`,
          front: `Key Exam Concept (${sheet.title}): ${qText}`,
          frontHi: `परीक्षा उपयोगी प्रश्न (${sheet.titleHi}): ${qText}`,
          back: parts.length > 1 ? parts.slice(1).join(' — ') : sheet.goldenLineHi,
          backHi: parts.length > 1 ? parts.slice(1).join(' — ') : sheet.goldenLineHi,
          definition: sheet.coreIdeaHi,
          definitionHi: sheet.coreIdeaHi,
          example: sheet.importantFacts?.[0],
        });
      });
    }
  }
  return cards;
}

function buildVerifiedGkCards(): FlashcardItem[] {
  const out: FlashcardItem[] = [];
  for (const q of VERIFIED_GK_QUESTIONS) {
    const answer = q.options?.[q.correctIndex];
    if (!answer) continue;
    const parts = q.question.split(' / ');
    const frontHi = parts[0]?.trim() || q.question;
    const front = parts[1]?.trim() || parts[0]?.trim() || q.question;
    const deck: FlashcardDeckId =
      q.categoryId === 'history_freedom' || q.categoryId === 'geography_env'
        ? 'gk_history_geo'
        : q.categoryId === 'science_tech' || q.categoryId === 'space_isro'
          ? 'gk_science_gs'
          : 'gk_polity';
    out.push({
      id: `vgk-${q.id}`,
      classLevel: 'competitive',
      deck,
      subject: DECK_SUBJECT_LABEL[deck],
      examTag: q.examUtility || 'Competitive GK',
      front,
      frontHi,
      back: answer,
      backHi: answer,
      definition: q.explanation,
      definitionHi: q.explanation,
      example: q.relatedFacts?.[0],
    });
  }
  return out;
}

function mapPyqToDecks(q: FrequentPyqQuestion): FlashcardDeckId[] {
  const s = (q.subject || '').toLowerCase();
  const isC10 = q.exams?.includes('board_10');
  const decks: FlashcardDeckId[] = [];

  if (s === 'physics') {
    decks.push('physics');
    if (isC10) decks.push('c10_science');
  } else if (s === 'chemistry') {
    decks.push('chemistry');
    if (isC10) decks.push('c10_science');
  } else if (s === 'mathematics') {
    decks.push('maths');
    if (isC10) decks.push('c10_maths');
  } else if (s === 'biology') {
    decks.push('biology');
    if (isC10) decks.push('c10_science');
  } else if (s === 'hindi') {
    decks.push('c12_hindi');
    decks.push('c10_hindi');
  } else if (s === 'english') {
    decks.push('c12_english');
    decks.push('c10_english');
  } else if (s === 'science') {
    decks.push('c10_science');
    decks.push('gk_science_gs');
  } else if (s === 'social science') {
    decks.push('c10_sst');
    decks.push('gk_history_geo');
  } else if (s === 'history' || s === 'geography') {
    decks.push('gk_history_geo');
    decks.push('c10_sst');
  } else if (s === 'polity' || s === 'economics' || s === 'economy') {
    decks.push('gk_polity');
  } else if (
    s === 'general knowledge' ||
    s === 'sports' ||
    s === 'awards & books' ||
    s === 'world gk'
  ) {
    decks.push('gk_polity');
  } else if (s === 'reasoning') {
    decks.push('gk_reasoning_math');
  } else if (s === 'computer') {
    decks.push('gk_computer');
  }
  return decks;
}

function buildAllBuiltinFlashcards(): FlashcardItem[] {
  const result: FlashcardItem[] = [];
  const seenIds = new Set<string>();
  const seenKeysByDeck = new Map<string, Set<string>>();

  const addIfUnique = (card: FlashcardItem): void => {
    if (!card.id || !card.front?.trim() || !card.back?.trim()) return;
    if (seenIds.has(card.id)) return;
    const deckKey = String(card.deck);
    let set = seenKeysByDeck.get(deckKey);
    if (!set) {
      set = new Set<string>();
      seenKeysByDeck.set(deckKey, set);
    }
    const norm = normalizeKey(card.front);
    if (!norm || set.has(norm)) return;
    set.add(norm);
    seenIds.add(card.id);
    result.push(card);
  };

  // 1. Hand-crafted core & booster cards always get highest priority
  for (const c of BUILTIN_FLASHCARDS) addIfUnique(c);
  for (const c of BOOSTER_FLASHCARDS_SCHOOLS) addIfUnique(c);
  for (const c of BOOSTER_FLASHCARDS_COMP) addIfUnique(c);
  for (const c of EXTRA_DECK_GUARANTEE_CARDS) addIfUnique(c);

  // 2. Class 11–12 Formula Revision Sheets (199 formulas & key exam concepts)
  for (const c of buildFormulaSheetCards()) addIfUnique(c);

  // 3. Verified Competitive GK Questions
  for (const c of buildVerifiedGkCards()) addIfUnique(c);

  // 4. Full Curated Bilingual PYQ Bank (1,072 verified MCQs mapped cleanly across decks)
  for (const q of CURATED_PYQ_BANK) {
    const targetDecks = mapPyqToDecks(q);
    for (const deck of targetDecks) {
      const card = convertPyqToFlashcard(q, deck, 'pyq');
      if (card) addIfUnique(card);
    }
  }

  return result;
}

export const ALL_BUILTIN_FLASHCARDS: FlashcardItem[] = buildAllBuiltinFlashcards();

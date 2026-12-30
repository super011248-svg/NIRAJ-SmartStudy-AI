/**
 * Complete Class 11 Book Solution subject & sub-subject catalog,
 * strictly ordered A to Z (alphabetically) as requested.
 */
export interface Class11SolutionSubSubject {
  id: string;
  name: string;
  nameHi: string;
  /** Optional hint to match uploaded PDFs via title/topic/subBook text */
  matchTerms: string[];
}

export interface Class11SolutionSubject {
  id: string;
  subjectKey: string;
  name: string;
  nameHi: string;
  subSubjects: Class11SolutionSubSubject[];
}

export const CLASS_11_SOLUTIONS_AZ: Class11SolutionSubject[] = [
  {
    id: 'accountancy',
    subjectKey: 'accountancy',
    name: 'Accountancy',
    nameHi: 'लेखाशास्त्र',
    subSubjects: [
      {
        id: 'financial_accounting_1',
        name: 'Financial Accounting Part I',
        nameHi: 'वित्तीय लेखांकन भाग I',
        matchTerms: ['financial accounting part i', 'part 1', 'part i', 'भाग 1', 'lekhashastra 1'],
      },
      {
        id: 'financial_accounting_2',
        name: 'Financial Accounting Part II',
        nameHi: 'वित्तीय लेखांकन भाग II',
        matchTerms: ['financial accounting part ii', 'part 2', 'part ii', 'भाग 2', 'lekhashastra 2'],
      },
    ],
  },
  {
    id: 'biology',
    subjectKey: 'biology',
    name: 'Biology',
    nameHi: 'जीव विज्ञान',
    subSubjects: [
      {
        id: 'botany',
        name: 'Botany',
        nameHi: 'वनस्पति विज्ञान (Botany)',
        matchTerms: ['botany', 'plant', 'वनस्पति', 'पादप'],
      },
      {
        id: 'zoology',
        name: 'Zoology',
        nameHi: 'जन्तु विज्ञान (Zoology)',
        matchTerms: ['zoology', 'animal', 'जन्तु', 'प्राणी'],
      },
    ],
  },
  {
    id: 'business',
    subjectKey: 'business',
    name: 'Business Studies',
    nameHi: 'व्यवसाय अध्ययन',
    subSubjects: [
      {
        id: 'finance_and_trade',
        name: 'Finance and Trade',
        nameHi: 'वित्त और व्यापार',
        matchTerms: ['finance', 'trade', 'वित्त', 'व्यापार'],
      },
      {
        id: 'foundations_of_business',
        name: 'Foundations of Business',
        nameHi: 'व्यवसाय के आधार',
        matchTerms: ['foundation', 'business', 'आधार', 'vyavasay'],
      },
    ],
  },
  {
    id: 'chemistry',
    subjectKey: 'chemistry',
    name: 'Chemistry',
    nameHi: 'रसायन विज्ञान',
    subSubjects: [
      {
        id: 'inorganic_chemistry',
        name: 'Inorganic Chemistry',
        nameHi: 'अकार्बनिक रसायन',
        matchTerms: ['inorganic', 'अकार्बनिक', 'p-block', 's-block', 'periodic'],
      },
      {
        id: 'organic_chemistry',
        name: 'Organic Chemistry',
        nameHi: 'कार्बनिक रसायन',
        matchTerms: ['organic', 'कार्बनिक', 'hydrocarbon', 'हाइड्रोकार्बन'],
      },
      {
        id: 'physical_chemistry',
        name: 'Physical Chemistry',
        nameHi: 'भौतिक रसायन',
        matchTerms: ['physical', 'भौतिक', 'thermodynamics', 'equilibrium', 'mole', 'atom'],
      },
    ],
  },
  {
    id: 'computer_science',
    subjectKey: 'computer',
    name: 'Computer Science / Informatics Practices',
    nameHi: 'कंप्यूटर साइंस / इन्फॉर्मेटिक्स प्रैक्टिसेज़',
    subSubjects: [
      {
        id: 'cs_organisation',
        name: 'Computer Systems & Organisation',
        nameHi: 'कंप्यूटर सिस्टम एवं ऑर्गनाइज़ेशन',
        matchTerms: ['system', 'organisation', 'hardware', 'software', 'boolean', 'encoding'],
      },
      {
        id: 'data_handling_sql',
        name: 'Data Handling & Database (SQL)',
        nameHi: 'डेटा हैंडलिंग एवं डेटाबेस (SQL)',
        matchTerms: ['sql', 'database', 'dbms', 'data handling', 'डेटाबेस'],
      },
      {
        id: 'programming_python',
        name: 'Programming (Python)',
        nameHi: 'प्रोग्रामिंग (Python)',
        matchTerms: ['python', 'programming', 'पाइथन', 'प्रोग्रामिंग', 'loop', 'list', 'tuple'],
      },
    ],
  },
  {
    id: 'economics',
    subjectKey: 'economics',
    name: 'Economics',
    nameHi: 'अर्थशास्त्र',
    subSubjects: [
      {
        id: 'indian_economic_development',
        name: 'Indian Economic Development',
        nameHi: 'भारतीय अर्थव्यवस्था का विकास',
        matchTerms: ['indian economic', 'development', 'भारतीय अर्थव्यवस्था'],
      },
      {
        id: 'microeconomics',
        name: 'Microeconomics',
        nameHi: 'व्यष्टि अर्थशास्त्र (Microeconomics)',
        matchTerms: ['micro', 'vyashti', 'व्यष्टि'],
      },
      {
        id: 'statistics_for_economics',
        name: 'Statistics for Economics',
        nameHi: 'अर्थशास्त्र में सांख्यिकी',
        matchTerms: ['statistics', 'सांख्यिकी', 'stat'],
      },
    ],
  },
  {
    id: 'english',
    subjectKey: 'english',
    name: 'English',
    nameHi: 'अंग्रेज़ी',
    subSubjects: [
      {
        id: 'grammar_writing',
        name: 'Grammar & Writing Skills',
        nameHi: 'व्याकरण एवं लेखन कौशल',
        matchTerms: ['grammar', 'writing', 'letter', 'essay', 'tense', 'व्याकरण'],
      },
      {
        id: 'literature_hornbill_snapshots',
        name: 'Literature (Hornbill / Snapshots)',
        nameHi: 'साहित्य (Hornbill / Snapshots)',
        matchTerms: ['hornbill', 'snapshots', 'literature', 'prose', 'poetry', 'poem'],
      },
    ],
  },
  {
    id: 'geography',
    subjectKey: 'geography',
    name: 'Geography',
    nameHi: 'भूगोल',
    subSubjects: [
      {
        id: 'fundamentals_physical_geography',
        name: 'Fundamentals of Physical Geography',
        nameHi: 'भौतिक भूगोल के मूल सिद्धांत',
        matchTerms: ['physical geography', 'fundamental', 'भौतिक भूगोल'],
      },
      {
        id: 'india_physical_environment',
        name: 'India: Physical Environment',
        nameHi: 'भारत: भौतिक पर्यावरण',
        matchTerms: ['india', 'environment', 'भारत', 'पर्यावरण'],
      },
      {
        id: 'practical_work_geography',
        name: 'Practical Work in Geography',
        nameHi: 'भूगोल में प्रयोगात्मक कार्य',
        matchTerms: ['practical', 'map', 'प्रयोगात्मक', 'मानचित्र'],
      },
    ],
  },
  {
    id: 'hindi',
    subjectKey: 'hindi',
    name: 'Hindi',
    nameHi: 'हिन्दी',
    subSubjects: [
      {
        id: 'antra_aroh',
        name: 'Antra / Aroh (गद्य एवं पद्य)',
        nameHi: 'अंतरा / आरोह (गद्य एवं पद्य)',
        matchTerms: ['antra', 'aroh', 'अंतरा', 'आरोह', 'गद्य', 'पद्य'],
      },
      {
        id: 'hindi_grammar',
        name: 'Grammar (व्याकरण एवं रचना)',
        nameHi: 'व्याकरण एवं रचना',
        matchTerms: ['grammar', 'vyakaran', 'व्याकरण', 'रचना', 'निबंध', 'पत्र'],
      },
      {
        id: 'vitan_antral',
        name: 'Vitan / Antral',
        nameHi: 'वितान / अंतराल',
        matchTerms: ['vitan', 'antral', 'antaral', 'वितान', 'अंतराल'],
      },
    ],
  },
  {
    id: 'history',
    subjectKey: 'history',
    name: 'History',
    nameHi: 'इतिहास',
    subSubjects: [
      {
        id: 'themes_in_world_history',
        name: 'Themes in World History',
        nameHi: 'विश्व इतिहास के कुछ विषय',
        matchTerms: ['world history', 'themes', 'विश्व इतिहास', 'itihas'],
      },
    ],
  },
  {
    id: 'mathematics',
    subjectKey: 'maths',
    name: 'Mathematics',
    nameHi: 'गणित',
    subSubjects: [
      {
        id: 'algebra',
        name: 'Algebra',
        nameHi: 'बीजगणित (Algebra)',
        matchTerms: ['algebra', 'complex', 'quadratic', 'binomial', 'sequence', 'permutation', 'बीजगणित'],
      },
      {
        id: 'calculus_limits_derivatives',
        name: 'Calculus (Limits & Derivatives)',
        nameHi: 'कलन (सीमाएँ और अवकलज)',
        matchTerms: ['calculus', 'limit', 'derivative', 'सीमा', 'अवकलज'],
      },
      {
        id: 'coordinate_geometry',
        name: 'Coordinate Geometry',
        nameHi: 'निर्देशांक ज्यामिति',
        matchTerms: ['coordinate', 'straight line', 'conic', '3d', 'निर्देशांक', 'ज्यामिति'],
      },
      {
        id: 'sets_relations_functions',
        name: 'Sets, Relations & Functions',
        nameHi: 'समुच्चय, संबंध एवं फलन',
        matchTerms: ['set', 'relation', 'function', 'समुच्चय', 'संबंध', 'फलन'],
      },
      {
        id: 'statistics_probability',
        name: 'Statistics & Probability',
        nameHi: 'सांख्यिकी एवं प्रायिकता',
        matchTerms: ['statistic', 'probability', 'सांख्यिकी', 'प्रायिकता'],
      },
      {
        id: 'trigonometry',
        name: 'Trigonometry',
        nameHi: 'त्रिकोणमिति (Trigonometry)',
        matchTerms: ['trigonometr', 'sin', 'cos', 'त्रिकोणमिति'],
      },
    ],
  },
  {
    id: 'physical_education',
    subjectKey: 'pe_health',
    name: 'Physical Education',
    nameHi: 'शारीरिक शिक्षा',
    subSubjects: [
      {
        id: 'anatomy_physiology',
        name: 'Anatomy & Physiology',
        nameHi: 'शरीर रचना एवं क्रिया विज्ञान',
        matchTerms: ['anatomy', 'physiology', 'शरीर', 'fitness'],
      },
      {
        id: 'sports_yoga',
        name: 'Sports & Yoga',
        nameHi: 'खेल एवं योग',
        matchTerms: ['sport', 'yoga', 'खेल', 'योग', 'olympic'],
      },
    ],
  },
  {
    id: 'physics',
    subjectKey: 'physics',
    name: 'Physics',
    nameHi: 'भौतिक विज्ञान',
    subSubjects: [
      {
        id: 'mechanics',
        name: 'Mechanics',
        nameHi: 'यांत्रिकी (Mechanics)',
        matchTerms: ['mechanic', 'kinematic', 'motion', 'newton', 'work', 'energy', 'gravitation', 'यांत्रिकी', 'गति'],
      },
      {
        id: 'properties_bulk_matter',
        name: 'Properties of Bulk Matter',
        nameHi: 'स्थूल द्रव्य के गुण',
        matchTerms: ['bulk matter', 'solid', 'fluid', 'viscosity', 'elastic', 'स्थूल', 'द्रव्य'],
      },
      {
        id: 'thermodynamics_kinetic_theory',
        name: 'Thermodynamics & Kinetic Theory',
        nameHi: 'ऊष्मागतिकी एवं अणुगति सिद्धांत',
        matchTerms: ['thermodynamic', 'kinetic', 'heat', 'ऊष्मागतिकी', 'अणुगति'],
      },
      {
        id: 'waves_oscillations',
        name: 'Waves & Oscillations',
        nameHi: 'दोलन एवं तरंगें',
        matchTerms: ['wave', 'oscillation', 'shm', 'दोलन', 'तरंग'],
      },
    ],
  },
  {
    id: 'pol_science',
    subjectKey: 'pol_science',
    name: 'Political Science',
    nameHi: 'राजनीति विज्ञान',
    subSubjects: [
      {
        id: 'indian_constitution_at_work',
        name: 'Indian Constitution at Work',
        nameHi: 'भारत का संविधान: सिद्धांत और व्यवहार',
        matchTerms: ['constitution', 'संविधान'],
      },
      {
        id: 'political_theory',
        name: 'Political Theory',
        nameHi: 'राजनीतिक सिद्धांत',
        matchTerms: ['political theory', 'राजनीतिक सिद्धांत', 'liberty', 'equality', 'justice'],
      },
    ],
  },
  {
    id: 'psychology',
    subjectKey: 'psychology',
    name: 'Psychology',
    nameHi: 'मनोविज्ञान',
    subSubjects: [
      {
        id: 'intro_psychology',
        name: 'Introduction to Psychology',
        nameHi: 'मनोविज्ञान का परिचय',
        matchTerms: ['psychology', 'manovigyan', 'मनोविज्ञान'],
      },
    ],
  },
  {
    id: 'sociology',
    subjectKey: 'sociology',
    name: 'Sociology',
    nameHi: 'समाजशास्त्र',
    subSubjects: [
      {
        id: 'introducing_sociology',
        name: 'Introducing Sociology',
        nameHi: 'समाजशास्त्र परिचय',
        matchTerms: ['introducing sociology', 'समाजशास्त्र परिचय'],
      },
      {
        id: 'understanding_society',
        name: 'Understanding Society',
        nameHi: 'समाज का बोध',
        matchTerms: ['understanding society', 'समाज का बोध'],
      },
    ],
  },
];

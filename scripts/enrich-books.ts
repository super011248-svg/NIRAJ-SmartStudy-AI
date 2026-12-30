import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import { CLASS_12_STUDY_PACKS } from '../server/class12StudyPacks.ts';
import type { BookPdfEntry } from '../server/bookPdfLibrary.ts';

const DATA_JSON = path.resolve('data/book-library/books.json');
const MIRROR_JSON = path.resolve('.data/book-library/books.json');
const DATA_DIR = path.resolve('data/book-library');
const MIRROR_DIR = path.resolve('.data/book-library');

function generatePhysicsPdf(title: string, subtitle: string, pack: any): Buffer {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  // Page 1: Title and Overview
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 42, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text('NCERT CLASS 12 PHYSICS (भौतिक विज्ञान) • DIGITAL TEXTBOOK', margin, 15);

  doc.setFontSize(18);
  doc.text(title, margin, 27);

  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFontSize(10);
  doc.text(subtitle, margin, 36);

  // Content Box
  let y = 52;
  doc.setTextColor(30, 41, 59); // slate-800
  doc.setFontSize(14);
  doc.text('1. अध्याय परिचय एवं प्रमुख अवधारणाएँ (Chapter Overview)', margin, y);
  y += 7;

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const summaryLines = doc.splitTextToSize(pack?.aiSummary || 'इस अध्याय में एनसीईआरटी भौतिक विज्ञान के मूलभूत सिद्धांतों का विस्तृत विवरण प्रस्तुत किया गया है।', contentWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 5 + 8;

  // Key Theory Branches
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(13);
  doc.text('2. मुख्य सिद्धांत, नियम एवं सूत्र (Key Principles & Formulas)', margin, y);
  y += 8;

  const branches = pack?.mindMap?.branches || [];
  branches.forEach((b: any) => {
    if (y > pageHeight - 35) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235); // blue-600
    doc.text(`• ${b.title}:`, margin, y);
    y += 6;

    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    (b.points || []).forEach((pt: string) => {
      const ptLines = doc.splitTextToSize(`   - ${pt}`, contentWidth - 4);
      if (y > pageHeight - 25) {
        doc.addPage();
        y = 20;
      }
      doc.text(ptLines, margin, y);
      y += ptLines.length * 4.5 + 1;
    });
    y += 3;
  });

  // Practice MCQs Page
  doc.addPage();
  y = 22;
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('3. महत्वपूर्ण बहुविकल्पीय प्रश्न (Practice MCQs with Explanation)', margin, 18);

  y = 38;
  const mcqs = pack?.mcqs || [];
  mcqs.forEach((m: any, idx: number) => {
    if (y > pageHeight - 45) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    const qLines = doc.splitTextToSize(`Q${idx + 1}. ${m.question}`, contentWidth);
    doc.text(qLines, margin, y);
    y += qLines.length * 5 + 3;

    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    (m.options || []).forEach((opt: string, oi: number) => {
      const isCorrect = oi === m.correctIndex;
      doc.text(`    (${String.fromCharCode(65 + oi)}) ${opt} ${isCorrect ? '  [✓ उत्तर]' : ''}`, margin, y);
      y += 4.5;
    });

    if (m.explanation) {
      doc.setFontSize(8.5);
      doc.setTextColor(5, 150, 105); // emerald-600
      const expLines = doc.splitTextToSize(`    स्पष्टीकरण: ${m.explanation}`, contentWidth - 8);
      doc.text(expLines, margin, y);
      y += expLines.length * 4 + 4;
    } else {
      y += 3;
    }
  });

  return Buffer.from(doc.output('arraybuffer'));
}

async function main() {
  const books: BookPdfEntry[] = JSON.parse(fs.readFileSync(DATA_JSON, 'utf8'));
  console.log('Original books count:', books.length);

  const physicsPacks = CLASS_12_STUDY_PACKS.filter((p) => p.subjectKey === 'physics');
  console.log('Available physics packs:', physicsPacks.length);

  // Map 15 physics entries
  const physicsEntries = books.filter((b) => b.subjectKey === 'physics');
  console.log('Physics entries in books.json:', physicsEntries.length);

  physicsEntries.forEach((entry, i) => {
    const pack = physicsPacks[i < 8 ? i : i === 8 ? 7 : i - 1];
    const isPart1 = i < 9;
    const partNum = isPart1 ? 1 : 2;
    const chNum = i === 8 ? undefined : i < 8 ? i + 1 : i;

    let cleanTitle = '';
    let cleanTopic = '';
    if (i < 8) {
      cleanTitle = pack ? pack.titleHi : `भाग 1 — अध्याय ${chNum}: भौतिक विज्ञान`;
      cleanTopic = pack ? pack.topicHi || pack.topic : `कक्षा 12 भौतिक विज्ञान अध्याय ${chNum}`;
    } else if (i === 8) {
      cleanTitle = 'भाग 1 — भौतिक विज्ञान भाग 1 संपूर्ण अभ्यास हल एवं प्रयोगशाला';
      cleanTopic = 'NCERT Class 12 Physics Part 1 Complete Solutions & Lab Guide';
    } else {
      cleanTitle = pack ? pack.titleHi : `भाग 2 — अध्याय ${chNum}: भौतिक विज्ञान`;
      cleanTopic = pack ? pack.topicHi || pack.topic : `कक्षा 12 भौतिक विज्ञान अध्याय ${chNum}`;
    }

    entry.title = cleanTitle;
    entry.titleHi = cleanTitle;
    entry.topic = cleanTopic;
    entry.topicHi = cleanTopic;
    entry.part = partNum;
    entry.chapterNumber = chNum;
    entry.subBook = isPart1 ? 'bhautiki_12_1' : 'bhautiki_12_2';
    entry.bookNumber = isPart1
      ? `12-PHY-P1-${String(i + 1).padStart(2, '0')}`
      : `12-PHY-P2-${String(i + 1).padStart(2, '0')}`;

    if (pack) {
      entry.aiSummary = pack.aiSummary;
      entry.mindMap = pack.mindMap;
      entry.diagrams = pack.diagrams;
      entry.mcqs = pack.mcqs.map((m: any, mi: number) => ({
        id: `bkq_${entry.id}_${mi + 1}`,
        question: m.question,
        options: m.options,
        correctIndex: m.correctIndex,
        explanation: m.explanation,
        topic: cleanTitle,
        subject: 'physics',
        chapter: cleanTitle,
        classId: '12',
      }));
      entry.aiIndexed = true;
      entry.autoGenStatus = 'ready';
    }

    // Check physical file on disk
    const targetFile = entry.pdfFileName;
    const dataPath = path.join(DATA_DIR, targetFile);
    const mirrorPath = path.join(MIRROR_DIR, targetFile);

    const exists = fs.existsSync(dataPath) && fs.statSync(dataPath).size > 0;
    if (!exists) {
      console.log(`Generating PDF for ${cleanTitle} -> ${targetFile}`);
      const pdfBuf = generatePhysicsPdf(cleanTitle, cleanTopic, pack);
      fs.writeFileSync(dataPath, pdfBuf);
      fs.writeFileSync(mirrorPath, pdfBuf);
      entry.pdfSizeBytes = pdfBuf.length;
      entry.pageCount = 3;
    } else {
      entry.pdfSizeBytes = fs.statSync(dataPath).size;
      console.log(`Existing file preserved for ${cleanTitle} -> ${targetFile} (${entry.pdfSizeBytes} bytes)`);
    }
  });

  // Now ensure Class 10 and Class 11 uploaded books are present in books.json
  const existingIds = new Set(books.map((b) => b.id));

  const extraBooks: BookPdfEntry[] = [
    {
      id: 'bookpdf_10_eng_solution',
      bookNumber: '10-ENG-SOL-01',
      classId: '10',
      medium: 'both',
      stream: 'general',
      category: 'solution',
      subjectKey: 'english',
      title: 'Class 10 English — Complete Textbook Solution (Prose, Poetry & Grammar)',
      titleHi: 'कक्षा 10 अंग्रेजी — संपूर्ण टेक्स्टबुक हल (Prose, Poetry व Grammar)',
      topic: 'Class 10 English First Flight & Footprints without Feet Complete Guide',
      topicHi: 'कक्षा 10 अंग्रेजी संपूर्ण सॉल्यूशन व प्रश्नोत्तर',
      isAllBookPdf: true,
      order: 1,
      pdfFileName: 'bk_10_english_solution.pdf',
      pdfOriginalName: 'Class_10_English_Complete_Solution.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_10_english_solution.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_10_english_solution.pdf')).size : 1146104,
      pageCount: 152,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'bookpdf_10_hindi_solution',
      bookNumber: '10-HIN-SOL-01',
      classId: '10',
      medium: 'hindi',
      stream: 'general',
      category: 'solution',
      subjectKey: 'hindi',
      title: 'कक्षा 10 हिंदी — संपूर्ण हल एवं प्रश्नोत्तर (गद्य, पद्य व व्याकरण)',
      titleHi: 'कक्षा 10 हिंदी — संपूर्ण हल एवं प्रश्नोत्तर (गद्य, पद्य व व्याकरण)',
      topic: 'Class 10 Hindi Complete Solutions & Board Exam Q&A Guide',
      topicHi: 'कक्षा 10 हिंदी गद्य, पद्य व व्याकरण संपूर्ण समाधान',
      isAllBookPdf: true,
      order: 1,
      pdfFileName: 'bk_10_hindi_solution.pdf',
      pdfOriginalName: 'Class_10_Hindi_Complete_Solution.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_10_hindi_solution.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_10_hindi_solution.pdf')).size : 1551900,
      pageCount: 216,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    // Class 11 English chapters
    {
      id: 'bookpdf_11_eng_ch01',
      bookNumber: '11-ENG-01',
      classId: '11',
      medium: 'both',
      stream: 'general',
      category: 'book',
      subjectKey: 'english',
      title: 'Chapter 1: A Bottle of Dew',
      titleHi: 'अध्याय 1: A Bottle of Dew',
      topic: 'English Textbook Chapter 1 with Activities & Exercises',
      topicHi: 'अंग्रेजी पाठ्यपुस्तक अध्याय 1',
      chapterNumber: 1,
      isAllBookPdf: false,
      order: 1,
      pdfFileName: 'bk_11_english_ch01.pdf',
      pdfOriginalName: 'A_Bottle_of_Dew.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_11_english_ch01.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_11_english_ch01.pdf')).size : 3317796,
      pageCount: 38,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'bookpdf_11_eng_ch02',
      bookNumber: '11-ENG-02',
      classId: '11',
      medium: 'both',
      stream: 'general',
      category: 'book',
      subjectKey: 'english',
      title: 'Chapter 2: The Unlikely Best Friends',
      titleHi: 'अध्याय 2: The Unlikely Best Friends',
      topic: 'English Textbook Chapter 2 with Activities & Exercises',
      topicHi: 'अंग्रेजी पाठ्यपुस्तक अध्याय 2',
      chapterNumber: 2,
      isAllBookPdf: false,
      order: 2,
      pdfFileName: 'bk_11_english_ch02.pdf',
      pdfOriginalName: 'The_Unlikely_Best_Friends.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_11_english_ch02.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_11_english_ch02.pdf')).size : 4279547,
      pageCount: 36,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'bookpdf_11_eng_ch03',
      bookNumber: '11-ENG-03',
      classId: '11',
      medium: 'both',
      stream: 'general',
      category: 'book',
      subjectKey: 'english',
      title: 'Chapter 3: Neem Baba',
      titleHi: 'अध्याय 3: Neem Baba',
      topic: 'English Textbook Chapter 3 with Activities & Exercises',
      topicHi: 'अंग्रेजी पाठ्यपुस्तक अध्याय 3',
      chapterNumber: 3,
      isAllBookPdf: false,
      order: 3,
      pdfFileName: 'bk_11_english_ch03.pdf',
      pdfOriginalName: 'Neem_Baba.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_11_english_ch03.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_11_english_ch03.pdf')).size : 2959731,
      pageCount: 28,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'bookpdf_11_eng_ch04',
      bookNumber: '11-ENG-04',
      classId: '11',
      medium: 'both',
      stream: 'general',
      category: 'book',
      subjectKey: 'english',
      title: 'Chapter 4: Change of Heart',
      titleHi: 'अध्याय 4: Change of Heart',
      topic: 'English Textbook Chapter 4 with Activities & Exercises',
      topicHi: 'अंग्रेजी पाठ्यपुस्तक अध्याय 4',
      chapterNumber: 4,
      isAllBookPdf: false,
      order: 4,
      pdfFileName: 'bk_11_english_ch04.pdf',
      pdfOriginalName: 'Change_of_Heart.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_11_english_ch04.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_11_english_ch04.pdf')).size : 2427921,
      pageCount: 28,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'bookpdf_11_eng_ch05',
      bookNumber: '11-ENG-05',
      classId: '11',
      medium: 'both',
      stream: 'general',
      category: 'book',
      subjectKey: 'english',
      title: 'Chapter 5: Culture and Tradition — Hamara Bharat: Incredible India!',
      titleHi: 'अध्याय 5: Culture and Tradition — Hamara Bharat',
      topic: 'English Textbook Chapter 5 with Activities & Exercises',
      topicHi: 'अंग्रेजी पाठ्यपुस्तक अध्याय 5',
      chapterNumber: 5,
      isAllBookPdf: false,
      order: 5,
      pdfFileName: 'bk_11_english_ch05.pdf',
      pdfOriginalName: 'Hamara_Bharat.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_11_english_ch05.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_11_english_ch05.pdf')).size : 3600819,
      pageCount: 34,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'bookpdf_11_eng_full',
      bookNumber: '11-ENG-ALL',
      classId: '11',
      medium: 'both',
      stream: 'general',
      category: 'book',
      subjectKey: 'english',
      title: 'Class 11 English — Complete Textbook PDF (All Units & Chapters)',
      titleHi: 'कक्षा 11 अंग्रेजी — संपूर्ण पाठ्यपुस्तक PDF (सभी अध्याय)',
      topic: 'Complete English Reader Textbook with All Chapters (160 Pages)',
      topicHi: 'कक्षा 11 संपूर्ण अंग्रेजी पुस्तक (160 पृष्ठ)',
      isAllBookPdf: true,
      order: 0,
      pdfFileName: 'bk_11_english_full.pdf',
      pdfOriginalName: 'Class_11_English_Full_Book.pdf',
      pdfSizeBytes: fs.existsSync(path.join(DATA_DIR, 'bk_11_english_full.pdf')) ? fs.statSync(path.join(DATA_DIR, 'bk_11_english_full.pdf')).size : 11692613,
      pageCount: 160,
      mcqs: [],
      aiIndexed: true,
      published: true,
      section: 'school',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  for (const eb of extraBooks) {
    if (!existingIds.has(eb.id)) {
      books.push(eb);
      console.log(`Added new book entry: ${eb.title} (${eb.classId} / ${eb.subjectKey})`);
    }
  }

  // Save back to both data/book-library/books.json and .data/book-library/books.json
  fs.writeFileSync(DATA_JSON, JSON.stringify(books, null, 2), 'utf8');
  fs.writeFileSync(MIRROR_JSON, JSON.stringify(books, null, 2), 'utf8');
  console.log('Final books count:', books.length);
}

main().catch(console.error);

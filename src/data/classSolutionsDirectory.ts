import {
  getBooksForClassAndMedium,
  type LibraryClassId,
  type LibraryMedium,
} from './bookLibraryCatalog';
import { getSubBooksFor, type SubBookMeta } from './ncertLibraryStructure';
import {
  CLASS_11_SOLUTIONS_AZ,
  type Class11SolutionSubject,
  type Class11SolutionSubSubject,
} from './class11SolutionsCatalog';

export type ClassSolutionBook = Class11SolutionSubSubject;
export type ClassSolutionSubject = Class11SolutionSubject;

const SUBJECT_KEY_ALIASES: Record<string, string[]> = {
  math: ['math', 'maths', 'mathematics'],
  maths: ['maths', 'mathematics', 'math'],
  mathematics: ['mathematics', 'maths', 'math'],
  social_science: ['social_science', 'sst'],
  sst: ['sst', 'social_science'],
  physical_education: ['physical_education', 'pe_health'],
  pe_health: ['pe_health', 'physical_education'],
  business_studies: ['business_studies', 'business'],
  business: ['business', 'business_studies'],
  political_science: ['political_science', 'pol_science'],
  pol_science: ['pol_science', 'political_science'],
  computer_science: ['computer_science', 'computer'],
  computer: ['computer', 'computer_science'],
};

export function areSubjectKeysEquivalent(a: string, b: string): boolean {
  const ka = String(a || '').trim().toLowerCase();
  const kb = String(b || '').trim().toLowerCase();
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const aliasesA = SUBJECT_KEY_ALIASES[ka] || [ka];
  return aliasesA.includes(kb);
}

function getAllSubBooksForSubject(classId: string, subjectKey: string): SubBookMeta[] {
  const keys = SUBJECT_KEY_ALIASES[subjectKey.toLowerCase()] || [subjectKey.toLowerCase()];
  const seen = new Set<string>();
  const out: SubBookMeta[] = [];
  for (const key of keys) {
    for (const sub of getSubBooksFor(classId, key)) {
      const idKey = sub.id.toLowerCase();
      if (!seen.has(idKey)) {
        seen.add(idKey);
        out.push(sub);
      }
    }
  }
  return out;
}

function buildMatchTerms(sub: SubBookMeta): string[] {
  const terms = new Set<string>();
  const cleanId = sub.id.replace(/_/g, ' ').trim().toLowerCase();
  const cleanName = sub.name.trim().toLowerCase();
  const cleanNameHi = sub.nameHi.trim().toLowerCase();
  if (cleanId) terms.add(cleanId);
  if (cleanName) {
    terms.add(cleanName);
    const stripped = cleanName.replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (stripped.length >= 3) terms.add(stripped);
  }
  if (cleanNameHi && cleanNameHi !== cleanName) {
    terms.add(cleanNameHi);
    const strippedHi = cleanNameHi.replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (strippedHi.length >= 2) terms.add(strippedHi);
  }
  if (sub.part === 1 || sub.part === 2 || sub.part === 3) {
    terms.add(`part ${sub.part}`);
    terms.add(`भाग ${sub.part}`);
    terms.add(`(${sub.part})`);
  }
  return Array.from(terms);
}

/**
 * Returns the complete A-to-Z Subjects & Books/Sub-Books directory for any Class (1 to 12),
 * derived from the exact same book catalog and NCERT sub-book structure used in Book Library.
 * Class 11 keeps its rich 16-subject / 41-sub-subject A-to-Z catalog, enriched with any
 * matching NCERT textbook names from the library structure.
 */
export function getSolutionsDirectoryForClass(
  classId: LibraryClassId,
  medium: LibraryMedium
): ClassSolutionSubject[] {
  if (classId === '11') {
    const libraryBooks = getBooksForClassAndMedium('11', medium, 'all');
    const enriched = CLASS_11_SOLUTIONS_AZ.map((subj) => {
      const ncertSubs = getAllSubBooksForSubject('11', subj.subjectKey);
      const existingNames = new Set(
        subj.subSubjects.map((s) => s.name.trim().toLowerCase())
      );
      const mergedSubs: ClassSolutionBook[] = [...subj.subSubjects];
      for (const nsub of ncertSubs) {
        const lower = nsub.name.trim().toLowerCase();
        const alreadyCovered =
          existingNames.has(lower) ||
          subj.subSubjects.some((es) =>
            es.matchTerms.some((t) => lower.includes(t.toLowerCase()) || t.toLowerCase().includes(lower))
          );
        if (!alreadyCovered) {
          mergedSubs.push({
            id: nsub.id,
            name: nsub.name,
            nameHi: nsub.nameHi || nsub.name,
            matchTerms: buildMatchTerms(nsub),
          });
        }
      }
      mergedSubs.sort((a, b) => a.name.localeCompare(b.name));
      return {
        ...subj,
        subSubjects: mergedSubs,
      };
    });

    // Include any extra Class 11 library subject if not already in CLASS_11_SOLUTIONS_AZ
    for (const lb of libraryBooks) {
      const exists = enriched.some((s) => areSubjectKeysEquivalent(s.subjectKey, lb.subjectKey));
      if (!exists) {
        const ncertSubs = getAllSubBooksForSubject('11', lb.subjectKey);
        const books: ClassSolutionBook[] =
          ncertSubs.length > 0
            ? ncertSubs.map((nsub) => ({
                id: nsub.id,
                name: nsub.name,
                nameHi: nsub.nameHi || nsub.name,
                matchTerms: buildMatchTerms(nsub),
              }))
            : [
                {
                  id: `${lb.subjectKey}_main`,
                  name: lb.bookTitle,
                  nameHi: lb.bookTitleHi || lb.bookTitle,
                  matchTerms: [
                    lb.bookTitle.toLowerCase(),
                    (lb.bookTitleHi || '').toLowerCase(),
                    lb.subject.toLowerCase(),
                  ].filter(Boolean),
                },
              ];
        books.sort((a, b) => a.name.localeCompare(b.name));
        enriched.push({
          id: lb.subjectKey,
          subjectKey: lb.subjectKey,
          name: lb.subject,
          nameHi: lb.subjectHi,
          subSubjects: books,
        });
      }
    }

    enriched.sort((a, b) => a.name.localeCompare(b.name));
    return enriched;
  }

  const libraryBooks = getBooksForClassAndMedium(classId, medium, 'all');
  const subjects: ClassSolutionSubject[] = libraryBooks.map((lb) => {
    const ncertSubs = getAllSubBooksForSubject(classId, lb.subjectKey);
    const books: ClassSolutionBook[] =
      ncertSubs.length > 0
        ? ncertSubs.map((nsub) => ({
            id: nsub.id,
            name: nsub.name,
            nameHi: nsub.nameHi || nsub.name,
            matchTerms: buildMatchTerms(nsub),
          }))
        : [
            {
              id: `${lb.subjectKey}_main`,
              name: lb.bookTitle,
              nameHi: lb.bookTitleHi || lb.bookTitle,
              matchTerms: [
                lb.bookTitle.toLowerCase(),
                (lb.bookTitleHi || '').toLowerCase(),
                lb.subject.toLowerCase(),
                (lb.subjectHi || '').toLowerCase(),
              ].filter(Boolean),
            },
          ];

    books.sort((a, b) => a.name.localeCompare(b.name));

    return {
      id: lb.subjectKey,
      subjectKey: lb.subjectKey,
      name: lb.subject,
      nameHi: lb.subjectHi,
      subSubjects: books,
    };
  });

  subjects.sort((a, b) => a.name.localeCompare(b.name));
  return subjects;
}

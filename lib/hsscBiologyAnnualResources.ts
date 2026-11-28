const historicalXii = [
  [2025, true], [2024, true], [2023, true], [2022, false], [2021, false],
  [2019, true], [2018, true], [2017, true],
] as const;

const labels = {
  'paper-i': 'Paper I',
  'paper-ii': 'Paper II',
  key: 'Paper I answer key',
  emarking: 'Paper II e-marking notes',
};

type Kind = keyof typeof labels;

export function biologyAnnualFile(grade: 11 | 12, year: number, kind: Kind) {
  return `/materials/hssc/biology/biology-${grade === 11 ? 'xi' : 'xii'}-${year}-${kind}.pdf`;
}

function original(grade: 11 | 12, year: number, kind: Kind) {
  const roman = grade === 11 ? 'XI' : 'XII';
  const slug = `biology-${roman.toLowerCase()}-${year}-${kind}`;
  const combined = kind === 'paper-i' && (year === 2021 || year === 2022);
  const label = combined ? 'Paper I · Theory and Alternate to Practical' : labels[kind];
  return {
    grade, year, label, slug,
    title: `Class ${roman} Biology · ${year} ${label}`,
    href: `/resources/${slug}`,
    fileUrl: biologyAnnualFile(grade, year, kind),
  };
}

export function biology2026Notes(grade: 11 | 12) {
  return original(grade, 2026, 'emarking');
}

export function biology2026Tabs(grade: 11 | 12) {
  const roman = grade === 11 ? 'XI' : 'XII';
  return [
    ...([1, 2] as const).map(part => ({
      label: part === 1 ? 'Paper I' : 'Paper II',
      year: 2026,
      href: `/past-papers/BIO-${roman}-2026-P${part}`,
    })),
    biology2026Notes(grade),
  ];
}

const historicalArchives = historicalXii.map(([year, hasWritten]) => {
  const kinds: Kind[] = hasWritten ? ['paper-i', 'key', 'paper-ii', 'emarking'] : ['paper-i', 'key'];
  return kinds.map(kind => original(12, year, kind));
});

const originalArchives = [[biology2026Notes(11)], [biology2026Notes(12)], ...historicalArchives];

export function biologyAnnualOriginal(slug: string) {
  for (const archive of originalArchives) {
    const document = archive.find(item => item.slug === slug);
    if (document) return { document, tabs: document.year === 2026 ? biology2026Tabs(document.grade) : archive };
  }
  return undefined;
}

export function biologyAnnualResources(grade: 11 | 12) {
  return [...biology2026Tabs(grade), ...(grade === 12 ? historicalArchives.flat() : [])];
}

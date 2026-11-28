const root = '/materials/hssc/biology';
const guidePath = root + '/biology-hssc-resource-guide-2025.pdf';
const guidePages = {
  11: [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 14],
  12: [17, 18, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
};

export function hsscBiologyLearningResources(grade: 11 | 12) {
  const roman = grade === 11 ? 'XI' : 'XII';
  const base = `/akueb/${roman}/biology`;
  return {
    roman, base, guidePath, guidePages: guidePages[grade],
    guideHref: base + '/books?view=guide',
    earlierGuide: root + '/biology-xii-resource-guide-2022.pdf',
    conceptMap: root + `/biology-${roman.toLowerCase()}-concept-map.jpg`,
  };
}

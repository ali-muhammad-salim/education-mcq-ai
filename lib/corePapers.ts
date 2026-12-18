export const sources = {
  iIX: () => import('@/data/sscCore/iIX.json'),
  iX: () => import('@/data/sscCore/iX.json'),
  pIX: () => import('@/data/sscCore/pIX.json'),
  pX: () => import('@/data/sscCore/pX.json'),
};
const islamiyat = ['Qur’an-e-Majeed', 'Hadith Shareef', 'Mauzu’ati Mutala’a', 'Hidayat kay Serchashmay / Mashaheer-e-Islam'];
export const chapters = {
  iIX: islamiyat, iX: islamiyat,
  pIX: ['Ideological Basis of Pakistan', 'Historical Background 1857–1935', 'Emergence of Pakistan', 'Land, Climate and Environment of Pakistan', 'Resources of Pakistan'],
  pX: ['Economic Development', 'Population', 'Political Development in Pakistan 1947–2002', 'Society and Culture of Pakistan', 'Pakistan in World Affairs'],
};

// La phonétique est enregistrée en orthographe française ; l'anglaise s'en déduit sans ambiguïté (contrôlé mot à mot par scripts/i18n_test.mjs).
const EN = { ddj: 'jj', dj: 'j', ou: 'u', 'oû': 'û', ch: 'sh' };
export const english = w => w.replace(/ddj|dj|ou|oû|ch/g, x => EN[x]);

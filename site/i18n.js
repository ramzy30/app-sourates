// Langue de l'application : textes dans i18n/LANGUE.json, posés sur la page par data-t (texte), data-ta (aria-label), data-tp (indication du champ).
export const UIS = { fr: 'Français', en: 'English', ar: 'العربية', de: 'Deutsch', es: 'Español', id: 'Bahasa Indonesia', tr: 'Türkçe', ur: 'اردو' };
const saved = k => { try { return localStorage[k]; } catch { return undefined; } };
// Première visite : langues du téléphone. Les personnes déjà là avant ce choix gardent le français.
export const first = !saved('state') && !saved('seen');
const phone = (navigator.languages ?? [navigator.language]).map(x => x.toLowerCase().split('-')[0]).map(x => ({ in: 'id', fil: 'tl' })[x] ?? x);
export const ui = UIS[saved('ui')] ? saved('ui') : !first ? 'fr' : phone.find(k => UIS[k]) ?? 'en';
export const wishes = [...saved('ui') ? [ui] : [], ...phone, ui]; // langues voulues pour la traduction, par préférence
const text = await (await fetch(`i18n/${ui}.json`)).json();
export const T = (k, x = {}) => text[k].replace(/\{(\w+)\}/g, (_, n) => x[n] ?? '');
export const inside = s => ['fr', 'en', 'es'].includes(ui) ? s.replace(/^[VA]/, c => c.toLowerCase()) : s; // « Verset 3 » au milieu d'une phrase

const root = document.documentElement;
root.lang = ui; root.dir = ui === 'ar' || ui === 'ur' ? 'rtl' : 'ltr';
for (const e of document.querySelectorAll('[data-t]')) e.textContent = T(e.dataset.t);
for (const e of document.querySelectorAll('[data-ta]')) e.setAttribute('aria-label', T(e.dataset.ta));
for (const e of document.querySelectorAll('[data-tp]')) e.placeholder = T(e.dataset.tp);
for (const e of document.querySelectorAll('[data-set=speed]')) e.textContent = (+e.dataset.value).toLocaleString(ui, { numberingSystem: 'latn' });
for (const s of document.querySelectorAll('.ui')) {
  for (const [k, name] of Object.entries(UIS)) s.append(new Option(name, k));
  s.value = ui;
  s.onchange = () => {
    try {
      // Première page d'accueil : on repart comme si le téléphone était dans cette langue. Ensuite, seule une traduction restée dans la langue d'avant suit.
      if (!localStorage.seen && s.closest('#welcome')) { localStorage.removeItem('state'); localStorage.removeItem('lang'); }
      else if (localStorage.lang === ui && s.value !== 'ar') localStorage.lang = s.value;
      localStorage.ui = s.value;
    } catch { /* stockage refusé : la langue du téléphone reste */ }
    location.reload();
  };
}

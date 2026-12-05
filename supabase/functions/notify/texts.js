// MuscleMap — textes des notifications (plan validé par Fabien le 5 déc. 2026, claude/notifications-plan.md).
// Ton provocateur et rigolo pour tout le monde (pas de mode « sage »). Chaque notification = un titre tiré au hasard
// dans la liste de sa phase + un texte qui rappelle la priorité. L'anglais est adapté, pas traduit mot à mot.
// Garde-fous : jamais de remarque sur le physique, jamais de fausse science (« tes muscles fondent » à J+7…).
// {bg} = « beau gosse » ; « belle gosse » quand le corps féminin sera choisi (réglage body = 'f', projet suivant).

export const BG = { fr: { m: 'beau gosse', f: 'belle gosse' }, en: { m: 'handsome', f: 'gorgeous' } };

export const POOLS = {
  fr: {
    p1: [
      'Lève-toi de ton canap et va soulever de la fonte !',
      'C’est l’heure de faire gonfler le pump, {bg} !',
      'Va faire péter tes muscles aujourd’hui, {bg} !',
      'Tes muscles ont rechargé leurs batteries. Et toi ?',
      'Repos terminé. Retour à la fonte !',
      'La salle a appelé. Elle demande de tes nouvelles.',
      'Ce summer body va pas se travailler tout seul. Go à la salle !',
    ],
    p2: [
      'Arrête d’entraîner Jason sur GTA et va à la salle pour de vrai !',
      'Si tu veux faire des belles stories vertes, il faut lever de la fonte !',
      'Ton canap a pris ta forme. Mauvais signe.',
      'Ta carte vire au rouge. Et c’est pas un compliment.',
      'Netflix te demande si tu regardes encore. La salle aussi.',
      'Tes haltères ont lancé un avis de recherche.',
      'Les protéines de ton placard se demandent à quoi elles servent.',
      'Moins de scroll, plus de squats.',
    ],
    p3: [
      '{w} semaines. Tes haltères pensent que tu les as quittées.',
      'On a retrouvé ta motivation. Elle était sous le canapé.',
      'Ta carte est plus rouge qu’un coup de soleil à Mykonos.',
      'Tes muscles ont créé un groupe WhatsApp sans toi.',
      'Petit rappel : la salle existe toujours. On a vérifié.',
      'Le pump te manque. Avoue.',
    ],
    bye: ['Bon… ces rappels n’ont pas l’air de marcher.'],
  },
  en: {
    p1: [
      'Get off the couch and go lift something!',
      'Time to get that pump, {bg}!',
      'Go blow up those muscles today, {bg}!',
      'Your muscles have recharged. Have you?',
      'Rest is over. Back to the iron!',
      'The gym called. It wants to know how you’re doing.',
      'That summer body won’t build itself. Gym time!',
    ],
    p2: [
      'Stop training Jason in GTA and hit the gym for real!',
      'Want green-map stories? Time to lift some iron!',
      'Your couch has your shape now. Bad sign.',
      'Your map is turning red. Not a compliment.',
      'Netflix is asking if you’re still watching. So is the gym.',
      'Your dumbbells filed a missing person report.',
      'The protein in your cupboard wonders what it’s for.',
      'Less scrolling, more squatting.',
    ],
    p3: [
      '{w} weeks. Your dumbbells think you left them.',
      'We found your motivation. It was under the couch.',
      'Your map is redder than a sunburn in Mykonos.',
      'Your muscles started a group chat without you.',
      'Quick reminder: the gym still exists. We checked.',
      'You miss the pump. Admit it.',
    ],
    bye: ['Okay… these reminders don’t seem to work.'],
  },
};

// Textes sous le titre
export const BODY = {
  fr: {
    p1: 'Prêts : {list}. Go !',
    p2: '{n} jours sans séance. Priorité : {list}.',
    p3: 'Priorité : {list}. Une séance et ça repart.',
    bye: 'On arrête de t’embêter. Ta carte t’attend quand tu veux 💪',
    alert: 'Rien depuis {n} jours. Go !',
    alertMore: 'Rien depuis {n} jours. Aussi à travailler : {list}.',
    test: 'Tes rappels MuscleMap sont activés.',
    testTitle: 'C’est bon, ça marche 💪',
    and: 'et', more: 'et {n} autres',
  },
  en: {
    p1: 'Ready: {list}. Let’s go!',
    p2: '{n} days without a workout. Priority: {list}.',
    p3: 'Priority: {list}. One workout and you’re back.',
    bye: 'We’ll stop bugging you. Your map is here whenever you’re ready 💪',
    alert: 'Nothing for {n} days. Let’s go!',
    alertMore: 'Nothing for {n} days. Also to train: {list}.',
    test: 'Your MuscleMap reminders are on.',
    testTitle: 'It works 💪',
    and: 'and', more: 'and {n} more',
  },
};

// Alerte « à travailler » : titres accordés à chaque groupe musculaire (« ton dos », « tes pecs », « tes épaules »)
// d : « tes mollets » ; pl : pluriel ; f : féminin (accord de « délaissé »)
export const FORMS = {
  fr: {
    pectoraux: { d: 'tes pecs', pl: 1 }, epaules: { d: 'tes épaules', pl: 1, f: 1 }, trapezes: { d: 'tes trapèzes', pl: 1 },
    dos: { d: 'ton dos', pl: 0 }, biceps: { d: 'tes biceps', pl: 1 }, triceps: { d: 'tes triceps', pl: 1 },
    avantbras: { d: 'tes avant-bras', pl: 1 }, abdos: { d: 'tes abdos', pl: 1 }, fessiers: { d: 'tes fessiers', pl: 1 },
    quadriceps: { d: 'tes quadris', pl: 1 }, ischios: { d: 'tes ischios', pl: 1 }, adducteurs: { d: 'tes adducteurs', pl: 1 },
    mollets: { d: 'tes mollets', pl: 1 },
  },
  en: {
    pectoraux: { d: 'your pecs', pl: 1 }, epaules: { d: 'your shoulders', pl: 1 }, trapezes: { d: 'your traps', pl: 1 },
    dos: { d: 'your back', pl: 0 }, biceps: { d: 'your biceps', pl: 1 }, triceps: { d: 'your triceps', pl: 1 },
    avantbras: { d: 'your forearms', pl: 1 }, abdos: { d: 'your abs', pl: 1 }, fessiers: { d: 'your glutes', pl: 1 },
    quadriceps: { d: 'your quads', pl: 1 }, ischios: { d: 'your hamstrings', pl: 1 }, adducteurs: { d: 'your adductors', pl: 1 },
    mollets: { d: 'your calves', pl: 1 },
  },
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Titres de l'alerte : fonctions (forme du groupe, n jours) → texte ; les « bonus » ne valent que pour certains groupes
export const ALERTS = {
  fr: [
    (g) => `${cap(g.d)} ${g.pl ? 'ont' : 'a'} porté plainte.`,
    (g) => `${cap(g.d)} se ${g.pl ? 'sentent' : 'sent'} délaissé${g.f ? 'e' : ''}${g.pl ? 's' : ''}.`,
    (g) => `${cap(g.d)} te ${g.pl ? 'font' : 'fait'} la gueule.`,
    (g, n) => `${cap(g.d)} ${g.pl ? 'attendent leur' : 'attend son'} tour depuis ${n} jours.`,
    (g) => `Zappe pas ${g.d}, {bg} !`,
  ],
  en: [
    (g) => `${cap(g.d)} filed a complaint.`,
    (g) => `${cap(g.d)} ${g.pl ? 'feel' : 'feels'} neglected.`,
    (g) => `${cap(g.d)} ${g.pl ? 'are' : 'is'} giving you the silent treatment.`,
    (g, n) => `${cap(g.d)} ${g.pl ? 'have' : 'has'} been waiting ${n} days.`,
    (g) => `Don’t skip ${g.d}, {bg}!`,
  ],
};
export const ALERT_BONUS = {
  legs: { groups: ['quadriceps', 'ischios', 'adducteurs', 'mollets'],
    fr: ['Les jambes, c’est pas en option.', 'Les vrais potes ne sautent pas le leg day.'],
    en: ['Legs are not optional.', 'Friends don’t let friends skip leg day.'] },
  abs: { groups: ['abdos'],
    fr: ['Les abdos se font aussi à la salle, pas qu’à la cuisine.'],
    en: ['Abs are made in the kitchen. And at the gym.'] },
};

export const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? `{${k}}`));

// Append only. The prompt, expected form, distractor, source and normalization
// are replay inputs. Use a new version for revisions, including builder changes.
type Form = [
  id: string, lesson: string, concept: string, lemma: string, frame: string,
  answer: string, contrast: string, vocabularyId?: string, negative?: true,
];

// Without a vocabulary ID these are recognition contrasts. With one, the
// learner writes the missing form. Only the exact production form is scored.
const formPractice: Form[] = [
  ['shop-inside', 'where-are-you.location-review', 'inessive-ssa-ssa', 'kauppa', 'Olen ___. (missä?)', 'kaupassa', 'kauppassa', 'kauppa'],
  ['school-inside', 'where-are-you.location-review', 'inessive-ssa-ssa', 'koulu', 'Olen ___. (missä?)', 'koulussa', 'koulussä', 'koulu'],
  ['shop-to', 'where-are-you.location-review', 'location-vs-destination', 'kauppa', 'Menen ___. (minne?)', 'kauppaan', 'kaupassa', 'kauppa'],
  ['school-to', 'where-are-you.location-review', 'location-vs-destination', 'koulu', 'Menen ___. (minne?)', 'kouluun', 'koulussa', 'koulu'],
  ['actor', 'fi-ext-verbs.routine-endings', 'fi-ext-verbs.present-person', 'katsoa', 'Sinä ___ nyt.', 'katsot', 'katson', 'katsoa'],
  ['actor-name', 'fi-ext-verbs.routine-endings', 'fi-ext-verbs.present-person', 'etsiä', 'Aino ___ kynää.', 'etsii', 'etsin', 'etsiä'],
  ['negative-we', 'fi-ext-verbs.ask-and-negate', 'fi-ext-verbs.present-negatives', 'puhua', 'Me ___ suomea.', 'emme puhu', 'emme puhumme', 'puhua', true],
  ['negative-you', 'fi-ext-verbs.ask-and-negate', 'fi-ext-verbs.present-negatives', 'olla', 'Sinä ___ kotona.', 'et ole', 'et olet', 'olla', true],
  ['ask-tea', 'fi-ext-verbs.ask-and-negate', 'fi-ext-verbs.yes-no-question', 'ottaa', '___ sinä teetä?', 'otatko', 'otat', 'ottaa'],
  ['ask-eat', 'fi-ext-verbs.choose-an-infinitive', 'fi-ext-verbs.yes-no-question', 'syödä', '___ sinä nyt?', 'syötkö', 'syötko', 'syoda'],
  ['clean', 'fi-ext-verbs.check-a-shared-routine', 'fi-ext-verbs.type-four', 'siivota', 'Minä ___ tänään.', 'siivoan', 'siivotan', 'siivota'],
  ['choose', 'fi-ext-verbs.check-a-shared-routine', 'fi-ext-verbs.type-five', 'valita', 'Hän ___ paikan.', 'valitsee', 'valitsen', 'valita'],
  ['kitchen', 'fi-ext-housing.say-where', 'fi-ext-housing.inessive', 'keittiö', 'Avain on ___. (missä?)', 'keittiössä', 'keittiössa', 'keittiö'],
  ['bedroom', 'fi-ext-housing.say-where', 'fi-ext-housing.inessive', 'makuuhuone', 'Olen ___. (missä?)', 'makuuhuoneessa', 'makuuhuonessa', 'makuuhuone'],
  ['library-in', 'fi-ext-housing.say-from-and-to', 'fi-ext-housing.inner-triplets', 'kirjasto', 'Olen ___. (missä?)', 'kirjastossa', 'kirjastosta', 'kirjasto'],
  ['shop-from', 'fi-ext-housing.say-from-and-to', 'fi-ext-housing.inner-triplets', 'kauppa', 'Tulen ___. (mistä?)', 'kaupasta', 'kauppasta', 'kauppa'],
  ['library-to', 'fi-ext-housing.say-from-and-to', 'fi-ext-housing.inner-triplets', 'kirjasto', 'Menen ___. (minne?)', 'kirjastoon', 'kirjastosta', 'kirjasto'],
  ['location-role', 'fi-ext-housing.say-from-and-to', 'fi-ext-housing.inner-triplets', 'kauppa', 'Olen ___. (missä?)', 'kaupassa', 'kauppaan'],
  ['stop-from', 'fi-ext-housing.use-the-meeting-place', 'fi-ext-housing.outer-triplets', 'pysäkki', 'Tulen ___. (mistä?)', 'pysäkiltä', 'pysäkkiltä', 'pysakki'],
  ['stop-to', 'fi-ext-housing.use-the-meeting-place', 'fi-ext-housing.outer-triplets', 'pysäkki', 'Menen ___. (minne?)', 'pysäkille', 'pysäkiltä', 'pysakki'],
  ['station-role', 'fi-ext-housing.use-the-meeting-place', 'fi-ext-housing.outer-triplets', 'asema', 'Odotan ___. (missä?)', 'asemalla', 'asemalle'],
  ['count', 'fi-ext-shopping.tell-what-is-available', 'fi-ext-shopping.counts-and-stock', 'paita', 'Kaksi ___.', 'paitaa', 'paidat', 'paita'],
  ['agree', 'fi-ext-shopping.tell-what-is-available', 'fi-ext-shopping.counts-and-stock', 'punainen', '___ paidat', 'punaiset', 'punainen', 'punainen'],
  ['price', 'fi-ext-shopping.compare-item-labels', 'fi-ext-shopping.genitive-prices', 'takki', '___ hinta on 20 euroa.', 'takin', 'takkin', 'takki'],
  ['no-rain', 'fi-ext-dates.read-the-forecast', 'fi-ext-dates.weather-contrast', 'sataa', 'Huomenna ___.', 'ei sada', 'ei sataa', 'sataa', true],
  ['month', 'fi-ext-dates.find-the-date', 'fi-ext-dates.calendar-date', 'kesäkuu', '5. ___', 'kesäkuuta', 'kesäkuutä', 'kesäkuu'],
  ['ordinal', 'fi-ext-dates.suggest-a-time', 'fi-ext-dates.appointment-and-ordinals', 'viides', 'Tapaamme ___ toukokuuta.', 'viidentenä', 'viidentena', 'viides'],
  ['yesterday', 'fi-ext-past.say-what-happened', 'fi-ext-past.first-person-past', 'tulla', 'Eilen minä ___ kotiin.', 'tulin', 'tulen', 'tulla'],
  ['negative-past', 'fi-ext-past.say-what-did-not-happen', 'fi-ext-past.negative-past', 'mennä', 'Eilen minä ___ kouluun.', 'en mennyt', 'en mene', 'menna', true],
  ['portion', 'fi-ext-visits.choose-what-to-bring', 'fi-ext-visits.food-amount', 'salaatti', 'Tuon vähän ___.', 'salaattia', 'salaatia', 'salaatti'],
  ['door', 'fi-ext-visits.find-place-by-landmark', 'fi-ext-visits.genitive-landmark', 'ovi', 'Odotan ___ edessä.', 'oven', 'ovin', 'ovi'],
  ['to-her', 'fi-ext-work.ask-who-it-is-for', 'fi-ext-work.ask-who-it-is-for', 'hän', 'Annan avaimen ___. (kenelle?)', 'hänelle', 'häneltä', 'han'],
  ['from-you', 'fi-ext-work.say-who-it-is-from', 'fi-ext-work.say-who-it-is-from', 'sinä', 'Sain viestin ___. (keneltä?)', 'sinulta', 'sinulle', 'sina'],
  ['whole-book', 'fi-ext-arrangements.choose-the-object-form', 'fi-ext-arrangements.choose-the-object-form', 'kirja', 'Huomenna luen ___ kokonaan.', 'kirjan', 'kirjaa', 'kirja'],
  ['negated-book', 'fi-ext-arrangements.choose-the-object-form', 'fi-ext-arrangements.choose-the-object-form', 'kirja', 'En lue ___.', 'kirjaa', 'kirjan', 'kirja'],
  ['object-role', 'fi-ext-arrangements.choose-the-object-form', 'fi-ext-arrangements.choose-the-object-form', 'viesti', 'En lue ___.', 'viestiä', 'viestin'],
];

export const v2 = formPractice.map(([id, lesson, concept, lemma, frame, answer, contrast, vocabulary, negative]) => {
  const recognition = !vocabulary;
  const target = vocabulary ? 'vocab.' + vocabulary : 'grammar.' + concept;
  const choices = [{ id: 'a', text: answer }, { id: 'b', text: contrast }];
  if (id === 'location-role' || id === 'object-role') choices.reverse();
  return {
    version: 2, negative, language: 'fi', revision: 1,
    normalization: { profile: 'N1', unicode: 'NFC', caseSensitive: false, trimAndCollapseWhitespace: true,
      punctuationAsBoundary: ['.', ',', '!', '?'], ignoreTerminalPunctuation: false, preserveLetters: true },
    exercise: {
      id: 'ex.practice.fi.' + id, lessonId: 'lesson.' + lesson, intent: 'grammar',
      demand: recognition ? 'guided recognition' : 'independent production',
      prompt: lemma, stimulus: frame, hint: null, accepted: [recognition ? 'a' : answer],
      linked: vocabulary ? ['grammar.' + concept, target] : [target], scored: [target], reviewCandidate: false,
      feedback: { correct: 'Correct form.', notSure: 'Compare the model with the pattern.',
        specific: { [recognition ? 'b' : contrast]: 'Check the form in this context.' },
        other: 'Compare your answer with the model.' },
      ...(recognition ? { kind: 'multiple_choice', choices } : { kind: 'text_input', scoredForm: answer }),
    },
  };
});

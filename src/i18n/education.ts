import { authoredPresentation, authoredVocabulary } from './authored-course';
import type { CourseUnit } from '../domain/course/schema';
import type { VocabularyItem } from '../domain/vocabulary/schema';
import type { AppLocale } from './locale';

export type Localised = Readonly<{ sv: string; fi: string }>;
const both = (sv: string, fi: string): Localised => ({ sv, fi });
type Block =
  | { id: string; kind: 'text'; prose: Localised }
  | { id: string; kind: 'example'; target: string; translation: Localised };
type LessonOverlay = {
  title: Localised;
  objective: Localised;
  completion: Localised;
  completionHeading?: Localised;
  blocks: Record<string, readonly Block[]>;
  checkpoints?: Record<string, { heading: Localised; instruction: Localised }>;
  exercises: Record<string, { instruction: Localised; cue?: string; cueLanguage?: 'en'; hint?: Localised; feedback: Localised }>;
};

const p = (id: string, sv: string, fi: string): Block => ({ id, kind: 'text', prose: both(sv, fi) });
const e = (id: string, target: string, sv: string, fi: string): Block => ({ id, kind: 'example', target, translation: both(sv, fi) });

export const courseOverlays: Readonly<Record<string, LessonOverlay>> = {
  'lesson.hello.i-am-you-are': {
    title: both('Jag är, du är', 'Minä olen, sinä olet'),
    objective: both('Presentera dig och känn igen när någon tilltalar dig.', 'Esittele itsesi ja tunnista, kun joku puhuttelee sinua.'),
    completion: both('Du har övat minä olen, sinä olet och en kort följdfråga.', 'Harjoittelit ilmauksia minä olen ja sinä olet sekä lyhyttä jatkokysymystä.'),
    completionHeading: both('En egen presentation', 'Oma esittely'),
    blocks: {
      'step.hello.i-am-you-are.objective': [
        p('goal', 'Använd ”jag” och ”du” i en kort presentation.', 'Käytä minä- ja sinä-pronomineja lyhyessä esittelyssä.'),
      ],
      'step.hello.i-am-you-are.people-words': [
        e('speaker', 'minä', 'jag', 'puhuja itse'),
        e('listener', 'sinä', 'du', 'yksi puhuteltava henkilö'),
        p('singular', 'Sinä används när du talar till en person. Här övar du standardskriftspråk.', 'Sinä viittaa yhteen puhuteltavaan henkilöön. Harjoittelet yleiskielisiä muotoja.'),
      ],
      'step.hello.i-am-you-are.meet-olla': [
        e('lemma', 'olla', 'att vara', 'verbin perusmuoto'),
        e('first-person', 'olen', 'jag är', 'minä olen'),
        e('second-person', 'olet', 'du är', 'sinä olet'),
        p('intro-forms', 'Lär dig formerna olen och olet i en presentation.', 'Opettele muodot olen ja olet esittelyn yhteydessä.'),
      ],
      'step.hello.i-am-you-are.person-pattern': [
        e('speaker', 'Minä **olen** Aino.', 'Jag är Aino.', 'Puhuja esittelee itsensä.'),
        e('listener', 'Sinä **olet** Leo.', 'Du är Leo.', 'Puhuja puhuttelee Leoa.'),
        p('pattern', 'Olen hör ihop med minä, olet med sinä. Böjningen visar vem det handlar om.', 'Olen kuuluu minä-pronominin ja olet sinä-pronominin kanssa. Verbimuoto kertoo persoonan.'),
        e('without-subject', 'Olen Aino.', 'Jag är Aino.', 'Minä voidaan jättää pois, koska verbimuoto ilmaisee persoonan.'),
      ],
      'step.hello.i-am-you-are.introduction-chunks': [
        e('introduce', 'Olen Aino.', 'Jag är Aino.', 'Kerro oma nimesi jäsenellä Olen + nimi.'),
        e('return-turn', 'Entä sinä?', 'Och du?', 'Anna puheenvuoro toiselle esittelysi jälkeen.'),
      ],
      'step.hello.i-am-you-are.spoken-recognition': [
        e('spoken-forms', 'minä → mä; sinä → sä; olen → oon; olet → oot.', 'Vanliga former i samtal.', 'Tavallisia puhekielisiä muotoja.'),
        p('standard-writing', 'Använd de inlärda standardformerna i skrift här.', 'Käytä näissä kirjoitustehtävissä yleiskielisiä muotoja.'),
      ],
    },
    checkpoints: {
      'step.hello.i-am-you-are.person-check': {
        heading: both('Avslutande avstämning', 'Loppukertaus'),
        instruction: both('Välj formen för den du talar till.', 'Valitse puhuteltavalle sopiva muoto.'),
      },
    },
    exercises: {
      'ex.hello.i-am-you-are.match-person': {
        instruction: both('Para ihop varje finskt pronomen med dess engelska betydelse.', 'Yhdistä kukin suomen pronomini englanninkieliseen merkitykseensä.'),
        feedback: both('Pronomenet visar vem det handlar om.', 'Pronomini kertoo, kenestä puhutaan.'),
      },
      'ex.hello.i-am-you-are.choose-first-person': {
        instruction: both('Slutför presentationen.', 'Täydennä esittely.'),
        feedback: both('Olen används när du presenterar dig själv.', 'Olen sopii oman itsen esittelyyn.'),
      },
      'ex.hello.i-am-you-are.build-you-are': {
        instruction: both('Bygg meningen. Behåll pronomenet för den du talar till.', 'Muodosta lause. Säilytä puhuteltavaa tarkoittava pronomini.'),
        cue: 'You are Leo.', cueLanguage: 'en', feedback: both('Olet hör ihop med sinä.', 'Olet kuuluu sinä-pronominin kanssa.'),
      },
      'ex.hello.i-am-you-are.retrieve-i': {
        instruction: both('Skriv det finska pronomenet i standardskrift.', 'Kirjoita yleiskielinen suomen pronomini.'),
        cue: 'I', cueLanguage: 'en', feedback: both('Tänk på skillnaden mellan a och ä.', 'Huomaa a:n ja ä:n ero.'),
      },
      'ex.hello.i-am-you-are.retrieve-you': {
        instruction: both('Skriv det finska pronomenet för en person du talar till.', 'Kirjoita yhtä puhuteltavaa henkilöä tarkoittava pronomini.'),
        cue: 'you (one person)', cueLanguage: 'en', feedback: both('Det här är tilltal till en person.', 'Tässä puhutellaan yhtä henkilöä.'),
      },
      'ex.hello.i-am-you-are.introduce-aino': {
        instruction: both('Du heter Aino i övningen. Skriv presentationen på finska.', 'Nimesi on tässä harjoituksessa Aino. Kirjoita esittely suomeksi.'),
        cue: 'I am Aino', cueLanguage: 'en',
        hint: both('Använd standardskrift.', 'Käytä yleiskieltä.'),
        feedback: both('I en presentation kan verbformen ensam visa vem du menar.', 'Esittelyssä verbimuoto voi ilmaista persoonan yksinään.'),
      },
      'ex.hello.i-am-you-are.return-the-turn': {
        instruction: both('Ge ordet till den du talar med. Skriv den finska frasen.', 'Anna puheenvuoro keskustelukumppanille. Kirjoita ilmaus suomeksi.'),
        cue: 'And you?', cueLanguage: 'en', feedback: both('Frågan lämnar över turen.', 'Kysymys siirtää puheenvuoron toiselle.'),
      },
      'ex.hello.i-am-you-are.check-second-person': {
        instruction: both('Fyll luckan med rätt verbform i standardskrift.', 'Täydennä aukko yleiskielisellä verbimuodolla.'),
        feedback: both('Verbformen följer personen som tilltalas.', 'Verbimuoto määräytyy puhuteltavan persoonan mukaan.'),
      },
    },
  },
  'lesson.belongings.declare-an-item': {
    title: both('Berätta vad du har hittat', 'Kerro, mitä olet löytänyt'),
    objective: both('Säg till receptionen vad du har och fråga vad någon annan har.', 'Kerro vastaanotossa, mitä sinulla on, ja kysy, mitä toisella on.'),
    completion: both('Du har övat att säga vad du har och fråga den andra personen.', 'Harjoittelit omasta tavarasta kertomista ja toiselta kysymistä.'),
    blocks: {
      'step.belongings.desk-and-room': [
        e('book', 'en bok', 'en sak man läser', 'kirja'),
        e('room', 'ett rum', 'en plats i en byggnad', 'huone'),
        e('receipt', 'ett kvitto', 'ett köpebevis', 'kuitti'),
        e('mobile', 'en mobiltelefon', 'en telefon man bär med sig', 'matkapuhelin'),
        p('use', 'Öva artikeln tillsammans med bok och rum. Känn igen kvitto och mobiltelefon när du läser.', 'Harjoittele sanoja bok ja rum artikkeleineen. Tunnista lukiessasi kvitto ja mobiltelefon.'),
      ],
      'step.belongings.declare-possession': [
        e('book', 'Jag har en bok.', 'Säg vad du har med dig.', 'Minulla on kirja.'),
        e('card', 'Jag har ett kort.', 'Berätta vad du har, oavsett hur du fick det.', 'Minulla on kortti.'),
      ],
      'step.belongings.ask-the-holder': [
        e('statement', 'Du har ett kort.', 'Ett påstående.', 'Sinulla on kortti.'),
        e('question', 'Har du ett kort?', 'En ja- eller nej-fråga.', 'Onko sinulla kortti?'),
        p('order', 'I frågan kommer har före du.', 'Kysymyksessä har tulee ennen du-pronominia.'),
      ],
    },
    exercises: {
      'ex.belongings.sort-desk-labels': {
        instruction: both('Para ihop bibliotekets etiketter med deras engelska betydelser.', 'Yhdistä kirjaston nimilaput englanninkielisiin merkityksiin.'),
        feedback: both('Jämför orden för föremål och plats.', 'Vertaa esinettä ja paikkaa tarkoittavia sanoja.'),
      },
      'ex.belongings.model-a-report': {
        instruction: both('Bygg den engelska meningens svenska motsvarighet.', 'Pidät kädessäsi avainta. Muodosta lause.'),
        cue: 'I have a key', cueLanguage: 'en', feedback: both('Har visar vad du har med dig.', 'Har kertoo, mitä sinulla on mukanasi.'),
      },
      'ex.belongings.book-in-your-hands': {
        instruction: both('Skriv den engelska meningens motsvarighet på svenska.', 'Pidät kädessäsi kirjaa. Kirjoita, mitä sinulla on.'),
        cue: 'I have a book', cueLanguage: 'en',
        hint: both('Tänk på vem som har saken.', 'Mieti, kenellä esine on.'),
        feedback: both('Använd har för att tala om vad du har.', 'Kerro omistamisesta har-verbillä.'),
      },
      'ex.belongings.ask-about-the-book': {
        instruction: both('Gör om påståendet till en ja- eller nej-fråga. Behåll personen och föremålet. **Du har en bok.**', 'Muuta väite kyllä–ei-kysymykseksi. Säilytä henkilö ja esine. **Du har en bok.**'),
        feedback: both('I frågan står verbet före personen.', 'Kysymyksessä verbi on ennen henkilöä.'),
      },
      'ex.belongings.label-the-room': {
        instruction: both('Skriv den engelska etikettens motsvarighet. Använd obestämd artikel och substantiv.', 'Kirjoita huoneen nimilappuun epämääräinen artikkeli ja substantiivi.'),
        cue: 'a room', cueLanguage: 'en', feedback: both('Kontrollera vilken artikel som hör till ordet.', 'Tarkista, mikä artikkeli kuuluu sanan yhteyteen.'),
      },
      'ex.belongings.check-the-last-holder': {
        instruction: both('Skriv en hel ja- eller nej-fråga på svenska. Tilltala en person.', 'Kirjoita kokonainen kyllä–ei-kysymys ruotsiksi. Puhuttele yhtä henkilöä.'),
        cue: 'Ask whether they have a payment card.', cueLanguage: 'en',
        feedback: both('Frågan gäller vad den andra personen har.', 'Kysymys koskee sitä, mitä toisella henkilöllä on.'),
      },
    },
  },
};

export function coursePresentation(unit: CourseUnit, locale: AppLocale, counterpart: AppLocale = 'en') {
  const authored = authoredPresentation(unit, locale, counterpart);
  const guide = locale === 'en' ? undefined : courseOverlays[unit.lesson.id];
  const localise = (copy: Localised | undefined) => locale === 'en' ? undefined : copy?.[locale];
  return {
    authored,
    title: authored?.title ?? localise(guide?.title) ?? unit.lesson.title,
    objective: authored?.objective ?? localise(guide?.objective) ?? unit.lesson.objective,
    completion: authored?.completion ?? localise(guide?.completion) ?? unit.lesson.completion.body,
    completionHeading: localise(guide?.completionHeading) ?? unit.lesson.completion.heading,
    blocks(stepId: string) {
      const step = authored && unit.lesson.steps.find((entry) => entry.id === stepId);
      if (step && 'blocks' in step) return authored?.blocks(stepId, step.blocks);
      return guide?.blocks[stepId]?.map((b) => b.kind === 'text'
        ? { id: b.id, kind: b.kind, text: localise(b.prose)!, translation: undefined, context: undefined }
        : { id: b.id, kind: b.kind, text: b.target, translation: localise(b.translation), context: undefined });
    },
    checkpoint(stepId: string) {
      const checkpoint = guide?.checkpoints?.[stepId];
      return checkpoint && { heading: localise(checkpoint.heading), instruction: localise(checkpoint.instruction) };
    },
    exercise(exerciseId: string) {
      const exercise = guide?.exercises[exerciseId];
      return exercise && {
        instruction: localise(exercise.instruction),
        cue: exercise.cue,
        cueLanguage: exercise.cueLanguage,
        hint: localise(exercise.hint),
        feedback: localise(exercise.feedback),
      };
    },
  };
}

type VocabularyOverlay = Readonly<{ meaning: string; example?: string; notes?: string }>;
export const vocabularyOverlays: Readonly<Record<string, Readonly<Partial<Record<'sv' | 'fi', VocabularyOverlay>>>>> = {
  ...authoredVocabulary,
  'vocab.mina': { sv: { meaning: 'jag', example: 'Jag bor i Finland.' } },
  'vocab.sina': { sv: { meaning: 'du (en person)' } },
  'vocab.olla': { sv: { meaning: 'vara' } },
  'sv-bok-9992bfa7': { fi: { meaning: 'kirja', notes: 'Yleissukuinen substantiivi, jonka artikkeli on en.' } },
  'sv-rum-2d8d4976': { fi: { meaning: 'huone' } },
  'sv-kvitto-701ed8f2': { fi: { meaning: 'kuitti' } },
  'sv-mobiltelefon-194fa773': { fi: { meaning: 'matkapuhelin' } },
  'sv-ha-bc2d586d': { fi: { meaning: 'olla (omistaa, olla hallussa)' } },
};

export function vocabularyPresentation(item: VocabularyItem, counterpart: AppLocale, appLocale: AppLocale) {
  const translation = counterpart === 'en' ? undefined : vocabularyOverlays[item.wordId]?.[counterpart];
  const explanation = appLocale === 'en' ? undefined : vocabularyOverlays[item.wordId]?.[appLocale];
  return {
    meaning: translation?.meaning ?? item.english,
    meaningLocale: translation ? counterpart : 'en' as const,
    example: translation?.example ?? item.example?.english,
    exampleLocale: translation?.example ? counterpart : 'en' as const,
    notes: explanation?.notes ?? item.notes,
  };
}

export function stageName(unit: Pick<CourseUnit, 'stageId' | 'stageTitle'>, t: import('./messages').Translator['t']) {
  if (unit.stageId === 'stage.a1-foundations') return t('course.foundationName');
  if (unit.stageId === 'stage.a1-everyday') return t('course.extensionName');
  if (unit.stageId === 'stage.a2-confidence') return t('course.a2Name');
  return unit.stageTitle;
}

import type { confidenceSamples } from '../domain/course/confidence';
import type { CourseStore } from '../learning/course-store';
import type { AppLocale } from './locale';

type Copy = readonly [en: string, sv: string, fi: string];
type SampleId = typeof confidenceSamples[number]['id'];
type Status = ReturnType<CourseStore['confidenceEvidence']>[number]['status'];

const statusCopy: Record<Status, Copy> = {
  'Understood in writing': ['Understood in writing', 'Förstod i skrift', 'Ymmärsi kirjoitettua tekstiä'],
  'Communicated independently in writing': ['Communicated independently in writing', 'Kommunicerade självständigt i skrift', 'Viestitti itsenäisesti kirjallisesti'],
  'With support': ['Practised with support', 'Övade med stöd', 'Harjoitteli tuetusti'],
  'Worth revisiting': ['Worth revisiting', 'Värt att öva igen', 'Kannattaa kerrata'],
  'Not yet verified': ['Not yet verified', 'Ännu inte visat', 'Ei vielä todennettu'],
};

const tasks: Record<SampleId, Copy> = {
  selection: ['Choose a course within your hours and budget.', 'Välj en kurs inom dina tider och din budget.', 'Valitse kurssi, joka sopii aikatauluusi ja budjettiisi.'],
  requirement: ['Identify the experience the listing requires.', 'Hitta vilken erfarenhet som krävs i kursbeskrivningen.', 'Tunnista ilmoituksessa vaadittu kokemus.'],
  optional: ['Distinguish optional grades from a requirement.', 'Skilj mellan frivilliga betyg och ett krav.', 'Erota vapaaehtoiset arvosanat vaatimuksesta.'],
  preference: ['Write which course you prefer.', 'Skriv vilken kurs du föredrar.', 'Kirjoita, minkä kurssin valitset.'],
  reason: ['Explain how the chosen course fits your time or budget.', 'Förklara varför kursen passar din tid eller budget.', 'Perustele, miten valittu kurssi sopii aikatauluusi tai budjettiisi.'],
  intention: ['Say what you intend to do about the application.', 'Berätta vad du tänker göra med ansökan.', 'Kerro, mitä aiot tehdä hakemuksen suhteen.'],
  experience: ['Describe a relevant past work task.', 'Beskriv en relevant uppgift från ett tidigare jobb.', 'Kuvaile olennaista aiempaa työtehtävää.'],
  experiencePlace: ['Say where the work task happened.', 'Berätta var du utförde uppgiften.', 'Kerro, missä teit työtehtävän.'],
  experienceDate: ['Say when the work task happened.', 'Berätta när du utförde uppgiften.', 'Kerro, milloin teit työtehtävän.'],
  askTime: ['Ask for the meeting time in writing.', 'Fråga skriftligt när mötet är.', 'Kysy tapaamisen aikaa kirjallisesti.'],
  askPlace: ['Ask for the meeting place in writing.', 'Fråga skriftligt var mötet är.', 'Kysy tapaamispaikkaa kirjallisesti.'],
  readTime: ['Identify the corrected time in the reply.', 'Hitta den rättade tiden i svaret.', 'Tunnista vastauksesta korjattu ajankohta.'],
  readRoom: ['Identify the correct room in the reply.', 'Hitta rätt rum i svaret.', 'Tunnista vastauksesta oikea huone.'],
  action: ['Tell someone the application still needs to be sent.', 'Berätta att ansökan fortfarande behöver skickas.', 'Kerro, että hakemus on vielä lähetettävä.'],
  confirmTime: ['Relay the revised meeting time.', 'Meddela den nya mötestiden.', 'Välitä tapaamisen uusi ajankohta.'],
  confirmRoom: ['Relay the confirmed room.', 'Meddela vilket rum som gäller.', 'Välitä vahvistettu huone.'],
  grammar: ['Use the word order of an indirect question about time.', 'Använd ordföljden i en indirekt tidsfråga.', 'Käytä aikaa koskevan epäsuoran kysymyksen sanajärjestystä.'],
};

export function confidenceReportCopy(locale: AppLocale, id: SampleId, status: Status) {
  const index = locale === 'sv' ? 1 : locale === 'fi' ? 2 : 0;
  return { task: tasks[id][index], label: statusCopy[status][index],
    revisit: status === 'Worth revisiting' || status === 'With support' || status === 'Not yet verified' };
}

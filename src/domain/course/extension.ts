import finnishReport from '../../i18n/course/finnish/extension/report.json';
import type { LearningLanguage } from '../languages';
import type { WritingSample } from './foundations';

export const extensionExit = {
  lessonId: 'lesson.keeping-in-touch.settle-a-changed-plan',
  opener: 'step.keeping-in-touch.extension-plan-change',
  stations: [
    'step.keeping-in-touch.extension-workable-visit',
    'step.keeping-in-touch.extension-missing-meeting-point',
    'step.keeping-in-touch.extension-two-line-update',
  ],
  units: 7,
  lessons: 34,
};

export const extensionSamples: WritingSample[] = [
  { turn: 'extension-visit-choice', task: 'Choose a visit that fits the budget and schedule' },
  { turn: 'extension-visit-access', task: 'Identify the booking requirement' },
  { turn: 'extension-visit-proposal', task: 'Propose the workable date and time' },
  { turn: 'extension-service', task: 'Choose a service that arrives before the deadline' },
  { turn: 'extension-meeting-question', task: 'Ask for the missing meeting point' },
  { turn: 'extension-meeting-read', task: 'Read where to meet before the visit' },
  { turn: 'extension-booking-update', task: 'Say that booking is complete', dimension: 'Booking' },
  { turn: 'extension-booking-update', task: 'Relay the agreed meeting place', dimension: 'Place' },
  { turn: 'extension-booking-update', task: 'Relay the agreed meeting time', dimension: 'Time' },
  { turn: 'extension-time-first', task: 'Start a sentence with the time and put the verb next', dimension: 'Time first' },
];

export const finnishExtensionExit = {
  lessonId: 'lesson.fi-ext-arrangements.complete-an-everyday-arrangement',
  opener: 'step.fi-ext-arrangements.exit.opener',
  stations: [
    'step.fi-ext-arrangements.exit.choose',
    'step.fi-ext-arrangements.exit.ask',
    'step.fi-ext-arrangements.exit.confirm',
  ],
} as const;

export { finnishReport };

type ExtensionSample = WritingSample & { id?: string };

type ExtensionStage = {
  title: string;
  units: number;
  lessons: number;
  assessment?: {
    exit: { lessonId: string; opener: string; stations: readonly string[] };
    samples: ExtensionSample[];
  };
};

export const extensionStages: Record<LearningLanguage, ExtensionStage> = {
  fi: {
    title: 'A1 Extension — Everyday Finnish',
    units: 8,
    lessons: 40,
    assessment: {
      exit: finnishExtensionExit,
      samples: finnishReport.samples.map(({ id, turn, dimension, task }) => ({ id, turn, dimension, task: task.en })),
    },
  },
  sv: {
    title: 'A1 Extension — Everyday Swedish',
    units: extensionExit.units,
    lessons: extensionExit.lessons,
    assessment: { exit: extensionExit, samples: extensionSamples },
  },
};

import { a2FoundationsPlan } from './index';

export const confidenceExit = {
  ...a2FoundationsPlan,
  lessonId: 'lesson.study-and-work-plans.choose-a-workable-next-step',
  opener: 'step.study-and-work-plans.confidence-unit-opener',
  stations: [
    'step.study-and-work-plans.confidence-compare',
    'step.study-and-work-plans.confidence-inquiry',
    'step.study-and-work-plans.confidence-confirm',
  ],
} as const;

export const confidenceSamples = [
  { id: 'selection', turn: 'confidence-selection', dimension: 'Feasibility' },
  { id: 'requirement', turn: 'confidence-requirement', dimension: 'Requirement' },
  { id: 'optional', turn: 'confidence-requirement', dimension: 'Optional' },
  { id: 'preference', turn: 'confidence-preference', dimension: 'Preference' },
  { id: 'reason', turn: 'confidence-preference', dimension: 'Reason' },
  { id: 'intention', turn: 'confidence-preference', dimension: 'Intention' },
  { id: 'experience', turn: 'confidence-experience', dimension: 'Task' },
  { id: 'experiencePlace', turn: 'confidence-experience', dimension: 'Place' },
  { id: 'experienceDate', turn: 'confidence-experience', dimension: 'Date' },
  { id: 'askTime', turn: 'confidence-inquiry', dimension: 'Time question' },
  { id: 'askPlace', turn: 'confidence-inquiry', dimension: 'Place question' },
  { id: 'readTime', turn: 'confidence-reply', dimension: 'Time' },
  { id: 'readRoom', turn: 'confidence-reply', dimension: 'Place' },
  { id: 'action', turn: 'confidence-confirm', dimension: 'Action' },
  { id: 'confirmTime', turn: 'confidence-confirm', dimension: 'Time' },
  { id: 'confirmRoom', turn: 'confidence-confirm', dimension: 'Place' },
  { id: 'grammar', turn: 'confidence-grammar', dimension: 'Embedded order' },
] as const;

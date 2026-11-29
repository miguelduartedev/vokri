import finnish from '../../content/course/fi-hello.json';
import swedish from '../../content/course/sv-hello.json';
import type { LearningLanguage } from '../languages';
import { unitSchema, type CourseUnit } from './schema';

const manifest = { fi: finnish, sv: swedish } as const;
const parsed = new Map<LearningLanguage, CourseUnit>();

export function openingUnit(language: LearningLanguage): CourseUnit {
  const cached = parsed.get(language);
  if (cached) return cached;
  const unit = unitSchema.parse(manifest[language]);
  parsed.set(language, unit);
  return unit;
}

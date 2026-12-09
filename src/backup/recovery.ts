import { z } from 'zod';
import { currentLearningDatabaseVersion, type LearningDatabaseVersion } from '../learning/database';
import { hash } from './format';

export const journalSchema = z.strictObject({
  version: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]),
  phase: z.enum(['prepared', 'committed', 'rolledBack']),
  previousDigest: hash,
  previousPreferences: z.string().nullable(),
});
type Journal = z.infer<typeof journalSchema>;

export interface RecoveryIO {
  readJournal(): Promise<Journal | null>;
  writeJournal(journal: Journal): Promise<void>;
  cleanup(): Promise<void>;
  preserve(): Promise<string>;
  replacePrevious(digest: string, version: LearningDatabaseVersion): Promise<void>;
  readPreferences(): Promise<string | null>;
  writePreferences(value: string | null): Promise<void>;
  verifyLive(version: LearningDatabaseVersion): Promise<void>;
}
async function preferences(io: RecoveryIO, value: string | null) {
  await io.writePreferences(value);
  if ((await io.readPreferences()) !== value) throw new Error('Preference verification failed.');
}
async function finalize(io: RecoveryIO, version: Journal['version']) {
  // Clear older markers before normal startup can migrate beyond their verifier.
  if (version < 7) return io.cleanup();
  try {
    await io.cleanup();
  } catch {
    /* The finalized journal makes cleanup independently retryable. */
  }
}
// Run before opening either normal provider. A failed rollback leaves the prepared journal intact.
export async function recover(io: RecoveryIO) {
  const journal = await io.readJournal();
  if (!journal) return null;
  const version = ({ 1: 4, 2: 5, 3: 6, 4: 7, 5: 8, 6: 9, 7: 10 } as const)[journal.version];
  if (journal.phase === 'prepared') {
    await io.replacePrevious(journal.previousDigest, version);
    await preferences(io, journal.previousPreferences);
    await io.verifyLive(version);
    await io.writeJournal({ ...journal, phase: 'rolledBack' });
    await finalize(io, journal.version);
    return 'rolledBack' as const;
  }
  await io.verifyLive(version);
  await finalize(io, journal.version);
  return journal.phase;
}
// Call with application writes suspended. Only the durable committed marker permits roll-forward.
export async function replaceInstallation(
  io: RecoveryIO,
  install: () => Promise<void>,
  incoming: string | null,
) {
  const journal: Journal = {
    version: 7,
    phase: 'prepared',
    previousPreferences: await io.readPreferences(),
    previousDigest: await io.preserve(),
  };
  await io.writeJournal(journal);
  await install();
  await preferences(io, incoming);
  await io.verifyLive(currentLearningDatabaseVersion);
  await io.writeJournal({ ...journal, phase: 'committed' });
  await finalize(io, journal.version);
}

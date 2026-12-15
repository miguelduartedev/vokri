import {
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Picker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { packageSnapshot, workDirectory } from '@/backup/files';
import * as migration from '@/learning/database';
import { LearningStore } from '@/learning/store';
import { cardsTables, courseTables, inventory, participate, walkLesson } from './course-fixture';
import { blankDraft } from '@/domain/learning/personal';
import {
  Paths,
  backupDatabaseAsync,
  openDatabaseAsync as platformOpen,
  setDatabaseDirectory,
} from './backup-platform';
import { preferencesKey, PreferenceStore } from '@/preferences/store';
import {
  closeLearningConnection,
  learningConnection,
  learnerDatabaseName,
} from '@/learning/native';
import {
  chooseBackup,
  createBackup,
  discardCandidate,
  recoverStartup,
  restoreBackup,
} from '@/backup/native';
import { maxBackupBytes, signature } from '@/backup/format';
import { decodeVocabulary } from '@/cards/portability-files';
import { courseLessons, foundationsUnits, packageRevision, unitLessons } from '@/domain/course';
import {evaluate, exerciseAt, boardPage} from '@/domain/course/interaction';
import { extensionExit } from '@/domain/course/extension';
import { bilingualInventory } from './backup-inventory';
import { inspectDatabase, schemaObjects } from '@/backup/validation';
import { migrateLearning } from '@/learning/database';
import { currentContextualPrompt } from '@/domain/learning/contextual-review';
import { hour } from '@/domain/learning/review';
import { recordExposure } from '@/learning/review-state';
import { localDay } from '@/learning/time/calendar';
import { testDatabase } from './learning-db';

jest.mock('expo-sqlite', () => require('./backup-platform'));
jest.mock('expo-file-system', () => require('./backup-platform'));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const incoming = JSON.stringify({
  schemaVersion: 1,
  activeLearningLanguage: 'sv',
  appearance: 'dark',
  directions: { fi: 'mixed', sv: 'production' },
});
const storedDefault =
  ' { "appearance":"system", "activeLearningLanguage":null, "schemaVersion":1 } ';
const journal = 'vokri:full-restore:v1';
let dir: string;
const prefs = () => new PreferenceStore(AsyncStorage);
beforeEach(async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  dir = mkdtempSync(join(tmpdir(), 'vokri-restore-'));
  setDatabaseDirectory(dir);
  Paths.document = join(dir, 'documents');
  Paths.cache = join(dir, 'cache');
  Paths.availableDiskSpace = 1e9;
  await AsyncStorage.clear();
});
afterEach(async () => {
  await closeLearningConnection();
  jest.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});
function pick(uri: string, reported?: number) {
  jest.mocked(Picker.getDocumentAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri, name: 'data.vokribackup', size: reported, lastModified: 0 }],
  });
  return chooseBackup();
}
async function saved() {
  const { db, store } = await learningConnection();
  db.execSync('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0');
  bilingualInventory(store);
  await AsyncStorage.setItem(preferencesKey, incoming);
  const output = await createBackup(prefs());
  return { ...output, candidate: (await pick(output.file.uri))! };
}
function rows(path: string) {
  const sql = new DatabaseSync(path, { readOnly: true });
  try {
    return Object.fromEntries(
      [
        'enrolments',
        'ratings',
        'sessions',
        'session_cards',
        'review_state',
        'collections',
        'collection_members',
        'personal_entries',
      ].map((t) => [t, sql.prepare('SELECT rowid,* FROM ' + t + ' ORDER BY rowid').all()]),
    );
  } finally {
    sql.close();
  }
}
async function freshTarget(raw: string | null, seed = true) {
  await closeLearningConnection();
  rmSync(join(dir, learnerDatabaseName));
  if (seed) (await learningConnection()).store.enrol('fi', ['vocab.hei']);
  if (raw === null) await AsyncStorage.removeItem(preferencesKey);
  else await AsyncStorage.setItem(preferencesKey, raw);
}
it('captures committed bilingual WAL state, preserves a revealed checkpoint, undismissed summary, original revisions and due times across two replacements', async () => {
  const output = await saved(),
    path = join(dir, learnerDatabaseName),
    source = rows(path);
  expect(output.summary.languages).toEqual([
    expect.objectContaining({ language: 'fi', archived: 1, collections: 2, open: 1 }),
    expect.objectContaining({ language: 'sv', archived: 1, open: 1 }),
  ]);
  expect(rows(fileURLToPath(output.candidate.db.uri))).toEqual(source);
  expect(source.session_cards.some((c) => c.revealedAt && c.targetSnapshot)).toBe(true);
  expect(source.personal_entries.some((p) => p.revision === 2)).toBe(true);
  expect(source.review_state.some((s) => s.lastRating === null)).toBe(true);
  expect(() => decodeVocabulary(readFileSync(fileURLToPath(output.file.uri)))).toThrow();
  await freshTarget(null, false);
  for (let i = 0; i < 2; i++) {
    const stale = (await learningConnection()).store;
    await restoreBackup(i === 0 ? output.candidate : (await pick(output.file.uri))!, prefs());
    expect(() => stale.enrol('fi', ['vocab.hei'])).toThrow();
    expect(rows(path)).toEqual(source);
    expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!)).toEqual(JSON.parse(incoming));
    const { store } = await learningConnection();
    expect(store.current('fi')?.cursor).toBe(1);
    expect(store.current('sv')?.phase).toBe('completed');
    expect(
      store.cards(store.current('fi')!.id).find((c) => c.position === 1)?.revealedAt,
    ).toBeTruthy();
  }
});
it.each([null, storedDefault])(
  'rolls back a late preference failure and restores the exact original record (%p)',
  async (raw) => {
    const { candidate } = await saved();
    await freshTarget(raw);
    const before = rows(join(dir, learnerDatabaseName)),
      write = jest.mocked(AsyncStorage.setItem).getMockImplementation()!;
    let once = true;
    jest.spyOn(AsyncStorage, 'setItem').mockImplementation(async (k, v) => {
      if (k === preferencesKey && once) {
        once = false;
        throw Error('storage full');
      }
      return write(k, v);
    });
    await expect(restoreBackup(candidate, prefs())).rejects.toThrow();
    expect(rows(join(dir, learnerDatabaseName))).toEqual(before);
    expect(await AsyncStorage.getItem(preferencesKey)).toBe(raw);
    expect(await recoverStartup()).toBeNull();
    jest.mocked(AsyncStorage.setItem).mockImplementation(write);
  },
);
it('fails safely on space preflight and ENOSPC in a destination transaction', async () => {
  const { candidate, file } = await saved();
  await freshTarget(storedDefault);
  const path = join(dir, learnerDatabaseName),
    before = rows(path);
  Paths.availableDiskSpace = 512;
  await expect(restoreBackup(candidate, prefs())).rejects.toThrow(/storage/);
  expect(rows(path)).toEqual(before);
  expect(await AsyncStorage.getItem(journal)).toBeNull();
  Paths.availableDiskSpace = 1e9;
  const retry = (await pick(file.uri))!;
  const real = backupDatabaseAsync.getMockImplementation()!;
  let fail = true;
  backupDatabaseAsync.mockImplementation(async (args) => {
    if (args.destDatabase.path === path && fail) {
      fail = false;
      throw Error('SQLITE_FULL');
    }
    await real(args);
  });
  try {
    await expect(restoreBackup(retry, prefs())).rejects.toThrow('SQLITE_FULL');
  } finally {
    backupDatabaseAsync.mockImplementation(real);
  }
  expect(rows(path)).toEqual(before);
  expect(await AsyncStorage.getItem(preferencesKey)).toBe(storedDefault);
});
it('refuses a changed staged file and a corrupt recovery snapshot; startup never initializes an empty replacement', async () => {
  const { candidate } = await saved();
  await freshTarget(null);
  const path = join(dir, learnerDatabaseName),
    before = rows(path);
  writeFileSync(fileURLToPath(candidate.db.uri), 'truncated');
  await expect(restoreBackup(candidate, prefs())).rejects.toThrow(/checksum/);
  expect(rows(path)).toEqual(before);
  await closeLearningConnection();
  rmSync(path);
  await AsyncStorage.setItem(
    journal,
    JSON.stringify({
      version: 1,
      phase: 'prepared',
      previousDigest: '0'.repeat(64),
      previousPreferences: null,
    }),
  );
  await expect(recoverStartup()).rejects.toThrow();
  expect(existsSync(path)).toBe(false);
  expect(await AsyncStorage.getItem(journal)).toBeTruthy();
});
it.each(['committed', 'rolledBack'])(
  'blocks startup and retry with a missing live database and a %s journal',
  async (phase) => {
    const live = join(dir, learnerDatabaseName);
    const recovery = join(Paths.document, 'vokri-restore-recovery');
    const previous = join(recovery, 'previous.db');
    (await learningConnection()).store.enrol('fi', ['vocab.hei']);
    await closeLearningConnection();
    mkdirSync(recovery, { recursive: true });
    renameSync(live, previous);
    const bytes = readFileSync(previous);
    // A same-named file in Documents is not the installation's live SQLite database.
    writeFileSync(join(Paths.document, learnerDatabaseName), bytes);
    const marker = JSON.stringify({
      version: 1,
      phase,
      previousDigest: createHash('sha256').update(bytes).digest('hex'),
      previousPreferences: storedDefault,
    });
    await AsyncStorage.setItem(journal, marker);
    platformOpen.mockClear();
    for (const retry of [false, true]) {
      await expect(recoverStartup(retry)).rejects.toThrow();
      expect(existsSync(live)).toBe(false);
      expect(platformOpen).not.toHaveBeenCalled();
      expect(await AsyncStorage.getItem(journal)).toBe(marker);
      expect(readFileSync(previous).equals(bytes)).toBe(true);
    }
  },
);
it('rejects interchange, oversize, tampering, truncation, trailing data and incompatible metadata before preview', async () => {
  const { file, candidate } = await saved();
  discardCandidate(candidate);
  const bytes = readFileSync(fileURLToPath(file.uri)),
    fixture = join(dir, 'bad.vokribackup');
  await expect(pick(file.uri, maxBackupBytes + 1)).rejects.toThrow(/128 MiB/);
  const offset = signature.length + 72,
    len = Number(bytes.subarray(signature.length, signature.length + 8).toString()),
    header = JSON.parse(bytes.subarray(offset, offset + len).toString());
  function reframe(data: unknown) {
    const json = Buffer.from(JSON.stringify(data));
    return Buffer.concat([
      Buffer.from(
        signature +
          String(json.length).padStart(8, '0') +
          createHash('sha256').update(json).digest('hex'),
      ),
      json,
      bytes.subarray(offset + len),
    ]);
  }
  const altered = Buffer.from(bytes);
  altered[altered.length - 1] ^= 1;
  for (const bad of [
    Buffer.from('{"format":"vokri-cards-my-words"}'),
    bytes.subarray(0, -5),
    altered,
    Buffer.concat([bytes, Buffer.from('extra')]),
    reframe({ ...header, version: 6 }),
    reframe({ ...header, version: 2 }),
    reframe({ ...header, databaseVersion: 5 }),
    reframe({ ...header, databaseVersion: 4 }),
    reframe({ ...header, preferences: { ...header.preferences, appearance: 'invalid' } }),
  ]) {
    writeFileSync(fixture, bad);
    await expect(pick(fixture)).rejects.toThrow();
  }
  expect(await AsyncStorage.getItem(journal)).toBeNull();
});
it('validates the complete known schema before views, referential integrity and study checkpoint invariants', () => {
  const trusted = testDatabase();
  migrateLearning(trusted);
  const schema = schemaObjects(trusted);
  trusted.closeSync();
  for (const sql of [
    'DROP VIEW current_learning_evidence',
    'CREATE TRIGGER extra AFTER INSERT ON ratings BEGIN SELECT 1; END',
    "PRAGMA foreign_keys=OFF; INSERT INTO collection_members VALUES('sv','absent','vocab.hei')",
    "INSERT INTO enrolments VALUES('fi','personal:missing','2026-11-26')",
    "INSERT INTO sessions(id,languageId,originKind,choice,phase,createdAt) VALUES('s','fi','today','mixed','first','2026-11-26')",
  ]) {
    const db = testDatabase();
    try {
      migrateLearning(db);
      db.execSync(sql);
      expect(() => inspectDatabase(db, schema)).toThrow();
    } finally {
      db.closeSync();
    }
  }
});

it('retries interrupted rollback from the durable prepared marker before permitting learning', async () => {
  const { candidate } = await saved();
  await freshTarget(storedDefault);
  const path = join(dir, learnerDatabaseName),
    before = rows(path);
  const real = backupDatabaseAsync.getMockImplementation()!;
  let installed = false;
  backupDatabaseAsync.mockImplementation(async (args) => {
    if (args.destDatabase.path !== path) return real(args);
    if (!installed) {
      await real(args);
      installed = true;
    }
    throw Error('Device storage unavailable');
  });
  try {
    await expect(restoreBackup(candidate, prefs())).rejects.toThrow(/Recovery could not finish/);
    expect(JSON.parse((await AsyncStorage.getItem(journal))!).phase).toBe('prepared');
    expect(rows(path)).not.toEqual(before);
    await expect(recoverStartup()).rejects.toThrow();
    expect(existsSync(join(Paths.document, 'vokri-restore-recovery', 'previous.db'))).toBe(true);
  } finally {
    backupDatabaseAsync.mockImplementation(real);
  }
  expect(await recoverStartup()).toBe('rolledBack');
  expect(await recoverStartup()).toBeNull();
  expect(rows(path)).toEqual(before);
  expect(await AsyncStorage.getItem(preferencesKey)).toBe(storedDefault);
});
it('keeps the restored installation and later writes when committed cleanup fails repeatedly', async () => {
  const { candidate } = await saved(),
    expected = rows(join(dir, learnerDatabaseName));
  await freshTarget(null);
  const remove = jest.mocked(AsyncStorage.removeItem),
    real = remove.getMockImplementation()!;
  remove.mockImplementation(async (key) => {
    if (key === journal) throw Error('cleanup failed');
    return real(key);
  });
  try {
    await restoreBackup(candidate, prefs());
    expect(JSON.parse((await AsyncStorage.getItem(journal))!).phase).toBe('committed');
    expect(rows(join(dir, learnerDatabaseName))).toEqual(expected);
    expect(await recoverStartup()).toBe('committed');
    (await learningConnection()).store.saveCollection('sv', 'After restore', '');
    await closeLearningConnection();
  } finally {
    remove.mockImplementation(real);
  }
  expect(await recoverStartup()).toBe('committed');
  expect(await recoverStartup()).toBeNull();
  expect(rows(join(dir, learnerDatabaseName)).collections).toHaveLength(
    expected.collections.length + 1,
  );
  expect(await AsyncStorage.getItem(preferencesKey)).toBe(incoming);
});
it('rolls back the database and preferences if reopening the installed snapshot fails', async () => {
  const { candidate } = await saved();
  await freshTarget(storedDefault);
  const path = join(dir, learnerDatabaseName),
    before = rows(path);
  const open = platformOpen.getMockImplementation()!;
  let armed = false;
  const write = jest.mocked(AsyncStorage.setItem),
    original = write.getMockImplementation()!;
  write.mockImplementation(async (key, value) => {
    await original(key, value);
    if (key === preferencesKey && value === incoming) armed = true;
  });
  platformOpen.mockImplementation(async (...args) => {
    if (armed && args[0] === learnerDatabaseName) {
      armed = false;
      throw Error('Reopen unavailable');
    }
    return open(...args);
  });
  try {
    await expect(restoreBackup(candidate, prefs())).rejects.toThrow('Reopen unavailable');
  } finally {
    platformOpen.mockImplementation(open);
    write.mockImplementation(original);
  }
  expect(rows(path)).toEqual(before);
  expect(await AsyncStorage.getItem(preferencesKey)).toBe(storedDefault);
});
it('waits for queued preferences and streams a multi-chunk snapshot without mutating its source', async () => {
  const { store } = await learningConnection();
  const id = store.newPersonalId();
  store.saveEntry('fi', id, {
    ...blankDraft,
    displayForm: 'muistikirja',
    english: 'notebook',
    note: 'ä'.repeat(400000),
  });
  const settings = prefs();
  await settings.hydrate();
  const pending = settings.setAppearance('dark');
  const before = rows(join(dir, learnerDatabaseName));
  const output = await createBackup(settings);
  await pending;
  expect(output.header.preferences?.appearance).toBe('dark');
  expect(output.file.size).toBeGreaterThan(3 * 256 * 1024);
  const candidate = (await pick(output.file.uri))!;
  expect(rows(fileURLToPath(candidate.db.uri))).toEqual(before);
  expect(rows(join(dir, learnerDatabaseName))).toEqual(before);
  discardCandidate(candidate);
});

it('honours a durable commit even when its acknowledgement is lost', async () => {
  const { candidate } = await saved();
  const expected = rows(join(dir, learnerDatabaseName));
  await freshTarget(storedDefault);
  const write = jest.mocked(AsyncStorage.setItem);
  const original = write.getMockImplementation()!;
  write.mockImplementation(async (key, value) => {
    await original(key, value);
    if (key === journal && JSON.parse(value).phase === 'committed')
      throw Error('Lost acknowledgement');
  });
  try {
    await restoreBackup(candidate, prefs());
  } finally {
    write.mockImplementation(original);
  }
  expect(rows(join(dir, learnerDatabaseName))).toEqual(expected);
  expect(await AsyncStorage.getItem(preferencesKey)).toBe(incoming);
  expect(await recoverStartup()).toBeNull();
});

it('detects a valid but incomplete copy before committing a replacement', async () => {
  const { candidate } = await saved();
  await freshTarget(storedDefault);
  const before = rows(join(dir, learnerDatabaseName));
  const real = backupDatabaseAsync.getMockImplementation()!;
  let change = true;
  backupDatabaseAsync.mockImplementation(async (args) => {
    await real(args);
    if (change && args.destDatabase.path === join(dir, learnerDatabaseName)) {
      change = false;
      args.destDatabase.raw.exec("UPDATE personal_entries SET note='changed after copying'");
    }
  });
  try {
    await expect(restoreBackup(candidate, prefs())).rejects.toThrow(/did not match/);
  } finally {
    backupDatabaseAsync.mockImplementation(real);
  }
  expect(rows(join(dir, learnerDatabaseName))).toEqual(before);
  expect(await AsyncStorage.getItem(preferencesKey)).toBe(storedDefault);
});

it('leaves the live installation untouched when its recovery snapshot cannot be written', async () => {
  const { candidate } = await saved();
  await freshTarget(storedDefault);
  const path = join(dir, learnerDatabaseName),
    before = rows(path);
  backupDatabaseAsync.mockRejectedValueOnce(Error('SQLITE_FULL creating recovery snapshot'));
  await expect(restoreBackup(candidate, prefs())).rejects.toThrow(/SQLITE_FULL/);
  expect(rows(path)).toEqual(before);
  expect(await AsyncStorage.getItem(preferencesKey)).toBe(storedDefault);
  expect(await AsyncStorage.getItem(journal)).toBeNull();
  expect(existsSync(join(Paths.document, 'vokri-restore-recovery'))).toBe(false);
});

it('round-trips both study switches and rejects malformed values before creating a backup', async () => {
  await learningConnection();
  const raw = JSON.stringify({ ...JSON.parse(incoming), soundEffects: false, hapticFeedback: true });
  await AsyncStorage.setItem(preferencesKey, raw);
  const { file } = await createBackup(prefs());
  const candidate = (await pick(file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!)).toEqual(JSON.parse(raw));
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({ ...JSON.parse(raw), soundEffects: 'yes' }));
  await expect(createBackup(prefs())).rejects.toThrow();
});

function legacyDatabase(path: string) {
  const db = testDatabase(path);
  try {
    migrateLearning(db, 4);
    bilingualInventory(new LearningStore(db, () => true));
    return inventory(db, cardsTables);
  } finally {
    db.closeSync();
  }
}
async function legacyPackage(reminder: boolean) {
  const file = new File(workDirectory(), 'legacy.db');
  const expected = legacyDatabase(fileURLToPath(file.uri));
  const metadata = {
    format: 'vokri-cards-backup' as const,
    version: 1 as const,
    databaseVersion: 4 as const,
    preferenceVersion: 1 as const,
    createdAt: new Date().toISOString(),
    catalogue: { fi: 'a'.repeat(64), sv: 'b'.repeat(64) },
    preferences: {
      ...JSON.parse(incoming),
      ...(reminder ? { dailyReminder: { enabled: true, hour: 17, minute: 35 } } : {}),
    },
  };
  return { ...(await packageSnapshot(file, metadata)), expected };
}
it.each([false, true])(
  'validates v1, migrates only its staged copy and restores all values (reminder %s)',
  async (reminder) => {
    const original = await legacyPackage(reminder);
    const immutable = readFileSync(fileURLToPath(original.file.uri));
    const { db, store } = await learningConnection();
    store.course.start('sv');
    const live = inventory(db, [...cardsTables, ...courseTables]);
    const first = (await pick(original.file.uri))!;
    expect(first.header).toMatchObject({ version: 1, databaseVersion: 4 });
    expect(first.stagedDigest).not.toBe(first.header.databaseSha256);
    expect(inventory(db, [...cardsTables, ...courseTables])).toEqual(live);
    discardCandidate(first);
    expect(inventory(db, [...cardsTables, ...courseTables])).toEqual(live);
    const next = (await pick(original.file.uri))!;
    const staged = testDatabase(fileURLToPath(next.db.uri));
    expect(staged.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 10 }]);
    expect(inventory(staged, cardsTables)).toEqual(original.expected);
    expect(Object.values(inventory(staged, courseTables)).every((r) => !r.length)).toBe(true);
    staged.closeSync();
    await restoreBackup(next, prefs());
    const restored = await learningConnection();
    expect(inventory(restored.db, cardsTables)).toEqual(original.expected);
    expect(restored.store.course.current('sv')).toBeUndefined();
    expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!)).toEqual(
      original.header.preferences,
    );
    expect(readFileSync(fileURLToPath(original.file.uri))).toEqual(immutable);
  },
);
it('keeps the live installation unchanged when private v4-to-current migration fails', async () => {
  const old = await legacyPackage(false);
  const live = await learningConnection();
  live.store.course.start('sv');
  const before = inventory(live.db, [...cardsTables, ...courseTables]);
  const real = migration.migrateLearning;
  const failing = jest.spyOn(migration, 'migrateLearning').mockImplementation((db, target) => {
    if (
      !target &&
      db.getAllSync<{ user_version: number }>('PRAGMA user_version')[0].user_version === 4
    )
      throw Error('staged migration failed');
    return real(db, target);
  });
  try {
    await expect(pick(old.file.uri)).rejects.toThrow('staged migration failed');
  } finally {
    failing.mockRestore();
  }
  expect(inventory(live.db, [...cardsTables, ...courseTables])).toEqual(before);
  expect(await AsyncStorage.getItem(journal)).toBeNull();
});
it.each(['prepared', 'committed', 'rolledBack'])(
  'resolves a previous-generation %s journal under v4 before ordinary migration',
  async (phase) => {
    const live = join(dir, learnerDatabaseName),
      recovery = join(Paths.document, 'vokri-restore-recovery');
    mkdirSync(recovery, { recursive: true });
    const previous = join(recovery, 'previous.db');
    const original = legacyDatabase(previous);
    const installed = legacyDatabase(live);
    const raw = phase === 'prepared' ? incoming : storedDefault;
    await AsyncStorage.setItem(preferencesKey, raw);
    await AsyncStorage.setItem(
      journal,
      JSON.stringify({
        version: 1,
        phase,
        previousDigest: createHash('sha256').update(readFileSync(previous)).digest('hex'),
        previousPreferences: storedDefault,
      }),
    );
    expect(await recoverStartup()).toBe(phase === 'prepared' ? 'rolledBack' : phase);
    const before = testDatabase(live);
    expect(before.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 4 }]);
    const expected = phase === 'prepared' ? original : installed;
    expect(inventory(before, cardsTables)).toEqual(expected);
    before.closeSync();
    expect(await AsyncStorage.getItem(preferencesKey)).toBe(storedDefault);
    const normal = await learningConnection();
    expect(inventory(normal.db, cardsTables)).toEqual(expected);
    expect(normal.db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 10 }]);
    expect(await AsyncStorage.getItem(journal)).toBeNull();
  },
);
it.each([false, true])(
  'round-trips all thirteen tables, pending results, encounters and Cards preferences (completion %s)',
  async (done) => {
    const { db, store } = await learningConnection();
    bilingualInventory(store);
    const fi = participate(
      store.course,
      'fi',
      (a) => a.checkpoint.stepId.endsWith('courtesy-check') && a.checkpoint.child === 1,
    );
    store.course.draft(fi, 'antee');
    participate(store.course, 'sv', (a) => !done && a.checkpoint.pending);
    const settings = {
      ...JSON.parse(incoming),
      cardsDestinations: { fi: 'my-words', sv: 'discover' },
      dailyReminder: { enabled: true, hour: 9, minute: 15 },
    };
    await AsyncStorage.setItem(preferencesKey, JSON.stringify(settings));
    const expected = inventory(db, [...cardsTables, ...courseTables]);
    const output = await createBackup(prefs());
    expect(output.header).toMatchObject({
      version: 5,
      databaseVersion: 10,
      courseRevisions: { fi: packageRevision('fi'), sv: packageRevision('sv') },
    });
    const current = (await pick(output.file.uri))!;
    // Opening-only V03 snapshots carry a revision-2 envelope and original v1 cursors.
    if (output.header.version !== 5) throw Error('Expected current snapshot');
    const legacy = testDatabase(fileURLToPath(current.db.uri));
    legacy.execSync(
      'DROP TABLE grammar_sessions; DROP TABLE flashcard_snapshots; DROP TABLE word_match; DROP TABLE contextual_review; DROP TABLE study_time; DROP TABLE study_goal_history; DROP TABLE study_clock; PRAGMA user_version=5',
    );
    legacy.closeSync();
    const revision = done ? 3 : 2;
    const legacyBackup = await packageSnapshot(current.db, {
      ...output.header,
      version: 2,
      databaseVersion: 5,
      courseRevisions: { fi: revision, sv: revision },
    });
    const candidate = (await pick(legacyBackup.file.uri))!;
    expect(candidate.summary.languages.find((l) => l.language === 'sv')).toBeDefined();
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    const restored = await learningConnection();
    expect(inventory(restored.db, [...cardsTables, ...courseTables])).toEqual(expected);
    expect(restored.store.course.current('fi')?.checkpoint).toMatchObject({
      draft: 'antee',
      child: 1,
    });
    expect(restored.store.course.current('sv')?.status).toBe(done ? 'completed' : 'active');
    expect(JSON.parse((await AsyncStorage.getItem(preferencesKey))!)).toEqual(settings);
  },
);
it.each([
  "UPDATE lesson_attempts SET sequence=sequence+1",
  "UPDATE lesson_attempts SET checkpoint=json_set(checkpoint,'$.child',5)",
  "UPDATE course_submissions SET outcome=json_set(outcome,'$.assisted',json('false'))",
  "UPDATE course_submissions SET raw='a'",
  "UPDATE lesson_attempts SET checkpoint=json_set(checkpoint,'$.responses',0)",
  "UPDATE course_encounters SET sense='foreign sense'",
  "UPDATE lesson_attempts SET status='completed'",
  "UPDATE course_encounters SET languageId='fi'",
  'CREATE INDEX unexpected_course_index ON lesson_attempts(revision)',
])('rejects damaged v5 course state before touching live data: %s', async (corrupt) => {
  const { db, store } = await learningConnection();
  participate(store.course, 'sv', (a) => a.checkpoint.pending);
  const before = inventory(db, [...courseTables, ...cardsTables]);
  const output = await createBackup(prefs()),
    clean = (await pick(output.file.uri))!;
  const staged = testDatabase(fileURLToPath(clean.db.uri));
  staged.execSync('PRAGMA foreign_keys=OFF');
  staged.execSync(corrupt);
  staged.closeSync();
  const repacked = await packageSnapshot(clean.db, output.header);
  await expect(pick(repacked.file.uri)).rejects.toThrow();
  expect(inventory(db, [...courseTables, ...cardsTables])).toEqual(before);
  expect(await AsyncStorage.getItem(journal)).toBeNull();
});

it('keeps normal startup gated until a finalized v4 journal can be cleared', async () => {
  const file = join(dir, learnerDatabaseName);
  legacyDatabase(file);
  await AsyncStorage.setItem(
    journal,
    JSON.stringify({
      version: 1,
      phase: 'committed',
      previousDigest: '1'.repeat(64),
      previousPreferences: null,
    }),
  );
  jest
    .spyOn(AsyncStorage, 'removeItem')
    .mockRejectedValueOnce(Error('cleanup temporarily unavailable'));
  await expect(recoverStartup()).rejects.toThrow(/cleanup/);
  const db = testDatabase(file);
  expect(db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 4 }]);
  db.closeSync();
  expect(await recoverStartup(true)).toBe('committed');
  expect((await learningConnection()).db.getAllSync('PRAGMA user_version')).toEqual([
    { user_version: 10 },
  ]);
});

it.each([
  'tokens',
  'transform',
  'matching',
  'mismatch',
  'revealed pair',
  'Workshop',
  'Library',
  'complete',
] as const)(
  'restores a current %s snapshot with all Cards and course rows intact',
  async (scenario) => {
    const { db, store } = await learningConnection(),
      course = store.course;
    bilingualInventory(store);
    const allTables = [...cardsTables, ...courseTables];
    const language = ['Workshop', 'Library'].includes(scenario) ? 'sv' : 'fi';
    const units = unitLessons(language);
    const target = ['tokens', 'matching', 'mismatch', 'revealed pair'].includes(scenario) ? 1 : 4;
    const other = language === 'sv' ? 'fi' : 'sv';
    for (const u of unitLessons(other)) walkLesson(course, course.begin(other, u.lesson.id));
    for (const u of units.slice(0, target)) walkLesson(course, course.begin(language, u.lesson.id));
    const u = units[target],
      { lesson } = u;
    let a = course.begin(language, lesson.id);
    const wantKind =
      scenario === 'tokens' ? 'token_build' : scenario === 'transform' ? 'transform' : 'matching';
    if (scenario === 'Library') {
      walkLesson(course, a);
      a = course.begin(language, lesson.id, { practice: true });
    }
    a = walkLesson(course, a, (a) => {
      if (scenario === 'complete') return false;
      const cp = a.checkpoint;
      if (scenario === 'Workshop' || scenario === 'Library')
        return cp.variant !== undefined && cp.child === 3 && cp.pending;
      return exerciseAt(lesson, cp.stepId, cp.child)?.kind === wantKind;
    });
    const cp = a.checkpoint,
      ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant)!;
    if (scenario === 'tokens' && ex.kind === 'token_build') {
      const partial = { type: 'tokens' as const, tokens: [ex.tokens[0].id] };
      course.act(a, partial);
      course.act(a, partial);
    } else if (scenario === 'transform') course.draft(a, 'Sinä ol');
    else if (
      ['matching', 'mismatch', 'revealed pair'].includes(scenario) &&
      ex.kind === 'matching'
    ) {
      const first = ex.pairs[0];
      course.act(a, { type: 'endpoint', endpoint: { side: 'right', id: first.right } });
      a = course.current(language)!;
      if (scenario === 'revealed pair') course.act(a, { type: 'submit', raw: null });
      else {
        const action = {
          type: 'endpoint' as const,
          endpoint: {
            side: 'left' as const,
            id: scenario === 'mismatch' ? ex.pairs[1].left : first.left,
          },
        };
        course.act(a, action);
        course.act(a, action);
        if (scenario === 'matching') {
          course.act(course.current(language)!, { type: 'continue' });
          a = course.current(language)!;
          course.act(a, {
            type: 'endpoint',
            endpoint: {
              side: 'left',
              id: boardPage(ex, a.checkpoint).left.find((id) => id !== first.left)!,
            },
          });
        }
      }
    }
    const expected = inventory(db, allTables),
      output = await createBackup(prefs()),
      clean = (await pick(output.file.uri))!;
    // Checksum-valid altered snapshots must fail staging, before replacement of the live database.
    const damage =
      scenario === 'tokens'
        ? "json_set(checkpoint,'$.tokens',json('[\"unknown\"]'))"
        : scenario === 'mismatch'
          ? "json_set(checkpoint,'$.board.resolved',json('[\"invalid\"]'))"
          : scenario === 'Library'
            ? "json_set(checkpoint,'$.variant','foreign')"
            : scenario === 'Workshop'
              ? "json_set(checkpoint,'$.disclosed',json('[]'))"
              : null;
    if (damage) {
      const staged = testDatabase(fileURLToPath(clean.db.uri));
      staged.runSync('UPDATE lesson_attempts SET checkpoint=' + damage + ' WHERE id=?', a.id);
      staged.closeSync();
      const repacked = await packageSnapshot(clean.db, output.header);
      await expect(pick(repacked.file.uri)).rejects.toThrow();
      expect(inventory(db, allTables)).toEqual(expected);
    }
    const original = (await pick(output.file.uri))!;
    await freshTarget(null);
    await restoreBackup(original, prefs());
    const restored = await learningConnection();
    expect(inventory(restored.db, allTables)).toEqual(expected);
    expect(restored.store.course.recommended(language).lesson.id).toBe(
      language === 'fi' && scenario === 'complete' ? unitLessons('fi', 'unit.people-and-things')[0].lesson.id : lesson.id,
    );
  },
);
it('restores all sixteen tables and the open day target, with no write from a retired study owner', async () => {
  const { store, db } = await learningConnection();
  bilingualInventory(store);
  participate(store.course, 'fi');
  const day = store.time.state().openDay;
  const prev = new Date(day + 'T12:00:00Z');
  prev.setUTCDate(prev.getUTCDate() - 1);
  const earlier = prev.toISOString().slice(0, 10);
  store.time.setGoal(earlier, 15);
  store.time.credit(1, [{ day: earlier, language: 'fi', activity: 'course', ms: 905123 }], earlier);
  store.time.setGoal(day, null);
  const owner = Symbol('old session');
  store.tracker.setForeground(true);
  store.tracker.enter({ owner, language: 'sv', activity: 'review' });
  const output = await createBackup(prefs());
  expect(output.header).toMatchObject({ version: 5, databaseVersion: 10, preferenceVersion: 1 });
  const tables = [
    ...cardsTables,
    ...courseTables,
    'study_clock',
    'study_goal_history',
    'study_time',
  ];
  const before = inventory(db, tables);
  store.tracker.interact(owner);
  store.tracker.heartbeat();
  expect(inventory(db, tables)).toEqual(before);
  store.time.setGoal(day, 60);
  const first = (await pick(output.file.uri))!;
  discardCandidate(first);
  expect(store.time.state().target).toBe(60);
  await restoreBackup((await pick(output.file.uri))!, prefs());
  store.tracker.enter({ owner, language: 'fi', activity: 'cards' });
  store.tracker.heartbeat();
  const restored = await learningConnection();
  expect(inventory(restored.db, tables)).toEqual(before);
  expect(restored.store.time.history('day', earlier, day).days[0]).toMatchObject({
    target: 15,
    ms: { fi: 905123 },
  });
  expect(restored.store.time.state().target).toBeNull();
});
it.each(['prepared', 'committed', 'rolledBack'])(
  'recovers a v2 %s journal against v5 before current initialization',
  async (phase) => {
    const folder = join(Paths.document, 'vokri-restore-recovery');
    mkdirSync(folder, { recursive: true });
    const previous = join(folder, 'previous.db'),
      live = join(dir, learnerDatabaseName);
    for (const path of [previous, live]) {
      const fixture = testDatabase(path);
      migrateLearning(fixture, 5);
      const store = new LearningStore(fixture, () => true);
      bilingualInventory(store);
      participate(store.course, path === live ? 'sv' : 'fi');
      fixture.closeSync();
    }
    await AsyncStorage.setItem(
      journal,
      JSON.stringify({
        version: 2,
        phase,
        previousDigest: createHash('sha256').update(readFileSync(previous)).digest('hex'),
        previousPreferences: storedDefault,
      }),
    );
    expect(await recoverStartup()).toBe(phase === 'prepared' ? 'rolledBack' : phase);
    const raw = testDatabase(live);
    expect(raw.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 5 }]);
    const tables = inventory(raw, [...cardsTables, ...courseTables]);
    raw.closeSync();
    const hydrated = await learningConnection();
    expect(inventory(hydrated.db, [...cardsTables, ...courseTables])).toEqual(tables);
    expect(hydrated.store.time.state()).toMatchObject({ target: null, receipt: 0 });
    expect(hydrated.db.getAllSync('SELECT * FROM study_time')).toEqual([]);
  },
);
it.each([
  "UPDATE study_clock SET coverageStart='2026-02-30'",
  'DELETE FROM study_clock',
  'UPDATE study_clock SET receipt=0',
  "UPDATE study_time SET day='2000-01-01'",
  "INSERT INTO study_goal_history VALUES('2000-04-01','9999-01-01',15)",
  "UPDATE study_clock SET coverageStart='2000-01-01'",
  'UPDATE study_time SET ms=1.5',
  'PRAGMA ignore_check_constraints=ON; UPDATE study_clock SET target=181',
])('rejects a malformed v6 time record during private staging: %s', async (corrupt) => {
  const { db, store } = await learningConnection(),
    day = store.time.state().openDay;
  store.time.credit(1, [{ day, language: 'fi', activity: 'course', ms: 1234 }], day);
  const output = await createBackup(prefs()),
    stage = (await pick(output.file.uri))!;
  const fixture = testDatabase(fileURLToPath(stage.db.uri));
  fixture.execSync(corrupt);
  fixture.closeSync();
  const broken = await packageSnapshot(stage.db, output.header);
  await expect(pick(broken.file.uri)).rejects.toThrow();
  expect(db.getAllSync('SELECT ms FROM study_time')).toEqual([{ ms: 1234 }]);
  expect(await AsyncStorage.getItem(journal)).toBeNull();
});
it.each([
  'V05 complete Hello',
  'draft',
  'tokens',
  'matching',
  'transform feedback',
  'final checkpoint',
])(
  'restores %s under the original lesson revision and preserves every learner table',
  async (scenario) => {
    const { store, db } = await learningConnection();
    const { course } = store;
    bilingualInventory(store);
    const day = store.time.state().openDay;
    store.time.setGoal('2020-01-10', 25);
    store.time.credit(
      1,
      [{ day: '2020-01-10', language: 'sv', activity: 'review', ms: 9000 }],
      '2020-01-10',
    );
    store.time.setGoal(day, 15);
    for (const u of unitLessons('fi')) walkLesson(course, course.begin('fi', u.lesson.id));
    participate(course, 'sv', (a) => a.checkpoint.pending);
    const next = unitLessons('fi', 'unit.people-and-things');
    const last = ['transform feedback', 'final checkpoint'].includes(scenario) ? 4 : 0;
    if (scenario !== 'V05 complete Hello') {
      for (const u of next.slice(0, last)) walkLesson(course, course.begin('fi', u.lesson.id));
      const lesson = next[last].lesson;
      const a = walkLesson(course, course.begin('fi', lesson.id), (a) => {
        const cp = a.checkpoint,
          ex = exerciseAt(lesson, cp.stepId, cp.child);
        switch (scenario) {
          case 'draft':
            return ex?.kind === 'text_input' && !cp.pending;
          case 'tokens':
            return ex?.kind === 'token_build' && !cp.pending;
          case 'matching':
            return !!cp.board?.resolved.length && !cp.pending;
          case 'transform feedback':
            return ex?.kind === 'transform' && cp.pending;
          default:
            return cp.stepId.endsWith('.checkpoint') && cp.child === 3 && cp.pending;
        }
      });
      const ex = exerciseAt(lesson, a.checkpoint.stepId, a.checkpoint.child)!;
      if (scenario === 'draft') course.draft(a, 'täm');
      if (scenario === 'tokens' && ex.kind === 'token_build')
        course.act(a, { type: 'tokens', tokens: [ex.sequences[0][0]] });
    }
    const tables = [
      ...cardsTables,
      ...courseTables,
      'study_clock',
      'study_goal_history',
      'study_time',
    ];
    const expected = inventory(db, tables);
    const expectedAttempt = course.current('fi');
    const output = await createBackup(prefs());
    if (output.header.version !== 5) throw Error('Expected current envelope');
    let candidate = (await pick(output.file.uri))!;
    if (scenario === 'V05 complete Hello') {
      const old = await packageSnapshot(candidate.db, {
        ...output.header,
        courseRevisions: { fi: 3, sv: 3 },
      });
      candidate = (await pick(old.file.uri))!;
      expect(candidate.courseRevisionChanged).toBe(true);
    }
    if (scenario === 'draft') {
      const staged = testDatabase(fileURLToPath(candidate.db.uri));
      staged.runSync("UPDATE course_encounters SET role='recognition' WHERE target='vocab.tama'");
      staged.closeSync();
      const changed = await packageSnapshot(candidate.db, output.header);
      await expect(pick(changed.file.uri)).rejects.toThrow();
      candidate = (await pick(output.file.uri))!;
    }
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    const restored = await learningConnection();
    expect(inventory(restored.db, tables)).toEqual(expected);
    expect(restored.store.course.current('fi')).toEqual(expectedAttempt);
    expect(restored.store.course.recommended('fi').lesson.id).toBe(next[last].lesson.id);
  },
);
it.each([
  'V06A.1',
  'typed draft',
  'partial matching',
  'transformation feedback',
  'question awaiting acknowledgement',
  'reply disclosed',
  'parallel checkpoint',
  'completed profiles',
])(
  'round-trips the Swedish profile upgrade and %s snapshot with all 16 tables',
  async (scenario) => {
    const { db, store } = await learningConnection(),
      { course } = store;
    bilingualInventory(store);
    const day = store.time.state().openDay;
    store.time.setGoal('2020-01-10', 25);
    store.time.credit(
      1,
      [{ day: '2020-01-10', language: 'sv', activity: 'library', ms: 14000 }],
      '2020-01-10',
    );
    store.time.setGoal(day, 20);
    for (const language of ['fi', 'sv'] as const)
      for (const u of unitLessons(language))
        walkLesson(course, course.begin(language, u.lesson.id));
    walkLesson(
      course,
      course.begin('fi', unitLessons('fi', 'unit.people-and-things')[0].lesson.id),
    );
    const units = unitLessons('sv', 'unit.personal-profiles');
    if (scenario !== 'V06A.1') {
      const index =
        scenario === 'partial matching' || scenario === 'typed draft'
          ? 0
          : scenario === 'transformation feedback'
            ? 2
            : 4;
      for (const u of units.slice(0, index)) walkLesson(course, course.begin('sv', u.lesson.id));
      const { lesson } = units[index];
      let a = course.begin('sv', lesson.id);
      if (scenario === 'parallel checkpoint') {
        walkLesson(course, a);
        a = course.begin('sv', lesson.id, { practice: true });
        course.act(a, { type: 'submit', raw: null });
        course.act(course.current('sv')!, { type: 'continue' });
        a = course.current('sv')!;
      } else {
        a = walkLesson(course, a, ({ checkpoint: cp }) => {
          if (scenario === 'typed draft')
            return cp.stepId.endsWith('.open-the-workshop') && !cp.pending;
          if (scenario === 'partial matching') return !!cp.board?.resolved.length && !cp.pending;
          if (scenario === 'transformation feedback')
            return cp.stepId.endsWith('.turn-a-statement') && cp.pending;
          if (scenario === 'question awaiting acknowledgement')
            return cp.variant === 'ceramics-studio' && cp.pending && cp.child === 0;
          if (scenario === 'reply disclosed')
            return cp.variant === 'ceramics-studio' && !cp.pending && cp.child === 1;
          return false;
        });
      }
      if (scenario === 'typed draft') course.draft(a, 'Jag heter E');
      if (scenario === 'completed profiles') expect(a.status).toBe('completed');
    }
    const tables = [
      ...cardsTables,
      ...courseTables,
      'study_time',
      'study_clock',
      'study_goal_history',
    ];
    expect(tables).toHaveLength(16);
    const expected = inventory(db, tables),
      previous = course.current('sv');
    const output = await createBackup(prefs());
    expect(output.header).toMatchObject({
      version: 5,
      databaseVersion: 10,
      courseRevisions: { sv: packageRevision('sv'), fi: packageRevision('fi') },
    });
    let candidate = (await pick(output.file.uri))!;
    if (output.header.version !== 5) throw Error('Expected current envelope');
    if (scenario === 'V06A.1') {
      const old = await packageSnapshot(candidate.db, {
        ...output.header,
        courseRevisions: { fi: 4, sv: 3 },
      });
      candidate = (await pick(old.file.uri))!;
      expect(candidate.courseRevisionChanged).toBe(true);
    }
    if (scenario === 'reply disclosed' || scenario === 'question awaiting acknowledgement') {
      const stage = testDatabase(fileURLToPath(candidate.db.uri));
      const altered =
        scenario === 'reply disclosed'
          ? { variant: 'workshop' }
          : { disclosed: ['ex.personal-profiles.studio-ask'] };
      stage.runSync(
        'UPDATE lesson_attempts SET checkpoint=? WHERE id=?',
        JSON.stringify({ ...previous!.checkpoint, ...altered }),
        previous!.id,
      );
      stage.closeSync();
      const tampered = await packageSnapshot(candidate.db, output.header);
      await expect(pick(tampered.file.uri)).rejects.toThrow();
      candidate = (await pick(output.file.uri))!;
    }
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    const restored = await learningConnection();
    expect(inventory(restored.db, tables)).toEqual(expected);
    expect(restored.store.course.current('sv')).toEqual(previous);
    if (scenario === 'V06A.1') expect(restored.store.course.recommended('sv')).toBe(units[0]);
  },
);

it.each([
  ['fi', 0, 'partial tokens'],
  ['fi', 0, 'partial board'],
  ['fi', 1, 'negative'],
  ['fi', 5, 'final chunks'],
  ['sv', 2, 'two labels'],
  ['sv', 4, 'before disclosure'],
  ['sv', 4, 'after disclosure'],
  ['sv', 4, 'pool'],
  ['fi', 5, 'complete'],
  ['sv', 4, 'complete'],
] as const)(
  'restores the %s Unit 3 lesson %i %s snapshot with all learner tables',
  async (language, index, scenario) => {
    const { db, store } = await learningConnection(),
      course = store.course;
    bilingualInventory(store);
    const older = unitLessons(language).concat(
      unitLessons(
        language,
        language === 'fi' ? 'unit.people-and-things' : 'unit.personal-profiles',
      ),
    );
    for (const u of older) walkLesson(course, course.begin(language, u.lesson.id));
    const units = unitLessons(
      language,
      language === 'fi' ? 'unit.everyday-actions' : 'unit.belongings',
    );
    expect(course.recommended(language).lesson.id).toBe(units[0].lesson.id);
    for (const u of units.slice(0, index)) walkLesson(course, course.begin(language, u.lesson.id));
    const { lesson } = units[index];
    let a = course.begin(language, lesson.id);
    if (scenario === 'pool') {
      walkLesson(course, a);
      a = course.begin(language, lesson.id, { practice: true });
      expect(a.checkpoint.variant).toBe('swimming-pool');
      course.act(a, { type: 'submit', raw: null });
      a = course.current(language)!;
      course.act(a, { type: 'continue' });
      a = course.current(language)!;
      course.act(a, { type: 'submit', raw: 'Kortet ligger där' });
      const outcome = course.responses(language)[0].outcome;
      expect(outcome.dimensions).toEqual({
        'Known noun form': 'demonstrated',
        Location: 'demonstrated',
      });
      expect(outcome.assistedDimensions).toEqual(['Known noun form']);
      expect(outcome.assisted).toBe(false);
    } else {
      a = walkLesson(course, a, ({ checkpoint: cp }) => {
        const ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant);
        switch (scenario) {
          case 'partial tokens':
            return ex?.kind === 'token_build' && !cp.pending;
          case 'partial board':
            return !!cp.board?.resolved.length && !cp.pending;
          case 'negative':
            return ex?.kind === 'transform' && !cp.pending;
          case 'final chunks':
            return cp.stepId.endsWith('.checkpoint') && cp.child === 8;
          case 'two labels':
            return !!ex?.id.endsWith('label-two-known-entries');
          case 'before disclosure':
            return cp.variant === 'concert-hall' && cp.child === 1 && cp.pending;
          case 'after disclosure':
            return cp.variant === 'concert-hall' && cp.child === 2 && !cp.pending;
          case 'complete':
            return false;
        }
      });
      const cp = a.checkpoint,
        ex = exerciseAt(lesson, cp.stepId, cp.child, cp.variant);
      if (scenario === 'partial tokens' && ex?.kind === 'token_build')
        course.act(a, { type: 'tokens', tokens: [ex.sequences[0][0]] });
      if (scenario === 'negative') course.act(a, { type: 'submit', raw: 'en tiedän' });
      if (scenario === 'two labels') course.act(a, { type: 'submit', raw: 'Kortet. Rumet' });
      if (scenario === 'complete') {
        expect(a.status).toBe('completed');
        if (language === 'sv') expect(course.freshCheckpoint(a)).toBe(true);
        else {
          const samples = course
            .responses('fi')
            .filter((r) => r.lessonId === lesson.id && r.exerciseId.includes('.check-'));
          expect(samples).toHaveLength(9);
          expect(
            samples.find((r) => r.exerciseId.endsWith('check-full-reply'))?.outcome,
          ).toMatchObject({ modality: 'guided_construction', observations: [] });
        }
      }
    }
    const tables = [
      ...cardsTables,
      ...courseTables,
      'study_time',
      'study_clock',
      'study_goal_history',
    ];
    const before = inventory(db, tables),
      prior = course.current(language);
    const backup = await createBackup(prefs());
    const candidate = (await pick(backup.file.uri))!;
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    const restored = await learningConnection();
    expect(restored.store.course.current(language)).toEqual(prior);
    expect(inventory(restored.db, tables)).toEqual(before);
  },
);

it.each(['pottery-studio', 'evening-rehearsal'] as const)(
  'restores the %s question boundary and preserves separate Unit 4 completion evidence',
  async (variant) => {
    const { db, store } = await learningConnection();
    const course = store.course;
    bilingualInventory(store);
    const units = unitLessons('sv', 'unit.daily-timetable');
    for (const id of ['unit.first-meetings', 'unit.personal-profiles', 'unit.belongings'])
      for (const u of unitLessons('sv', id)) walkLesson(course, course.begin('sv', u.lesson.id));
    expect(course.recommended('sv').lesson.id).toBe(units[0].lesson.id);
    for (const u of units.slice(0, -1)) walkLesson(course, course.begin('sv', u.lesson.id));
    const { lesson } = units.at(-1)!;
    let a = course.begin('sv', lesson.id);
    if (variant === 'evening-rehearsal') {
      walkLesson(course, a);
      a = course.begin('sv', lesson.id, { practice: true });
    }
    const current = () => course.current('sv', lesson.id)!;
    a = walkLesson(course, a, ({ checkpoint }) =>
      checkpoint.variant === variant && checkpoint.child === 2 && !checkpoint.pending,
    );
    const step = lesson.steps.at(-1)!;
    expect(step.kind).toBe('checkpoint');
    expect(a.checkpoint.disclosed).toHaveLength(2);
    course.act(a, { type: 'submit', raw: variant === 'pottery-studio' ? 'Vilken tid börjar du' : null });
    a = current();
    expect(a.checkpoint.pending).toBe(true);
    expect(a.checkpoint.disclosed).toHaveLength(2);
    const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history'];
    const before = inventory(db, tables);
    const output = await createBackup(prefs());
    const candidate = (await pick(output.file.uri))!;
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    const restored = await learningConnection();
    const resumed = restored.store.course;
    const again = () => resumed.current('sv', lesson.id)!;
    expect(again()).toEqual(a);
    expect(inventory(restored.db, tables)).toEqual(before);
    resumed.act(again(), { type: 'continue' });
    expect(again().checkpoint.disclosed).toHaveLength(3);
    resumed.act(again(), {
      type: 'submit',
      raw: variant === 'pottery-studio' ? '08:00 Bergsgatan fyra' : 'Lindgatan 3, 07.00',
    });
    const result = resumed.responses('sv')[0].outcome;
    expect(result.dimensions).toMatchObject({
      Place: 'demonstrated',
      Hour: variant === 'pottery-studio' ? 'demonstrated' : 'difficulty',
    });
    resumed.act(again(), { type: 'continue' });
    if (variant === 'pottery-studio')
      resumed.act(again(), { type: 'submit', raw: 'Jag slutar klockan nio' });
    const complete = walkLesson(resumed, again());
    expect(complete.status).toBe('completed');
    expect(resumed.freshCheckpoint(complete)).toBe(variant === 'pottery-studio');
    expect(resumed.freshCheckpoint(complete, 'arrival-rota')).toBe(variant === 'evening-rehearsal');
    const final = await createBackup(prefs());
    expect((await pick(final.file.uri))!.header.version).toBe(5);
    const revealed = walkLesson(
      resumed,
      resumed.begin('sv', lesson.id, { practice: true }),
      () => false,
      true,
    );
    expect(revealed.status).toBe('completed');
    expect(resumed.freshCheckpoint(revealed)).toBe(false);
    expect(resumed.freshCheckpoint(revealed, 'arrival-rota')).toBe(false);
  },
  15_000,
);

it('restores the Finnish Common places group boundary without changing earlier learner history', async () => {
  const { db, store } = await learningConnection();
  const course = store.course;
  bilingualInventory(store);
  const units = unitLessons('fi', 'unit.where-are-you');
  for (const id of ['unit.hello', 'unit.people-and-things', 'unit.everyday-actions'])
    for (const u of unitLessons('fi', id)) walkLesson(course, course.begin('fi', u.lesson.id));
  expect(course.recommended('fi').lesson.id).toBe(units[0].lesson.id);
  for (const u of units.slice(0, 2)) walkLesson(course, course.begin('fi', u.lesson.id));
  const { lesson } = units[2];
  const boundary = walkLesson(course, course.begin('fi', lesson.id),
    (a) => a.checkpoint.stepId.endsWith('.shops'));
  expect(boundary.checkpoint.acknowledged.at(-1)).toMatch(/retrieve-tyo$/);
  const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history'];
  const before = inventory(db, tables);
  const output = await createBackup(prefs());
  const candidate = (await pick(output.file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const restored = await learningConnection();
  expect(restored.store.course.current('fi', lesson.id)).toEqual(boundary);
  expect(inventory(restored.db, tables)).toEqual(before);
}, 15_000);

it.each(['community-cafe', 'farm-stand'] as const)(
  'restores the %s checkout before price disclosure and keeps practical and form evidence distinct',
  async (variant) => {
    const { db, store } = await learningConnection();
    const course = store.course;
    bilingualInventory(store);
    for (const id of ['unit.first-meetings', 'unit.personal-profiles', 'unit.belongings', 'unit.daily-timetable'])
      for (const u of unitLessons('sv', id)) walkLesson(course, course.begin('sv', u.lesson.id));
    const units = unitLessons('sv', 'unit.cafe-and-market');
    expect(course.recommended('sv').lesson.id).toBe(units[0].lesson.id);
    for (const u of units.slice(0, -1)) walkLesson(course, course.begin('sv', u.lesson.id));
    const { lesson } = units.at(-1)!;
    let attempt = course.begin('sv', lesson.id);
    const farm = variant === 'farm-stand';
    if (farm) {
      walkLesson(course, attempt);
      attempt = course.begin('sv', lesson.id, { practice: true });
    }
    attempt = walkLesson(course, attempt, (a) => a.checkpoint.variant === variant &&
      a.checkpoint.child === 1 && !a.checkpoint.pending);
    const order = exerciseAt(lesson, attempt.checkpoint.stepId, 1, variant)!;
    course.act(attempt, { type: 'submit', raw: farm ? 'Hej, 3 äggar, tack' : 'Tre bullar' });
    attempt = course.current('sv', lesson.id)!;
    expect(attempt.checkpoint.disclosed).toHaveLength(1);
    expect(course.latest(attempt, order.id)?.outcome.capability?.result)
      .toBe(farm ? 'demonstrated' : 'difficulty');
    const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history'];
    const before = inventory(db, tables);
    const output = await createBackup(prefs());
    const candidate = (await pick(output.file.uri))!;
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    const restored = await learningConnection();
    const resumed = restored.store.course;
    const again = () => resumed.current('sv', lesson.id)!;
    expect(again()).toEqual(attempt);
    expect(inventory(restored.db, tables)).toEqual(before);
    resumed.act(again(), { type: 'continue' });
    expect(again().checkpoint.disclosed).toEqual(expect.arrayContaining([order.id]));
    const price = exerciseAt(lesson, again().checkpoint.stepId, 2, variant)!;
    expect(price.prompt).toContain(farm ? 'Nio kronor' : 'Tjugo kronor');
    resumed.act(again(), { type: 'submit', raw: farm ? '9' : 'Tjugo krona' });
    expect(resumed.latest(again(), price.id)?.outcome).toMatchObject({
      assisted: false, dimensions: { 'Quoted amount': 'demonstrated' },
    });
    const done = walkLesson(resumed, again());
    expect(done.status).toBe('completed');
    expect(resumed.freshCheckpoint(done)).toBe(farm);
    const revealed = walkLesson(resumed, resumed.begin('sv', lesson.id, { practice: true }), () => false, true);
    expect(revealed.status).toBe('completed');
    expect(resumed.freshCheckpoint(revealed)).toBe(false);
    expect((await pick((await createBackup(prefs())).file.uri))!.header.version).toBe(5);
  },
  45_000,
);


it('restores Finnish multiline drafts and continues into the existing friend promotion', async () => {
  const { db, store } = await learningConnection();
  const course = store.course;
  bilingualInventory(store);
  const lessons = courseLessons('fi');
  const daily = unitLessons('fi', 'unit.daily-life');
  const prior = lessons.slice(0, lessons.indexOf(daily[0]));
  for (const { lesson } of [...prior, ...daily.slice(0, -1)]) {
    expect(course.recommended('fi').lesson.id).toBe(lesson.id);
    walkLesson(course, course.begin('fi', lesson.id));
  }
  const { lesson } = daily.at(-1)!;
  const routine = lesson.exercises.find((e) => e.id.endsWith('final-three-sentence-routine'))!;
  const attempt = walkLesson(course, course.begin('fi', lesson.id), (a) =>
    exerciseAt(lesson, a.checkpoint.stepId, a.checkpoint.child)?.id === routine.id,
  );
  course.draft(attempt, routine.accepted[0]);
  const current = course.current('fi', lesson.id)!;
  expect(current.checkpoint.draft.split('\n')).toHaveLength(3);
  const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history'];
  const before = inventory(db, tables);
  const candidate = (await pick((await createBackup(prefs())).file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const restored = await learningConnection();
  const resumed = restored.store.course;
  expect(resumed.current('fi', lesson.id)).toEqual(current);
  expect(inventory(restored.db, tables)).toEqual(before);
  const complete = walkLesson(resumed, current);
  expect(resumed.latest(complete, routine.id)?.outcome).toMatchObject({
    classification: 'accepted', modality: 'guided_construction', observations: [],
  });
  for (const { lesson } of unitLessons('fi', 'unit.people-and-descriptions')) {
    expect(resumed.recommended('fi').lesson.id).toBe(lesson.id);
    walkLesson(resumed, resumed.begin('fi', lesson.id));
  }
  expect(resumed.encounters('fi').filter((row) => row.target === 'vocab.ystava').map((row) => row.lessonId))
    .toEqual(expect.arrayContaining(['lesson.people-and-descriptions.people-close-to-you']));
});

it.each(['unit.leisure-plans', 'unit.finished-events'] as const)(
  'restores the %s parallel checkpoint and preserves its independent criteria',
  async (unitId) => {
    const { db, store } = await learningConnection();
    const course = store.course;
    bilingualInventory(store);
    const units = unitLessons('sv', unitId);
    const { lesson } = units.at(-1)!;
    for (const u of courseLessons('sv').slice(0, courseLessons('sv').indexOf(units.at(-1)!))) {
      expect(course.recommended('sv').lesson.id).toBe(u.lesson.id);
      walkLesson(course, course.begin('sv', u.lesson.id));
    }
    const primary = walkLesson(course, course.begin('sv', lesson.id));
    expect(course.freshCheckpoint(primary)).toBe(true);
    const freeTime = unitId === 'unit.leisure-plans';
    const scenario = freeTime ? 'games-cafe' : 'free-evening';
    const stage = walkLesson(course, course.begin('sv', lesson.id, { practice: true }), (a) =>
      a.checkpoint.variant === scenario && a.checkpoint.child === (freeTime ? 1 : 0),
    );
    course.act(stage, { type: 'submit', raw: null });
    const exercise = exerciseAt(lesson, stage.checkpoint.stepId, stage.checkpoint.child, scenario)!;
    const reveal = course.current('sv', lesson.id)!;
    expect(course.latest(reveal, exercise.id)?.outcome.classification).toBe('not_sure');
    const before = inventory(db, [...cardsTables, ...courseTables]);
    const candidate = (await pick((await createBackup(prefs())).file.uri))!;
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    const restored = await learningConnection();
    const resumed = restored.store.course;
    expect(resumed.current('sv', lesson.id)).toEqual(reveal);
    expect(inventory(restored.db, [...cardsTables, ...courseTables])).toEqual(before);
    const done = walkLesson(resumed, reveal);
    const suggestion = lesson.exercises.find((e) =>
      e.id.endsWith(freeTime ? 'games-suggest-an-evening' : 'free-evening-answer-the-friend'),
    )!;
    expect(resumed.latest(done, suggestion.id)?.outcome).toMatchObject({
      assisted: false,
      assistedDimensions: [freeTime ? 'Hour' : 'Time'],
      capability: { result: 'demonstrated' },
    });
    expect(resumed.freshCheckpoint(done)).toBe(false);
    expect(resumed.freshCheckpoint(done, freeTime ? 'own-plan-statement' : 'past-denial')).toBe(true);
    if (!freeTime) expect(resumed.freshCheckpoint(done, 'date-first-recap', 'Date-first order')).toBe(true);
    expect((await pick((await createBackup(prefs())).file.uri))!.header.version).toBe(5);
  },
  45_000,
);

it('round-trips completed Foundations, historical scoring and assisted individual station practice', async () => {
  const { db, store } = await learningConnection();
  bilingualInventory(store);
  const day = store.time.state().openDay;
  const previous = new Date(day + 'T12:00:00Z');
  previous.setUTCDate(previous.getUTCDate() - 1);
  const earlier = previous.toISOString().slice(0, 10);
  store.time.setGoal(earlier, 15);
  store.time.credit(1, [{ day: earlier, language: 'fi', activity: 'course', ms: 905123 }], earlier);
  store.time.setGoal(day, 25);
  for (const { lesson } of courseLessons('fi')) walkLesson(store.course, store.course.begin('fi', lesson.id));
  const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history'];
  const course = store.course;
  const all = foundationsUnits('sv').flatMap(({ lessons }) => lessons);
  for (const { lesson } of all.slice(0, -1)) walkLesson(course, course.begin('sv', lesson.id));
  const { lesson } = all.at(-1)!;
  const current = () => course.current('sv', lesson.id)!;
  const at = (suffix: string) => (a: ReturnType<typeof current>) =>
    !!exerciseAt(lesson, a.checkpoint.stepId, a.checkpoint.child, a.checkpoint.variant)?.id.endsWith('.' + suffix);
  let a = walkLesson(course, course.begin('sv', lesson.id), at('visitor-find-the-local-worker'));
  course.act(a, { type: 'submit', raw: 'a' });
  expect(current().checkpoint.disclosed).toEqual([]);
  course.act(current(), { type: 'continue' });
  expect(current().checkpoint.disclosed).toEqual(['ex.then-and-now.visitor-find-the-local-worker']);
  expect(at('visitor-ask-the-home-question')(current())).toBe(true);
  a = walkLesson(course, current(), at('break-order-buns'));
  expect(a.checkpoint.variant).toBe('foundations-primary');
  expect(a.checkpoint.acknowledged).toHaveLength(3);
  course.act(a, { type: 'submit', raw: 'Tre bullar' });
  expect(current().checkpoint.disclosed).toEqual([]);
  course.act(current(), { type: 'continue' });
  expect(at('break-read-the-bun-quote')(current())).toBe(true);
  expect(current().checkpoint.disclosed).toEqual(['ex.then-and-now.break-order-buns']);
  expect(course.foundationsComplete('sv')).toBe(false);
  const before = inventory(db, tables);
  const pending = current();
  const candidate = (await pick((await createBackup(prefs())).file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const restored = await learningConnection();
  const resumed = restored.store.course;
  expect(inventory(restored.db, tables)).toEqual(before);
  expect(resumed.current('sv', lesson.id)).toEqual(pending);
  const historical = walkLesson(resumed, pending, at('change-send-veras-update'));
  const historicalEx = exerciseAt(lesson, historical.checkpoint.stepId, historical.checkpoint.child, historical.checkpoint.variant)!;
  const historicalAnswer = 'Då flyttade Vera i går till Mora. Nu jobbar hon hemma.';
  resumed.act(historical, { type: 'submit', raw: historicalAnswer });
  expect(resumed.latest(historical, historicalEx.id)?.outcome.classification).toBe('conflict');
  const originalReceipt = evaluate(lesson, historicalEx, historical.revision, historicalEx.id, historicalAnswer, false, false, ['Named person'], 1);
  expect(originalReceipt).toMatchObject({ scorer: 1, classification: 'accepted' });
  // Simulate the receipt an earlier build saved, preserving its original raw answer and evidence.
  restored.db.runSync('UPDATE course_submissions SET outcome=? WHERE attemptId=? AND exerciseId=?',
    JSON.stringify(originalReceipt), historical.id, historicalEx.id);
  const original = walkLesson(resumed, resumed.current('sv', lesson.id)!);
  expect(original.status).toBe('completed');
  expect(resumed.foundationsComplete('sv')).toBe(true);
  expect(resumed.foundationsComplete('fi')).toBe(true);
  const stageEvidence = resumed.foundationsEvidence('sv');
  expect(stageEvidence).toContainEqual({ label: 'Understood in writing', detail: 'Read the seller’s total' });
  expect(stageEvidence).toContainEqual({ label: 'Communicated independently in writing', detail: 'Write the visitor’s relationship' });
  const originalRows = inventory(restored.db, ['course_completions', ...cardsTables]);
  const count = resumed.responses('sv').length;
  const practice = resumed.begin('sv', lesson.id, { stationId: 'step.then-and-now.arrange-a-break' });
  expect(practice.checkpoint).toMatchObject({ variant: 'foundations-parallel', practice: true });
  const quote = walkLesson(resumed, practice, at('break-read-the-egg-quote'));
  const encountersBefore = resumed.encounters('sv');
  resumed.act(quote, { type: 'price_lookup' });
  expect(resumed.encounters('sv')).toEqual(encountersBefore);
  const assistedQuote = resumed.current('sv', lesson.id)!;
  expect(assistedQuote.checkpoint.priceLookup).toBe(true);
  const output = await createBackup(prefs());
  expect(output.header).toMatchObject({ version: 5, databaseVersion: 10 });
  const forRestore = (await pick(output.file.uri))!;
  const beforeLookupRestore = inventory(restored.db, tables);
  await freshTarget(null);
  await restoreBackup(forRestore, prefs());
  const restoredLookup = await learningConnection();
  const after = restoredLookup.store.course;
  expect(inventory(restoredLookup.db, tables)).toEqual(beforeLookupRestore);
  expect(after.current('sv', lesson.id)).toEqual(assistedQuote);
  expect(after.latest(original, historicalEx.id)).toMatchObject({ raw: historicalAnswer, outcome: originalReceipt });
  after.act(assistedQuote, { type: 'submit', raw: 'a' });
  const pendingPrice = after.current('sv', lesson.id)!;
  const priceId = 'ex.then-and-now.break-read-the-egg-quote';
  expect(after.latest(pendingPrice, priceId)?.outcome).toMatchObject({
    classification: 'accepted', assisted: false, assistedDimensions: ['Written total'],
  });
  const done = walkLesson(after, pendingPrice);
  expect(done.checkpoint.acknowledged).toEqual(['step.then-and-now.arrange-a-break']);
  expect(done.checkpoint.priceLookup).toBeUndefined();
  expect(after.responses('sv')).toHaveLength(count + 3);
  expect(after.responses('sv').find(({ exerciseId }) => exerciseId.endsWith('.break-choose-the-later-game'))?.outcome)
    .toMatchObject({ assisted: false, dimensions: { Hour: 'demonstrated', Day: 'demonstrated' } });
  expect(inventory(restoredLookup.db, ['course_completions', ...cardsTables])).toEqual(originalRows);
  expect(after.foundationsEvidence('sv')).toEqual(stageEvidence);
  expect((await pick((await createBackup(prefs())).file.uri))!.header.version).toBe(5);
}, 45_000);

it('restores the Finnish boundary between the practical check and the independent stage capstone', async () => {
  const { store } = await learningConnection();
  bilingualInventory(store);
  const course = store.course;
  const all = foundationsUnits('fi').flatMap(({ lessons }) => lessons);
  for (const { lesson } of all.slice(0, -1)) walkLesson(course, course.begin('fi', lesson.id));
  const { lesson } = all.at(-1)!;
  const a = walkLesson(course, course.begin('fi', lesson.id), (attempt) =>
    attempt.checkpoint.stepId.endsWith('.a1-foundations-capstone') && attempt.checkpoint.child === 0,
  );
  expect(a.checkpoint.acknowledged).toContain('step.getting-around.simple-directions.unit8-capability-check');
  expect(course.foundationsComplete('fi')).toBe(false);
  const candidate = (await pick((await createBackup(prefs())).file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const { store: restored } = await learningConnection();
  const resumed = restored.course;
  expect(resumed.current('fi', lesson.id)).toEqual(a);
  walkLesson(resumed, a, () => false, true);
  expect(resumed.foundationsComplete('fi')).toBe(true);
  expect(resumed.foundationsComplete('sv')).toBe(false);
  expect(resumed.foundationsEvidence('fi')).toContainEqual({
    label: 'With support', detail: 'Model opened · Write three lines about a fictional day',
  });
}, 45_000);

it('migrates a v3 Foundations backup forward without manufacturing Review history', async () => {
  const { db, store } = await learningConnection();
  bilingualInventory(store);
  participate(store.course, 'sv', (a) => a.checkpoint.pending);
  const day = store.time.state().openDay;
  store.time.setGoal(day, 25);
  store.time.credit(1, [{ day, language: 'fi', activity: 'review', ms: 1754 }], day);
  const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history'];
  const original = inventory(db, tables);
  const current = await createBackup(prefs());
  if (current.header.version !== 5) throw Error('Expected contextual Review envelope.');
  const staged = (await pick(current.file.uri))!;
  const legacyDb = testDatabase(fileURLToPath(staged.db.uri));
  legacyDb.execSync('DROP TABLE grammar_sessions; DROP TABLE flashcard_snapshots; DROP TABLE word_match; DROP TABLE contextual_review; PRAGMA user_version=6');
  legacyDb.closeSync();
  const legacy = await packageSnapshot(staged.db, { ...current.header, version: 3, databaseVersion: 6 });
  const candidate = (await pick(legacy.file.uri))!;
  expect(candidate.header).toMatchObject({ version: 3, databaseVersion: 6 });
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const restored = await learningConnection();
  expect(inventory(restored.db, tables)).toEqual(original);
  expect(restored.db.getAllSync('SELECT * FROM contextual_review')).toEqual([]);
  expect(restored.db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 10 }]);
});

it('round-trips an acknowledged due context, pending objective feedback and optional retry across all tables', async () => {
  const { db, store } = await learningConnection();
  const { course } = store;
  const ref = { languageId: 'sv', wordId: 'sv-har-29eb189e', direction: 'production' } as const;
  const prompt = currentContextualPrompt(ref.languageId, ref.wordId, ref.direction)!;
  for (const { lesson } of courseLessons('sv')) {
    const attempt = course.begin('sv', lesson.id);
    if (lesson.id === prompt.exercise.lessonId) {
      walkLesson(course, attempt, (a) => a.checkpoint.stepId === prompt.stepId);
      break;
    }
    walkLesson(course, attempt);
  }
  store.enrol('sv', [ref.wordId, 'sv-namn-3fcf931a']);
  recordExposure(db, ref, store.now() - 10 * hour);
  recordExposure(db, { ...ref, wordId: 'sv-namn-3fcf931a', direction: 'recognition' }, store.now() - 9 * hour);
  store.startReview('sv');
  const batch = store.current('sv')!;
  const [card, ordinary] = store.cards(batch.id);
  expect(card.wordId).toBe(ref.wordId);
  store.present('sv', batch.id, card);
  store.submitContextual('sv', batch.id, card, 'har');
  expect(store.contextualReview(batch.id)[0].receipt?.action).toBe('Again');

  for (const [i, displayForm, english] of [
    [1, 'ö', 'island'], [2, 'fönster', 'window'], [3, 'stad', 'city'], [4, 'säng', 'bed'],
  ] as const) {
    store.saveEntry('sv', 'personal:' + String(i).padStart(32, '0'), { ...blankDraft, displayForm, english });
  }
  const match = store.wordMatch.start('sv', { source: 'personal', size: 10 })!;
  const pair = match.checkpoint.left[0]!;
  const selected = store.wordMatch.act(match, { type: 'tap', tile: { side: 'left', slot: 0, pair } })!;
  const matchPending = store.wordMatch.act(selected, {
    type: 'tap', tile: { side: 'right', slot: selected.checkpoint.right.indexOf(pair), pair },
  })!;
  expect(matchPending.checkpoint.feedback?.kind).toBe('correct');

  const pending = await createBackup(prefs());
  expect(pending.header).toMatchObject({ version: 5, databaseVersion: 10 });
  const candidate = (await pick(pending.file.uri))!;
  const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history', 'contextual_review'];
  const before = inventory(db, tables);
  const changedRows = [
    "UPDATE word_match SET checkpoint=json_set(checkpoint,'$.matched',json('[]'))",
    "UPDATE word_match SET deck=json_set(deck,'$.pairs[0].wordId','vocab.hei')",
    "UPDATE contextual_review SET snapshot=json_set(snapshot,'$.exercise.accepted[0]','Har')",
    "UPDATE contextual_review SET receipt=json_set(receipt,'$.action','Knew It')",
    "UPDATE review_state SET dueAt=dueAt-1 WHERE wordId='sv-har-29eb189e' AND direction='production'",
  ];
  if (pending.header.version !== 5) throw Error('Expected contextual Review envelope.');
  for (const mutation of changedRows) {
    const corrupted = (await pick(pending.file.uri))!;
    const tampered = testDatabase(fileURLToPath(corrupted.db.uri));
    tampered.runSync(mutation);
    tampered.closeSync();
    const repacked = await packageSnapshot(corrupted.db, pending.header);
    await expect(pick(repacked.file.uri)).rejects.toThrow();
  }
  const historical = (await pick(pending.file.uri))!;
  const v7 = testDatabase(fileURLToPath(historical.db.uri));
  v7.execSync('DROP TABLE grammar_sessions; DROP TABLE flashcard_snapshots; DROP TABLE word_match; PRAGMA user_version=7');
  v7.closeSync();
  const old = await packageSnapshot(historical.db, { ...pending.header, version: 4, databaseVersion: 7 });
  const historicalCandidate = (await pick(old.file.uri))!;
  await freshTarget(null, false);
  await restoreBackup(historicalCandidate, prefs());
  const upgraded = await learningConnection();
  expect(inventory(upgraded.db, tables)).toEqual(before);
  expect(upgraded.store.wordMatch.current('sv')).toBeUndefined();

  await freshTarget(null, false);
  await restoreBackup(candidate, prefs());
  const restored = await learningConnection();
  const resumed = restored.store;
  expect(inventory(restored.db, tables)).toEqual(before);
  expect(resumed.wordMatch.current('sv')).toEqual(matchPending);
  const resumedMatch = resumed.wordMatch.act(matchPending, { type: 'settle' });
  expect(resumedMatch?.checkpoint.matched).toEqual([pair]);
  expect(resumed.wordMatch.act(matchPending, { type: 'settle' })).toBeUndefined();
  expect(inventory(restored.db, tables)).toEqual(before);
  expect(resumed.current('sv')).toEqual(batch);
  expect(resumed.submitContextual('sv', batch.id, card, 'Här')).toBe(false);
  resumed.practiseContextual('sv', batch.id, card);
  resumed.draftContextual('sv', batch.id, card, 'h');
  expect(resumed.submitContextual('sv', batch.id, card, 'Här')).toBe(true);
  expect(resumed.contextualReview(batch.id)[0]).toMatchObject({
    receipt: { action: 'Again' },
    practice: { raw: 'Här', outcome: { assisted: true } },
  });
  expect(resumed.next('sv', batch.id, card)).toBe(false);
  expect(resumed.current('sv')?.cursor).toBe(ordinary.position);
  expect(resumed.today('sv').dueWords).toBe(1);
  expect(restored.db.getAllSync('SELECT * FROM ratings')).toEqual([]);
  expect((await pick((await createBackup(prefs())).file.uri))!.header.version).toBe(5);
}, 30_000);

it('resolves a committed v3 restore journal before upgrading its v6 database', async () => {
  const live = join(dir, learnerDatabaseName);
  const old = testDatabase(live);
  migrateLearning(old, 6);
  const previous = new LearningStore(old, () => true);
  bilingualInventory(previous);
  participate(previous.course, 'fi', (a) => a.checkpoint.pending);
  const day = localDay(new Date(previous.now()));
  previous.time.observe(day);
  previous.time.setGoal(day, 25);
  previous.time.credit(1, [{ day, language: 'fi', activity: 'review', ms: 1754 }], day);
  const tables = [...cardsTables, ...courseTables, 'study_time', 'study_clock', 'study_goal_history'];
  const original = inventory(old, tables);
  old.closeSync();
  await AsyncStorage.setItem(journal, JSON.stringify({
    version: 3,
    phase: 'committed',
    previousDigest: 'a'.repeat(64),
    previousPreferences: null,
  }));
  expect(await recoverStartup()).toBe('committed');
  expect(await AsyncStorage.getItem(journal)).toBeNull();
  const hydrated = await learningConnection();
  expect(inventory(hydrated.db, tables)).toEqual(original);
  expect(hydrated.db.getAllSync('SELECT * FROM contextual_review')).toEqual([]);
  expect(hydrated.db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 10 }]);
});

it('restores a revision-9 Foundations snapshot and a pending Unit 10 seller inquiry', async () => {
  const { store } = await learningConnection();
  bilingualInventory(store);
  for (const { lesson } of foundationsUnits('sv').flatMap(({ lessons }) => lessons))
    walkLesson(store.course, store.course.begin('sv', lesson.id), () => false, true);
  const completed = await createBackup(prefs());
  if (completed.header.version !== 5) throw Error('Expected backup envelope v5');
  const staged = (await pick(completed.file.uri))!;
  const old = await packageSnapshot(staged.db, {
    ...completed.header,
    courseRevisions: { fi: 9, sv: 9 },
  });
  const historical = (await pick(old.file.uri))!;
  expect(historical.courseRevisionChanged).toBe(true);
  await freshTarget(null);
  await restoreBackup(historical, prefs());
  const restored = await learningConnection();
  const course = restored.store.course;
  const evidence = course.foundationsEvidence('sv');
  expect(evidence).toHaveLength(8);
  expect(course.foundationsComplete('sv')).toBe(true);
  const units = unitLessons('sv', 'unit.choosing-goods');
  expect(course.recommended('sv').lesson.id).toBe(units[0].lesson.id);
  for (const { lesson } of units.slice(0, -1))
    walkLesson(course, course.begin('sv', lesson.id));
  const { lesson } = units.at(-1)!;
  const inquiry = walkLesson(course, course.begin('sv', lesson.id), (a) =>
    a.checkpoint.variant === 'listing-primary' && a.checkpoint.child === 1,
  );
  course.act(inquiry, { type: 'submit', raw: null });
  const pending = course.current('sv', lesson.id)!;
  expect(pending.checkpoint.pending).toBe(true);
  const tables = [...cardsTables, ...courseTables, 'contextual_review', 'word_match', 'study_time'];
  const before = inventory(restored.db, tables);
  const candidate = (await pick((await createBackup(prefs())).file.uri))!;
  expect(candidate.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { sv: packageRevision('sv') } });
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const final = await learningConnection();
  expect(inventory(final.db, tables)).toEqual(before);
  expect(final.store.course.current('sv', lesson.id)).toEqual(pending);
  expect(final.store.course.foundationsEvidence('sv')).toEqual(evidence);
  final.store.course.act(pending, { type: 'continue' });
  const ready = final.store.course.current('sv', lesson.id)!;
  expect(exerciseAt(lesson, ready.checkpoint.stepId, ready.checkpoint.child, ready.checkpoint.variant)?.stimulus)
    .toBe('Ja, stolarna finns kvar.');
}, 45_000);

it('restores a Unit 10 revision-10 draft and both new routed checkpoints without losing history', async () => {
  let connection = await learningConnection();
  let { store, db } = connection;
  bilingualInventory(store);
  const all = courseLessons('sv');
  for (const { lesson } of all.slice(0, 50))
    walkLesson(store.course, store.course.begin('sv', lesson.id), () => false, true);
  store.wordMatch.start('sv', { source: 'learned', size: 10 });
  const unrelated = inventory(db, [...cardsTables, 'contextual_review', 'word_match']);
  const unit10 = all[50].lesson;
  const previous = walkLesson(store.course, store.course.begin('sv', unit10.id),
    (a) => a.checkpoint.variant === 'listing-primary' && a.checkpoint.child === 1);
  store.course.draft(previous, 'Är stolarna');
  const historicDraft = store.course.current('sv', unit10.id)!;
  const original = await createBackup(prefs());
  if (original.header.version !== 5) throw Error('Expected backup envelope v5');
  const staged = (await pick(original.file.uri))!;
  const rewrapped = await packageSnapshot(staged.db, {
    ...original.header,
    courseRevisions: { fi: 9, sv: 10 },
  });
  const legacy = (await pick(rewrapped.file.uri))!;
  expect(legacy.courseRevisionChanged).toBe(true);
  await freshTarget(null);
  await restoreBackup(legacy, prefs());
  connection = await learningConnection();
  store = connection.store;
  db = connection.db;
  expect(store.course.current('sv')).toEqual(historicDraft);
  const foundations = store.course.foundationsEvidence('sv');
  expect(foundations).toHaveLength(8);
  walkLesson(store.course, historicDraft);

  const serializable = [...cardsTables, ...courseTables, 'contextual_review', 'word_match', 'study_time'];
  for (const [unitId, primary, parallel] of [
    ['unit.sharing-experiences', 'experience-primary', 'experience-parallel'],
    ['unit.weather-and-dates', 'weather-primary', 'weather-parallel'],
  ] as const) {
    const units = unitLessons('sv', unitId);
    expect(() => store.course.begin('sv', units[4].lesson.id)).toThrow();
    for (const { lesson } of units.slice(0, -1)) {
      expect(store.course.recommended('sv').lesson.id).toBe(lesson.id);
      const started = store.course.begin('sv', lesson.id);
      expect(walkLesson(store.course, started).status).toBe('completed');
    }
    const last = units[4].lesson;
    const exercise = (a: ReturnType<typeof store.course.begin>) =>
      exerciseAt(last, a.checkpoint.stepId, a.checkpoint.child, a.checkpoint.variant)!;
    let active = walkLesson(store.course, store.course.begin('sv', last.id),
      (a) => a.checkpoint.variant === primary && a.checkpoint.child === (primary === 'experience-primary' ? 0 : 1));
    expect(active.checkpoint.variant).toBe(primary);
    const question = exercise(active);
    if (primary === 'experience-primary') {
      expect(question.prompt).toContain('Kvällsljus');
      store.course.draft(active, 'Har du sett');
      active = store.course.current('sv', last.id)!;
      expect(active.checkpoint.draft).toBe('Har du sett');
    }
    store.course.act(active, { type: 'submit', raw: primary === 'experience-primary' ? 'Har du sett filmen?' : 'a' });
    const pending = store.course.current('sv', last.id)!;
    expect(pending.checkpoint.pending).toBe(true);
    expect(exercise(pending).id).toBe(question.id);
    const snapshot = inventory(db, serializable);
    const candidate = (await pick((await createBackup(prefs())).file.uri))!;
    expect(candidate.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { sv: packageRevision('sv') } });
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    connection = await learningConnection();
    store = connection.store;
    db = connection.db;
    expect(inventory(db, serializable)).toEqual(snapshot);
    expect(store.course.current('sv', last.id)).toEqual(pending);
    store.course.act(pending, { type: 'continue' });
    const next = store.course.current('sv', last.id)!;
    expect(next.checkpoint.variant).toBe(primary);
    expect(exercise(next).stimulus).toContain(primary === 'experience-primary' ? 'Ja, jag såg den i går.' : 'Day 2 · Month June');
    expect(walkLesson(store.course, next).status).toBe('completed');
    const before = inventory(db, ['course_completions']);
    const correct = store.course.begin('sv', last.id, { practice: true });
    expect(correct.checkpoint.variant).toBe(parallel);
    const alternate = walkLesson(store.course, correct);
    expect(alternate.status).toBe('completed');
    expect(store.course.freshCheckpoint(alternate)).toBe(true);
    for (const variant of [primary, parallel]) {
      const reveal = store.course.begin('sv', last.id, { practice: true });
      expect(reveal.checkpoint.variant).toBe(variant);
      expect(store.course.freshCheckpoint(walkLesson(store.course, reveal, () => false, true))).toBe(false);
    }
    expect(inventory(db, ['course_completions'])).toEqual(before);
  }
  expect(store.course.completed('sv').size).toBe(61);
  expect(store.course.completed('fi').size).toBe(0);
  expect(store.course.foundationsEvidence('sv')).toEqual(foundations);
  expect(inventory(db, [...cardsTables, 'contextual_review', 'word_match'])).toEqual(unrelated);
  expect(store.course.recommended('sv').unitId).toBe('unit.transport-choices');
}, 45_000);

it('restores a revision-11 weather draft and transport and directions checkpoints', async () => {
  let connection = await learningConnection();
  let { store, db } = connection;
  bilingualInventory(store);
  const all = courseLessons('sv');
  for (const { lesson } of all.slice(0, 60))
    walkLesson(store.course, store.course.begin('sv', lesson.id), () => false, true);
  store.wordMatch.start('sv', { source: 'learned', size: 10 });
  const unrelated = inventory(db, [...cardsTables, 'contextual_review', 'word_match']);
  const weather = all[60].lesson;
  const previous = walkLesson(store.course, store.course.begin('sv', weather.id),
    (a) => a.checkpoint.variant === 'weather-primary' && a.checkpoint.child === 2);
  store.course.draft(previous, 'Vi ses vid parken');
  const historicDraft = store.course.current('sv', weather.id)!;
  const original = await createBackup(prefs());
  if (original.header.version !== 5) throw Error('Expected backup envelope v5');
  const staged = (await pick(original.file.uri))!;
  const rewrapped = await packageSnapshot(staged.db, {
    ...original.header,
    courseRevisions: { fi: 9, sv: 11 },
  });
  const legacy = (await pick(rewrapped.file.uri))!;
  expect(legacy.courseRevisionChanged).toBe(true);
  await freshTarget(null);
  await restoreBackup(legacy, prefs());
  connection = await learningConnection();
  store = connection.store;
  db = connection.db;
  expect(store.course.current('sv')).toEqual(historicDraft);
  const foundations = store.course.foundationsEvidence('sv');
  expect(foundations).toHaveLength(8);
  walkLesson(store.course, historicDraft);

  const serializable = [...cardsTables, ...courseTables, 'contextual_review', 'word_match', 'study_time'];
  const roundTrip = async () => {
    const before = inventory(db, serializable);
    const attempt = store.course.current('sv')!;
    const candidate = (await pick((await createBackup(prefs())).file.uri))!;
    expect(candidate.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { sv: packageRevision('sv') } });
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    connection = await learningConnection();
    store = connection.store;
    db = connection.db;
    expect(inventory(db, serializable)).toEqual(before);
    expect(store.course.current('sv')).toEqual(attempt);
    return attempt;
  };

  for (const [unitId, primary, parallel] of [
    ['unit.transport-choices', 'transport-primary', 'transport-parallel'],
    ['unit.route-changes', 'directions-primary', 'directions-parallel'],
  ] as const) {
    const units = unitLessons('sv', unitId);
    expect(() => store.course.begin('sv', units[4].lesson.id)).toThrow();
    for (const { lesson } of units.slice(0, -1)) {
      expect(store.course.recommended('sv').lesson.id).toBe(lesson.id);
      let active = store.course.begin('sv', lesson.id);
      if (lesson.id === 'lesson.route-changes.ask-for-directions') {
        active = walkLesson(store.course, active, (a) => a.checkpoint.stepId.endsWith('.direction-exchange'));
        expect(active.checkpoint.disclosed).toEqual([]);
        store.course.act(active, { type: 'submit', raw: 'Hur kommer jag till hållplatsen?' });
        const saved = await roundTrip();
        expect(saved.checkpoint.disclosed).toEqual([]);
        store.course.act(saved, { type: 'continue' });
        active = store.course.current('sv', lesson.id)!;
        expect(active.checkpoint.disclosed).toEqual(['ex.route-changes.direction-ask']);
      }
      expect(walkLesson(store.course, active).status).toBe('completed');
    }
    const last = units[4].lesson;
    const exAt = (a: ReturnType<typeof store.course.begin>) =>
      exerciseAt(last, a.checkpoint.stepId, a.checkpoint.child, a.checkpoint.variant)!;
    let active = walkLesson(store.course, store.course.begin('sv', last.id),
      (a) => a.checkpoint.variant === primary && a.checkpoint.child === 1);
    expect(active.checkpoint.variant).toBe(primary);
    const question = exAt(active);
    store.course.draft(active, question.accepted[0].slice(0, 8));
    active = await roundTrip();
    expect(active.checkpoint.draft).toBe(question.accepted[0].slice(0, 8));
    store.course.act(active, { type: 'submit', raw: question.accepted[0] });
    const pending = await roundTrip();
    expect(pending.checkpoint.pending).toBe(true);
    expect(exAt(pending).id).toBe(question.id);
    const completed = walkLesson(store.course, pending);
    expect(completed.status).toBe('completed');
    expect(store.course.freshCheckpoint(completed)).toBe(true);

    const originalCompletion = inventory(db, ['course_completions']);
    const correct = store.course.begin('sv', last.id, { practice: true });
    expect(correct.checkpoint.variant).toBe(parallel);
    const alternate = walkLesson(store.course, correct);
    expect(alternate.status).toBe('completed');
    expect(store.course.freshCheckpoint(alternate)).toBe(true);
    for (const variant of [primary, parallel]) {
      const reveal = store.course.begin('sv', last.id, { practice: true });
      expect(reveal.checkpoint.variant).toBe(variant);
      expect(store.course.freshCheckpoint(walkLesson(store.course, reveal, () => false, true))).toBe(false);
    }
    expect(inventory(db, ['course_completions'])).toEqual(originalCompletion);
    expect(store.wordMatch.pool('sv', { source: 'unit', unitId }).length).toBeGreaterThan(3);
  }
  expect(store.course.completed('sv').size).toBe(71);
  expect(store.course.completed('fi').size).toBe(0);
  expect(store.course.foundationsEvidence('sv')).toEqual(foundations);
  expect(inventory(db, [...cardsTables, 'contextual_review', 'word_match'])).toEqual(unrelated);
  expect(store.course.recommended('sv').unitId).toBe('unit.public-notices');
}, 45_000);

it('restores the Extension exit with pinned stations, separate written evidence and preserved prior history', async () => {
  let { db, store } = await learningConnection();
  bilingualInventory(store);
  const all = courseLessons('sv');
  for (const { lesson } of all.slice(0, 70))
    walkLesson(store.course, store.course.begin('sv', lesson.id), () => false, true);
  store.wordMatch.start('sv', { source: 'learned', size: 10 });
  const unrelatedTables = [...cardsTables, 'contextual_review', 'word_match', 'study_time'];
  const unrelated = inventory(db, unrelatedTables);
  const foundations = store.course.foundationsEvidence('sv');
  expect(foundations).toHaveLength(8);
  expect(store.course.extensionComplete('sv')).toBe(false);
  expect(store.course.extensionEvidence('sv')).toEqual([]);

  const restore = async (revision?: number) => {
    const attempt = store.course.current('sv');
    const tables = [...unrelatedTables, ...courseTables];
    const before = inventory(db, tables);
    const backup = await createBackup(prefs());
    if (backup.header.version !== 5) throw Error('Expected backup envelope v5');
    expect(backup.header).toMatchObject({ databaseVersion: 10, courseRevisions: { sv: packageRevision('sv') } });
    let candidate = (await pick(backup.file.uri))!;
    if (revision !== undefined) {
      const wrapped = await packageSnapshot(candidate.db, {
        ...backup.header, courseRevisions: { fi: 9, sv: revision },
      });
      candidate = (await pick(wrapped.file.uri))!;
      expect(candidate.courseRevisionChanged).toBe(true);
    }
    await freshTarget(null);
    await restoreBackup(candidate, prefs());
    ({ db, store } = await learningConnection());
    expect(inventory(db, tables)).toEqual(before);
    expect(store.course.current('sv')).toEqual(attempt);
    return store.course.current('sv')!;
  };

  const lastDirection = all[70].lesson;
  const draftDirection = walkLesson(store.course, store.course.begin('sv', lastDirection.id),
    (a) => a.checkpoint.variant === 'directions-primary' && a.checkpoint.child === 2);
  store.course.draft(draftDirection, 'Jag kommer 18.');
  const historical = await restore(12);
  expect(historical.checkpoint.draft).toBe('Jag kommer 18.');
  walkLesson(store.course, historical);

  const lastNotice = unitLessons('sv', 'unit.public-notices').at(-1)!.lesson;
  for (const { lesson } of unitLessons('sv', 'unit.public-notices').slice(0, -1)) {
    expect(store.course.recommended('sv').lesson.id).toBe(lesson.id);
    walkLesson(store.course, store.course.begin('sv', lesson.id));
  }
  const current = () => store.course.current('sv')!;
  let notice = walkLesson(store.course, store.course.begin('sv', lastNotice.id),
    ({ checkpoint }) => checkpoint.variant === 'notice-primary');
  store.course.act(notice, { type: 'submit', raw: 'b' });
  notice = await restore();
  expect(notice.checkpoint.pending).toBe(true);
  expect(store.course.freshCheckpoint(walkLesson(store.course, notice))).toBe(false);
  const altNotice = store.course.begin('sv', lastNotice.id, { practice: true });
  expect(altNotice.checkpoint.variant).toBe('notice-parallel');
  expect(store.course.freshCheckpoint(walkLesson(store.course, altNotice))).toBe(true);

  for (const { lesson } of unitLessons('sv', 'unit.keeping-in-touch').slice(0, -1)) {
    expect(store.course.recommended('sv').lesson.id).toBe(lesson.id);
    walkLesson(store.course, store.course.begin('sv', lesson.id));
  }
  const exit = unitLessons('sv', 'unit.keeping-in-touch').at(-1)!.lesson;
  const exAt = ({ checkpoint: cp }: ReturnType<typeof current>) => exerciseAt(exit, cp.stepId, cp.child, cp.variant);
  const at = (suffix: string) => (attempt: ReturnType<typeof current>) =>
    exAt(attempt)?.id.endsWith('.exit-primary-' + suffix) === true;
  let live = walkLesson(store.course, store.course.begin('sv', exit.id), at('visit-select'));
  expect(live.checkpoint.acknowledged).toContain(extensionExit.opener);
  expect(live.checkpoint.variant).toBe('extension-primary');
  store.course.act(live, { type: 'submit', raw: 'b' });
  live = walkLesson(store.course, current(), at('service'));
  expect(live.checkpoint.acknowledged).toContain(extensionExit.stations[0]);
  store.course.act(live, { type: 'submit', raw: 'b' });
  store.course.act(current(), { type: 'continue' });
  live = current();
  expect(at('meeting-question')(live)).toBe(true);
  const questionId = exAt(live)!.id;
  expect(live.checkpoint.disclosed).not.toContain(questionId);
  store.course.draft(live, 'Var ska vi');
  live = await restore();
  expect(live.checkpoint.draft).toBe('Var ska vi');
  store.course.act(live, { type: 'submit', raw: null });
  live = await restore();
  expect(live.checkpoint.pending).toBe(true);
  expect(live.checkpoint.disclosed).not.toContain(questionId);
  expect(live.checkpoint.acknowledged).not.toContain(extensionExit.stations[1]);
  store.course.act(live, { type: 'continue' });
  expect(current().checkpoint.disclosed).toContain(questionId);
  expect(store.course.act(current(), { type: 'submit', raw: 'a' }))
    .toMatchObject({ assisted: false, modality: 'written_recognition' });
  expect(at('meeting-read')(current())).toBe(true);
  expect(current().checkpoint.stepId).toBe(extensionExit.stations[1]);
  expect(store.course.extensionComplete('sv')).toBe(false);
  store.course.act(current(), { type: 'continue' });
  live = current();
  expect(at('booking-update')(live)).toBe(true);
  expect(live.checkpoint.acknowledged).toContain(extensionExit.stations[1]);
  store.course.draft(live, 'Platsen är bokad.\nVi ses');
  live = await restore();
  expect(live.checkpoint.draft).toBe('Platsen är bokad.\nVi ses');
  expect(store.course.act(live, { type: 'submit', raw: 'Platsen är bokad.\nVi ses vid hållplatsen 13:45.' }))
    .toMatchObject({ assisted: false, dimensions: { Booking: 'demonstrated', Place: 'demonstrated', Time: 'demonstrated' } });
  store.course.act(current(), { type: 'continue' });
  store.course.act(current(), { type: 'submit', raw: exAt(current())!.accepted[0] });
  const finalFeedback = await restore();
  expect(finalFeedback.checkpoint.pending).toBe(true);
  expect(store.course.extensionComplete('sv')).toBe(false);
  store.course.act(finalFeedback, { type: 'continue' });
  expect(store.course.extensionComplete('sv')).toBe(true);
  expect(store.course.extensionComplete('fi')).toBe(false);
  expect(store.course.completed('sv').size).toBe(80);
  expect(store.course.completed('fi').size).toBe(0);
  expect(store.course.foundationsEvidence('sv')).toEqual(foundations);
  const proof = store.course.extensionEvidence('sv');
  expect(proof.map(({ label }) => label)).toEqual([
    'Worth revisiting', 'Understood in writing', 'With support', 'Worth revisiting', 'With support',
    'Understood in writing', 'Communicated independently in writing', 'Communicated independently in writing',
    'Communicated independently in writing', 'Communicated independently in writing',
  ]);
  const completion = inventory(db, ['course_completions']);
  const submissionCount = store.course.responses('sv').length;
  for (const stationId of [extensionExit.opener, ...extensionExit.stations]) {
    const alternate = store.course.begin('sv', exit.id, { stationId });
    expect(alternate.checkpoint.variant).toBe('extension-parallel');
    expect(alternate.checkpoint.stepId).toBe(stationId);
    expect(walkLesson(store.course, alternate).checkpoint.acknowledged).toEqual([stationId]);
    expect(store.course.extensionEvidence('sv')).toEqual(proof);
  }
  const practice = store.course.begin('sv', exit.id, { stationId: extensionExit.stations[2] });
  expect(practice.checkpoint.variant).toBe('extension-primary');
  const restoredPractice = await restore();
  expect(walkLesson(store.course, restoredPractice, () => false, true).status).toBe('completed');
  expect(store.course.responses('sv').length).toBeGreaterThan(submissionCount);
  expect(inventory(db, ['course_completions'])).toEqual(completion);
  expect(inventory(db, unrelatedTables)).toEqual(unrelated);
  expect(store.wordMatch.pool('sv', { source: 'unit', unitId: 'unit.keeping-in-touch' }).length).toBeGreaterThan(3);
  expect(store.course.encountered('sv')).toContain('sv-lank-51711983');
}, 45_000);

it('restores a pre-A2 backup into Unit 17 and a pending restaurant checkpoint', async () => {
  let { db, store } = await learningConnection();
  bilingualInventory(store);
  const all = courseLessons('sv');
  const firstA2 = all.findIndex((u) => u.stageId === 'stage.a2-confidence');
  for (const { lesson } of all.slice(0, firstA2)) walkLesson(store.course, store.course.begin('sv', lesson.id));
  store.wordMatch.start('sv', { source: 'learned', size: 10 });
  const unrelatedTables = [...cardsTables, 'contextual_review', 'word_match', 'study_time'];
  const unrelated = inventory(db, unrelatedTables);
  const foundation = store.course.foundationsEvidence('sv');
  const extension = store.course.extensionEvidence('sv');
  const tableNames = [...unrelatedTables, ...courseTables];
  const before = inventory(db, tableNames);

  const current = await createBackup(prefs());
  if (current.header.version !== 5) throw Error('Expected backup envelope v5');
  const snapshot = (await pick(current.file.uri))!;
  const old = await packageSnapshot(snapshot.db, { ...current.header, courseRevisions: { fi: 9, sv: 13 } });
  const candidate = (await pick(old.file.uri))!;
  expect(candidate.courseRevisionChanged).toBe(true);
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  ({ db, store } = await learningConnection());
  expect(inventory(db, tableNames)).toEqual(before);
  expect(store.course.recommended('sv').lesson.id).toBe('lesson.food-preferences.read-the-meal-plan');
  expect(store.course.foundationsEvidence('sv')).toEqual(foundation);
  expect(store.course.extensionEvidence('sv')).toEqual(extension);

  const last = unitLessons('sv', 'unit.restaurant-requests').at(-1)!;
  for (const { lesson } of all.slice(firstA2, all.indexOf(last))) walkLesson(store.course, store.course.begin('sv', lesson.id));
  const { lesson } = last;
  const question = walkLesson(store.course, store.course.begin('sv', lesson.id),
    (a) => a.checkpoint.variant === 'restaurant-primary');
  store.course.act(question, { type: 'submit', raw: 'Innehåller soppan fisk?' });
  const pending = store.course.current('sv', lesson.id)!;
  expect(pending.checkpoint).toMatchObject({ child: 0, pending: true, disclosed: [] });
  const beforePending = inventory(db, tableNames);
  const newer = (await pick((await createBackup(prefs())).file.uri))!;
  expect(newer.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { sv: packageRevision('sv') } });
  await freshTarget(null);
  await restoreBackup(newer, prefs());
  ({ db, store } = await learningConnection());
  expect(inventory(db, tableNames)).toEqual(beforePending);
  expect(store.course.current('sv', lesson.id)).toEqual(pending);
  store.course.act(pending, { type: 'continue' });
  const { stepId, child, variant } = store.course.current('sv', lesson.id)!.checkpoint;
  expect(exerciseAt(lesson, stepId, child, variant)?.stimulus).toBe('Soppan innehåller fisk. Riset är utan fisk.');
  expect(inventory(db, unrelatedTables)).toEqual(unrelated);
}, 20_000);

it('restores a revision-14 A2 course and a later self-assessed handover response', async () => {
  let { db, store } = await learningConnection();
  bilingualInventory(store);
  const all = courseLessons('sv');
  const firstWork = unitLessons('sv', 'unit.working-day')[0];
  const handover = unitLessons('sv', 'unit.work-history').at(-1)!;
  for (const { lesson } of all.slice(0, all.indexOf(firstWork)))
    walkLesson(store.course, store.course.begin('sv', lesson.id));
  store.wordMatch.start('sv', { source: 'learned', size: 10 });
  const unrelated = [...cardsTables, 'contextual_review', 'word_match', 'study_time'];
  const expected = inventory(db, unrelated);
  const historicalA1 = store.course.extensionEvidence('sv');
  const historical = await createBackup(prefs());
  if (historical.header.version !== 5) throw Error('Expected backup envelope v5');
  const snapshot = (await pick(historical.file.uri))!;
  const old = await packageSnapshot(snapshot.db, {
    ...historical.header, courseRevisions: { fi: 9, sv: 14 },
  });
  const candidate = (await pick(old.file.uri))!;
  expect(candidate.courseRevisionChanged).toBe(true);
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  ({ db, store } = await learningConnection());
  expect(store.course.recommended('sv').lesson.id).toBe(firstWork.lesson.id);
  for (const { lesson } of all.slice(all.indexOf(firstWork), all.indexOf(handover)))
    walkLesson(store.course, store.course.begin('sv', lesson.id));

  const { lesson } = handover;
  const draft = 'Ada lämnade två nycklar på onsdagen. Vi har inte skickat rapporten ännu.\nJag ska åka till butiken i morgon.';
  let a = walkLesson(store.course, store.course.begin('sv', lesson.id),
    ({ checkpoint }) => checkpoint.stepId.endsWith('handover-own-message'));
  store.course.draft(a, draft);
  a = store.course.current('sv', lesson.id)!;
  expect(store.course.act(a, { type: 'submit', raw: draft }))
    .toMatchObject({ classification: 'unresolved', observations: [], canRetry: false });
  a = store.course.current('sv', lesson.id)!;
  const allTables = [...unrelated, ...courseTables];
  const before = inventory(db, allTables);
  const current = (await pick((await createBackup(prefs())).file.uri))!;
  expect(current.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { sv: 17 } });
  await freshTarget(null);
  await restoreBackup(current, prefs());
  ({ db, store } = await learningConnection());
  expect(inventory(db, allTables)).toEqual(before);
  expect(store.course.current('sv', lesson.id)).toEqual(a);
  expect(store.course.latest(a, 'ex.work-history.handover-own-message')).toMatchObject({ raw: draft });
  expect(walkLesson(store.course, a).status).toBe('completed');
  expect(inventory(db, unrelated)).toEqual(expected);
  expect(store.course.extensionEvidence('sv')).toEqual(historicalA1);
}, 20_000);

it('restores multilingual invitation work with the reply still withheld', async () => {
  let { db, store } = await learningConnection();
  bilingualInventory(store);
  const learnerTables = [...cardsTables, ...courseTables, 'contextual_review', 'word_match', 'study_time'];
  const all = courseLessons('sv');
  const final = unitLessons('sv', 'unit.invitation-replies').at(-1)!;
  for (const { lesson } of all.slice(0, all.indexOf(final))) walkLesson(store.course, store.course.begin('sv', lesson.id));
  const { lesson } = final;
  const attempt = walkLesson(store.course, store.course.begin('sv', lesson.id),
    ({ checkpoint }) => checkpoint.variant === 'invite-primary');
  const prompt = exerciseAt(lesson, attempt.checkpoint.stepId, 0, attempt.checkpoint.variant)!;
  const raw = 'Jag kan inte klockan ett eftersom jag arbetar då.\nPassar klockan fem?';
  store.course.draft(attempt, raw);
  store.course.act(store.course.current('sv', lesson.id)!, { type: 'submit', raw });
  const pending = store.course.current('sv', lesson.id)!;
  expect(pending.checkpoint).toMatchObject({ variant: 'invite-primary', child: 0, pending: true });
  const state = inventory(db, learnerTables);
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'dark', appLocale: 'fi', translationLanguage: 'en',
  }));
  const taken = (await pick((await createBackup(prefs())).file.uri))!;
  expect(taken.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { sv: 17 },
    preferences: { appLocale: 'fi', translationLanguage: 'en' } });
  await freshTarget(null);
  await restoreBackup(taken, prefs());
  ({ db, store } = await learningConnection());
  expect(inventory(db, learnerTables)).toEqual(state);
  expect(store.course.current('sv', lesson.id)).toEqual(pending);
  expect(store.course.latest(pending, prompt.id)?.raw).toBe(raw);
  store.course.act(pending, { type: 'continue' });
  const { checkpoint } = store.course.current('sv', lesson.id)!;
  expect(exerciseAt(lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant)?.stimulus)
    .toBe('Ja, 17.00 passar. Kan du ta med bröd?');
}, 30_000);

it('round-trips an A2 exit with a pending inquiry and keeps the original locale-independent route', async () => {
  let { db, store } = await learningConnection();
  bilingualInventory(store);
  const learnerTables = [...cardsTables, ...courseTables, 'contextual_review', 'word_match', 'study_time'];
  const all = courseLessons('sv');
  for (const { lesson } of all.slice(0, -1)) walkLesson(store.course, store.course.begin('sv', lesson.id));
  const { lesson } = all.at(-1)!;
  const inquiry = walkLesson(store.course, store.course.begin('sv', lesson.id),
    ({ checkpoint }) => checkpoint.stepId.endsWith('.confidence-inquiry') && checkpoint.child === 1);
  const raw = 'När ses vi?';
  store.course.draft(inquiry, raw);
  store.course.act(store.course.current('sv', lesson.id)!, { type: 'submit', raw });
  const pending = store.course.current('sv', lesson.id)!;
  const before = inventory(db, learnerTables);
  const reports = [store.course.foundationsEvidence('sv'), store.course.extensionEvidence('sv')];
  await AsyncStorage.setItem(preferencesKey, JSON.stringify({
    schemaVersion: 1, activeLearningLanguage: 'sv', appearance: 'dark', appLocale: 'fi', translationLanguage: 'en',
  }));
  const taken = (await pick((await createBackup(prefs())).file.uri))!;
  expect(taken.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { sv: 17 },
    preferences: { appLocale: 'fi', translationLanguage: 'en' } });
  await freshTarget(null);
  await restoreBackup(taken, prefs());
  ({ db, store } = await learningConnection());
  expect(inventory(db, learnerTables)).toEqual(before);
  expect(store.course.current('sv', lesson.id)).toEqual(pending);
  expect([store.course.foundationsEvidence('sv'), store.course.extensionEvidence('sv')]).toEqual(reports);
  expect(store.course.confidenceComplete('sv')).toBe(false);
  store.course.act(pending, { type: 'continue' });
  const restored = store.course.current('sv', lesson.id)!;
  const { checkpoint } = restored;
  expect(checkpoint.variant).toBe('a2-confidence-primary');
  expect(exerciseAt(lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant)?.stimulus)
    .toBe('Vi ses i rum 2 klockan 17.10, inte 15.45.');
  expect(walkLesson(store.course, restored).status).toBe('completed');
  expect(store.course.confidenceComplete('sv')).toBe(true);
}, 30_000);

it('loads a v8 envelope with historical English Cards and round-trips a v9 frozen counterpart', async () => {
  const language = 'fi';
  const word = 'vocab.olla';
  let { db, store } = await learningConnection();
  store.enrol(language, [word]);
  store.start(language, { kind: 'word', id: word }, 'production', [word], undefined, 'sv');
  let session = store.current(language)!;
  let card = store.cards(session.id)[0];
  const snapshot = store.flashcardSnapshot(session.id, card);
  expect(snapshot?.locale).toBe('sv');
  const current = await createBackup(prefs());
  expect(current.header).toMatchObject({ version: 5, databaseVersion: 10 });
  const selected = (await pick(current.file.uri))!;
  await freshTarget(null);
  await restoreBackup(selected, prefs());
  ({ db, store } = await learningConnection());
  expect(store.flashcardSnapshot(session.id, card)).toEqual(snapshot);
  const old = (await pick(current.file.uri))!;
  const historical = testDatabase(fileURLToPath(old.db.uri));
  historical.execSync('DROP TABLE grammar_sessions; DROP TABLE flashcard_snapshots; PRAGMA user_version=8');
  historical.closeSync();
  if (current.header.version !== 5) throw Error('Expected backup envelope 5');
  const repacked = await packageSnapshot(old.db, { ...current.header, databaseVersion: 8 });
  const selectedOld = (await pick(repacked.file.uri))!;
  expect(selectedOld.header.databaseVersion).toBe(8);
  await freshTarget(null);
  await restoreBackup(selectedOld, prefs());
  ({ db, store } = await learningConnection());
  expect(db.getAllSync('PRAGMA user_version')).toEqual([{ user_version: 10 }]);
  session = store.current(language)!;
  card = store.cards(session.id)[0];
  expect(card.wordId).toBe(word);
  expect(store.flashcardSnapshot(session.id, card)).toBeUndefined();
}, 30_000);

it('round-trips an active Finnish attempt using the frozen Swedish counterpart', async () => {
  let { db, store } = await learningConnection();
  bilingualInventory(store);
  const [opening, next] = courseLessons('fi');
  walkLesson(store.course, store.course.begin('fi', opening.lesson.id));
  const attempt = walkLesson(store.course, store.course.begin('fi', next.lesson.id, { counterpart: 'sv' }),
    ({ checkpoint }) => exerciseAt(next.lesson, checkpoint.stepId, checkpoint.child)?.id === 'ex.hello.i-am-you-are.introduce-aino');
  store.course.draft(attempt, 'Olen');
  const before = inventory(db, [...cardsTables, ...courseTables, 'contextual_review', 'word_match', 'study_time']);
  const backup = await createBackup(prefs());
  expect(backup.header).toMatchObject({ version: 5, databaseVersion: 10 });
  const selected = (await pick(backup.file.uri))!;
  await freshTarget(null);
  await restoreBackup(selected, prefs());
  ({ db, store } = await learningConnection());
  expect(inventory(db, [...cardsTables, ...courseTables, 'contextual_review', 'word_match', 'study_time'])).toEqual(before);
  const resumed = store.course.begin('fi', next.lesson.id, { counterpart: 'en' });
  expect(resumed.checkpoint).toMatchObject({ draft: 'Olen', foundationsCounterpart: 'finnish-a1-sv-v1' });
}, 30_000);

it('round-trips an active Finnish Extension checkpoint with its original Swedish cue marker', async () => {
  const { db, store } = await learningConnection();
  const { course } = store;
  bilingualInventory(store);
  const target = 'lesson.fi-ext-verbs.arrange-a-task';
  for (const { lesson } of courseLessons('fi')) {
    if (lesson.id === target) break;
    walkLesson(course, course.begin('fi', lesson.id));
  }
  const attempt = walkLesson(course, course.begin('fi', target, { counterpart: 'sv' }), ({ checkpoint }) =>
    checkpoint.variant === 'fi-verbs-primary' && checkpoint.child === 1);
  course.draft(attempt, 'Voin auttaa');
  const current = course.current('fi', target)!;
  const before = inventory(db, [...cardsTables, ...courseTables]);
  const backup = await createBackup(prefs());
  expect(backup.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { fi: packageRevision('fi') } });
  const candidate = (await pick(backup.file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const restored = await learningConnection();
  expect(inventory(restored.db, [...cardsTables, ...courseTables])).toEqual(before);
  const recovered = restored.store.course.begin('fi', target, { counterpart: 'en' });
  expect(recovered).toEqual(current);
  expect(recovered.checkpoint).toMatchObject({
    variant: 'fi-verbs-primary',
    foundationsCounterpart: 'finnish-extension-sv-v1',
    draft: 'Voin auttaa',
  });
}, 45_000);

it('round-trips the Finnish Extension inquiry without exposing its reply or advancing the first sitting', async () => {
  const { db, store: { course } } = await learningConnection();
  const exit = 'lesson.fi-ext-arrangements.complete-an-everyday-arrangement';
  for (const { lesson } of courseLessons('fi')) {
    if (lesson.id === exit) break;
    walkLesson(course, course.begin('fi', lesson.id));
  }
  const attempt = walkLesson(course, course.begin('fi', exit, { counterpart: 'sv' }), ({ checkpoint }) =>
    checkpoint.stepId === 'step.fi-ext-arrangements.exit.ask' && checkpoint.child === 0);
  course.act(attempt, { type: 'submit', raw: 'Missä tavataan?' });
  const pending = course.current('fi', exit)!;
  const before = inventory(db, courseTables);
  const output = await createBackup(prefs());
  expect(output.header).toMatchObject({ version: 5, databaseVersion: 10, courseRevisions: { fi: 13 } });
  const candidate = (await pick(output.file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());

  const restored = await learningConnection();
  expect(inventory(restored.db, courseTables)).toEqual(before);
  const active = restored.store.course.begin('fi', exit, { counterpart: 'en' });
  expect(active).toEqual(pending);
  expect(active.checkpoint).toMatchObject({ pending: true, disclosed: [], foundationsCounterpart: 'finnish-extension-sv-v1' });
  const lesson = courseLessons('fi').at(-1)!.lesson;
  expect(exerciseAt(lesson, active.checkpoint.stepId, active.checkpoint.child, active.checkpoint.variant)?.stimulus).toBeNull();
  restored.store.course.act(active, { type: 'continue' });
  const { checkpoint } = restored.store.course.current('fi', exit)!;
  expect(exerciseAt(lesson, checkpoint.stepId, checkpoint.child, checkpoint.variant)?.stimulus).toBe('Odotan oven vieressä.');
  expect(restored.store.course.extensionComplete('fi')).toBe(false);
  expect(restored.store.course.foundationsReport('fi')).toHaveLength(8);
}, 45_000);

it('round-trips completed and interrupted form practice with supported retries alongside course history', async () => {
  const { db, store: { course, grammarReview } } = await learningConnection();
  for (const { lesson } of courseLessons('fi')) {
    walkLesson(course, course.begin('fi', lesson.id));
    if (lesson.id === 'lesson.fi-ext-verbs.ask-and-negate') break;
  }
  const scope = { kind: 'concept', id: 'grammar.fi-ext-verbs.present-negatives' } as const;
  const before = inventory(db, [...cardsTables, ...courseTables]);
  let session = grammarReview.start('fi', scope);
  session = grammarReview.act(session, { type: 'draft', value: 'emme puhumme' });
  session = grammarReview.act(session, { type: 'submit', raw: 'emme puhumme' });
  expect(session.turns[0].receipts[0].outcome.classification).toBe('conflict');
  session = grammarReview.act(session, { type: 'retry' });
  session = grammarReview.act(session, { type: 'help', source: 'reference' });
  session = grammarReview.act(session, { type: 'draft', value: 'emme puhu' });
  session = grammarReview.act(session, { type: 'submit', raw: 'emme puhu' });
  expect(session.turns[0].receipts[1].outcome.modality).toBe('supported_production');
  session = grammarReview.act(session, { type: 'continue' });
  session = grammarReview.act(session, { type: 'draft', value: 'et ole' });
  session = grammarReview.act(session, { type: 'submit', raw: 'et ole' });
  session = grammarReview.act(session, { type: 'continue' });
  expect(session.closedAt).not.toBeNull();
  const receipts = grammarReview.receipts('fi');
  const pending = grammarReview.act(grammarReview.start('fi', scope), { type: 'draft', value: 'emme' });
  const candidate = (await pick((await createBackup(prefs())).file.uri))!;
  await freshTarget(null);
  await restoreBackup(candidate, prefs());
  const restored = await learningConnection();
  expect(inventory(restored.db, [...cardsTables, ...courseTables])).toEqual(before);
  expect(restored.store.grammarReview.current('fi')).toEqual(pending);
  expect(restored.store.grammarReview.receipts('fi')).toEqual(receipts);
}, 45000);

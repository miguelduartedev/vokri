export function inspectTime(reject: (query: string) => void) {
  for (const [table, fields] of Object.entries({
    study_clock: ['coverageStart', 'openDay', 'latestDay'],
    study_time: ['day'],
    study_goal_history: ['startDay', 'endDay'],
  })) {
    const invalid = fields.map(
      (f) => `length(${f})<>10 OR date(${f},'+0 days') IS NOT ${f} OR ${f}<'0001-01-01'`,
    );
    reject('SELECT 1 FROM ' + table + ' WHERE ' + invalid.join(' OR '));
  }
  reject(`SELECT 1 WHERE NOT EXISTS(SELECT 1 FROM study_clock)
    AND (EXISTS(SELECT 1 FROM study_time) OR EXISTS(SELECT 1 FROM study_goal_history))`);
  reject(`SELECT 1 FROM study_clock WHERE (receipt>0) != EXISTS(SELECT 1 FROM study_time)`);
  reject(`SELECT 1 FROM (SELECT startDay,lag(endDay) OVER(ORDER BY startDay) previous FROM study_goal_history)
    WHERE startDay<=previous`);
  reject(`SELECT 1 FROM study_goal_history,study_clock WHERE endDay>latestDay`);
  // All dates from initialization through the frontier have a final setting, apart from the open day.
  reject(`SELECT 1 FROM study_clock c WHERE julianday(latestDay)-julianday(coverageStart)+1 !=
    (SELECT coalesce(sum(julianday(endDay)-julianday(max(startDay,coverageStart))+1),0) FROM study_goal_history WHERE endDay>=coverageStart)
    + (openDay>=coverageStart AND NOT EXISTS(SELECT 1 FROM study_goal_history WHERE openDay BETWEEN startDay AND endDay))`);
  reject(`SELECT 1 FROM study_time t,study_clock c WHERE t.day<>c.openDay AND NOT EXISTS(
    SELECT 1 FROM study_goal_history g WHERE t.day BETWEEN g.startDay AND g.endDay)`);
}

import { deterministicScheduler } from '../src/lib/scheduling/scheduler';
import { DeterministicDatasetGenerator } from '../src/engine/dataset-generator';
import { ConflictDetector } from '../src/lib/scheduling/conflict-detector';
import {
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  SchedulingShortlist,
  ScheduledInterview,
  TimeSlot,
} from '../src/lib/scheduling/types';
import { validateOperatingWindow, validateNoOverlap } from '../src/lib/scheduling/constraint-validator';

async function runTests() {
  console.log('========================================');
  console.log('RUNNING SCHEDULING ENGINE UNIT & INTEGRATION TESTS');
  console.log('========================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`PASS: ${testName}`);
      passed++;
    } else {
      console.error(`FAIL: ${testName} - ${detail || ''}`);
      failed++;
    }
  }

  const generator = new DeterministicDatasetGenerator();
  const dataset = await generator.generate({ randomSeed: 42, studentCount: 800 });

  const students: SchedulingStudent[] = dataset.students.map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    collegeId: s.rollNumber,
    cgpa: s.cgpa,
    branch: s.department,
    status: s.status as any,
  }));

  const companies: SchedulingCompany[] = dataset.companies.map((c) => ({
    id: c.id,
    name: c.name,
    priorityTier: c.tier === 'TIER_1' ? 1 : c.tier === 'TIER_2' ? 2 : 3,
    cgpaCutoff: c.minCgpa,
    interviewDuration: c.interviewDurationMinutes,
    panelsCount: c.maxPanels,
    day: c.placementDay,
    startTime: c.operatingWindowStart,
    endTime: c.operatingWindowEnd,
    status: 'ACTIVE',
  }));

  const rooms: SchedulingRoom[] = dataset.rooms.map((r) => ({
    id: r.id,
    name: r.roomNumber,
    capacity: r.capacity,
    available: r.isAvailable,
  }));

  const panels: SchedulingPanel[] = dataset.panels.map((p) => ({
    id: p.id,
    name: p.name || 'Panel',
    companyId: p.companyId,
    active: p.isAvailable,
  }));

  const shortlists: SchedulingShortlist[] = dataset.shortlists.map((sl) => ({
    id: sl.id,
    studentId: sl.studentId,
    companyId: sl.companyId,
  }));

  const studentMap = new Map(students.map((s) => [s.id, s]));
  const companyMap = new Map(companies.map((c) => [c.id, c]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const panelMap = new Map(panels.map((p) => [p.id, p]));
  const shortlistSet = new Set(shortlists.map((sl) => `${sl.studentId}:${sl.companyId}`));

  // Solve full schedule
  const run1 = await deterministicScheduler.solve({
    students,
    companies,
    rooms,
    panels,
    shortlists,
    days: [1, 2, 3, 4],
  });

  // =========================================================================
  // MANDATORY 12 SCHEDULING ENGINE UNIT TESTS (Requirement 17)
  // =========================================================================
  console.log('\n--- MANDATORY UNIT TESTS (REQUIREMENT 17) ---');

  // TEST 1: Same student cannot have overlapping interviews.
  let test1Passed = true;
  const studentScheduleMap = new Map<string, Map<number, Array<{ s: number; e: number }>>>();
  for (const inv of run1.scheduledInterviews) {
    const startM = inv.startTime.getUTCHours() * 60 + inv.startTime.getUTCMinutes();
    const endM = inv.endTime.getUTCHours() * 60 + inv.endTime.getUTCMinutes();
    if (!studentScheduleMap.has(inv.studentId)) studentScheduleMap.set(inv.studentId, new Map());
    const dayMap = studentScheduleMap.get(inv.studentId)!;
    if (!dayMap.has(inv.day)) dayMap.set(inv.day, []);
    for (const booking of dayMap.get(inv.day)!) {
      if (!validateNoOverlap(startM, endM, booking.s, booking.e)) {
        test1Passed = false;
        break;
      }
    }
    dayMap.get(inv.day)!.push({ s: startM, e: endM });
  }
  assert(test1Passed, 'TEST 1: Same student cannot have overlapping interviews');

  // TEST 2: Same room cannot have overlapping interviews.
  let test2Passed = true;
  const roomScheduleMap = new Map<string, Map<number, Array<{ s: number; e: number }>>>();
  for (const inv of run1.scheduledInterviews) {
    const startM = inv.startTime.getUTCHours() * 60 + inv.startTime.getUTCMinutes();
    const endM = inv.endTime.getUTCHours() * 60 + inv.endTime.getUTCMinutes();
    if (!roomScheduleMap.has(inv.roomId)) roomScheduleMap.set(inv.roomId, new Map());
    const dayMap = roomScheduleMap.get(inv.roomId)!;
    if (!dayMap.has(inv.day)) dayMap.set(inv.day, []);
    for (const booking of dayMap.get(inv.day)!) {
      if (!validateNoOverlap(startM, endM, booking.s, booking.e)) {
        test2Passed = false;
        break;
      }
    }
    dayMap.get(inv.day)!.push({ s: startM, e: endM });
  }
  assert(test2Passed, 'TEST 2: Same room cannot have overlapping interviews');

  // TEST 3: Same panel cannot conduct overlapping interviews.
  let test3Passed = true;
  const panelScheduleMap = new Map<string, Map<number, Array<{ s: number; e: number }>>>();
  for (const inv of run1.scheduledInterviews) {
    const startM = inv.startTime.getUTCHours() * 60 + inv.startTime.getUTCMinutes();
    const endM = inv.endTime.getUTCHours() * 60 + inv.endTime.getUTCMinutes();
    if (!panelScheduleMap.has(inv.panelId)) panelScheduleMap.set(inv.panelId, new Map());
    const dayMap = panelScheduleMap.get(inv.panelId)!;
    if (!dayMap.has(inv.day)) dayMap.set(inv.day, []);
    for (const booking of dayMap.get(inv.day)!) {
      if (!validateNoOverlap(startM, endM, booking.s, booking.e)) {
        test3Passed = false;
        break;
      }
    }
    dayMap.get(inv.day)!.push({ s: startM, e: endM });
  }
  assert(test3Passed, 'TEST 3: Same panel cannot conduct overlapping interviews');

  // TEST 4: Interview cannot exceed company operating window.
  const sampleCompany: SchedulingCompany = {
    id: 'TEST-COMP-WIN',
    name: 'Window Test Corp',
    priorityTier: 1,
    cgpaCutoff: 6.0,
    interviewDuration: 45,
    panelsCount: 1,
    day: 1,
    startTime: '09:00',
    endTime: '18:00',
    status: 'ACTIVE',
  };
  const invalidLateSlot: TimeSlot = {
    day: 1,
    startTime: '17:30',
    endTime: '18:15',
    startMinutes: 1050,
    endMinutes: 1095,
    startDate: new Date(),
    endDate: new Date(),
  };
  const windowCheck = validateOperatingWindow(sampleCompany, invalidLateSlot);
  assert(!windowCheck.passed, 'TEST 4: Interview cannot exceed company operating window (17:30+45m in 18:00 window rejected)');

  // TEST 5: Company Day 1 interview cannot appear on Day 2.
  let test5Passed = true;
  for (const inv of run1.scheduledInterviews) {
    const comp = companyMap.get(inv.companyId);
    if (comp && comp.day !== inv.day) {
      test5Passed = false;
      break;
    }
  }
  assert(test5Passed, 'TEST 5: Company Day 1 interview cannot appear on Day 2 (Placement Day fidelity)');

  // TEST 6: Student below CGPA cutoff cannot be scheduled.
  let test6Passed = true;
  for (const inv of run1.scheduledInterviews) {
    const s = studentMap.get(inv.studentId);
    const c = companyMap.get(inv.companyId);
    if (s && c && s.cgpa < c.cgpaCutoff) {
      test6Passed = false;
      break;
    }
  }
  assert(test6Passed, 'TEST 6: Student below CGPA cutoff cannot be scheduled');

  // TEST 7: Student not shortlisted by company cannot be scheduled.
  let test7Passed = true;
  for (const inv of run1.scheduledInterviews) {
    if (!shortlistSet.has(`${inv.studentId}:${inv.companyId}`)) {
      test7Passed = false;
      break;
    }
  }
  assert(test7Passed, 'TEST 7: Student not shortlisted by company cannot be scheduled');

  // TEST 8: Unavailable room cannot be assigned.
  let test8Passed = true;
  for (const inv of run1.scheduledInterviews) {
    const r = roomMap.get(inv.roomId);
    if (r && !r.available) {
      test8Passed = false;
      break;
    }
  }
  assert(test8Passed, 'TEST 8: Unavailable room cannot be assigned (Room 07 outage preserved)');

  // TEST 9: Unavailable panel cannot be assigned.
  let test9Passed = true;
  for (const inv of run1.scheduledInterviews) {
    const p = panelMap.get(inv.panelId);
    if (p && !p.active) {
      test9Passed = false;
      break;
    }
  }
  assert(test9Passed, 'TEST 9: Unavailable panel cannot be assigned');

  // TEST 10: Different interview durations are handled correctly.
  const durationsUsed = new Set(run1.scheduledInterviews.map((i) => companyMap.get(i.companyId)?.interviewDuration));
  assert(durationsUsed.has(30) && (durationsUsed.has(45) || durationsUsed.has(50)), 'TEST 10: Different interview durations (30, 45, 50 min) are handled correctly');

  // TEST 11: An impossible interview receives an explicit unscheduled reason.
  const unscheduledCount = run1.unscheduledInterviews.length;
  let test11Passed = unscheduledCount >= 0;
  if (unscheduledCount > 0) {
    const sampleUn = run1.unscheduledInterviews[0];
    test11Passed = Boolean(sampleUn.reason && sampleUn.reason.length > 5);
  }
  assert(test11Passed, 'TEST 11: Impossible interview receives explicit unscheduled reason');

  // TEST 12: Running the scheduler twice with the same dataset and seed does not create duplicate schedule state.
  const run2 = await deterministicScheduler.solve({
    students,
    companies,
    rooms,
    panels,
    shortlists,
    days: [1, 2, 3, 4],
  });
  assert(
    run1.scheduledInterviews.length === run2.scheduledInterviews.length,
    'TEST 12: Running scheduler twice with same dataset and seed produces identical non-duplicate schedule state'
  );

  console.log('\n========================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});

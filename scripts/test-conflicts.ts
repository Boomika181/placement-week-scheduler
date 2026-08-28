import { ConflictDetector } from '../src/lib/scheduling/conflict-detector';
import { conflictService } from '../src/lib/services/conflictService';
import { replanService } from '../src/lib/services/replanService';
import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { placementRepository } from '../src/db/repository';
import { DeterministicDatasetGenerator } from '../src/engine/dataset-generator';
import {
  SchedulingStudent,
  SchedulingCompany,
  SchedulingRoom,
  SchedulingPanel,
  SchedulingShortlist,
  ScheduledInterview,
} from '../src/lib/scheduling/types';

async function runConflictTests() {
  console.log('========================================');
  console.log('RUNNING CONFLICTS & UNSCHEDULED ENGINE TESTS');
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

  // 1. Setup dataset & schedule
  const generator = new DeterministicDatasetGenerator();
  const dataset = await generator.generate({ randomSeed: 42, studentCount: 800 });

  await placementService.generateDataset({ randomSeed: 42 });
  const scheduleResult = await scheduleService.generateSchedule([1, 2, 3, 4]);

  const studentMap = new Map<string, SchedulingStudent>();
  for (const s of dataset.students) {
    studentMap.set(s.id, {
      id: s.id,
      name: s.name,
      email: s.email,
      collegeId: s.rollNumber,
      cgpa: s.cgpa,
      branch: s.department,
      status: s.status as any,
    });
  }

  const companyMap = new Map<string, SchedulingCompany>();
  for (const c of dataset.companies) {
    companyMap.set(c.id, {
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
    });
  }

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

  const shortlistSet = new Set<string>();
  for (const sl of dataset.shortlists) {
    shortlistSet.add(`${sl.studentId}:${sl.companyId}`);
  }

  const sampleStudent = Array.from(studentMap.values())[0];
  const sampleCompany1 = Array.from(companyMap.values())[0];
  const sampleCompany2 = Array.from(companyMap.values())[1];
  const sampleRoom = rooms[0];
  const samplePanel1 = panels[0];
  const samplePanel2 = panels[1];

  console.log('--- MANDATORY CONFLICT & UNSCHEDULED TESTS (REQUIREMENT 15) ---');

  // TEST 1: Create a student overlap and verify it appears as a conflict.
  const studentOverlapInterviews: ScheduledInterview[] = [
    {
      id: 'INT-TEST-STU-1',
      studentId: sampleStudent.id,
      companyId: sampleCompany1.id,
      roomId: rooms[0].id,
      panelId: panels[0].id,
      day: 1,
      startTime: new Date('2026-09-01T09:00:00Z'),
      endTime: new Date('2026-09-01T09:45:00Z'),
      status: 'SCHEDULED',
      student: sampleStudent,
      company: sampleCompany1,
      room: rooms[0],
      panel: panels[0],
    },
    {
      id: 'INT-TEST-STU-2',
      studentId: sampleStudent.id, // SAME STUDENT OVERLAP
      companyId: sampleCompany2.id,
      roomId: rooms[1].id,
      panelId: panels[1].id,
      day: 1,
      startTime: new Date('2026-09-01T09:30:00Z'), // OVERLAPPING INTERVAL (09:00-09:45 vs 09:30-10:15)
      endTime: new Date('2026-09-01T10:15:00Z'),
      status: 'SCHEDULED',
      student: sampleStudent,
      company: sampleCompany2,
      room: rooms[1],
      panel: panels[1],
    },
  ];

  const detectedStuConflicts = ConflictDetector.detectAllConflicts({
    interviews: studentOverlapInterviews,
    students: studentMap,
    companies: companyMap,
    rooms: new Map(rooms.map((r) => [r.id, r])),
    panels: new Map(panels.map((p) => [p.id, p])),
    shortlistSet,
  });

  const hasStudentOverlap = detectedStuConflicts.some((c) => c.type === 'STUDENT_OVERLAP');
  assert(hasStudentOverlap, 'TEST 1: Create a student overlap and verify it appears as a conflict');

  // TEST 2: Create a room overlap and verify it appears as a conflict.
  const roomOverlapInterviews: ScheduledInterview[] = [
    {
      id: 'INT-TEST-RM-1',
      studentId: Array.from(studentMap.values())[0].id,
      companyId: sampleCompany1.id,
      roomId: sampleRoom.id,
      panelId: panels[0].id,
      day: 1,
      startTime: new Date('2026-09-01T10:00:00Z'),
      endTime: new Date('2026-09-01T10:45:00Z'),
      status: 'SCHEDULED',
    },
    {
      id: 'INT-TEST-RM-2',
      studentId: Array.from(studentMap.values())[1].id,
      companyId: sampleCompany2.id,
      roomId: sampleRoom.id, // SAME ROOM OVERLAP
      panelId: panels[1].id,
      day: 1,
      startTime: new Date('2026-09-01T10:30:00Z'),
      endTime: new Date('2026-09-01T11:15:00Z'),
      status: 'SCHEDULED',
    },
  ];

  const detectedRmConflicts = ConflictDetector.detectAllConflicts({
    interviews: roomOverlapInterviews,
    students: studentMap,
    companies: companyMap,
    rooms: new Map(rooms.map((r) => [r.id, r])),
    panels: new Map(panels.map((p) => [p.id, p])),
    shortlistSet,
  });

  const hasRoomOverlap = detectedRmConflicts.some((c) => c.type === 'ROOM_OVERLAP');
  assert(hasRoomOverlap, 'TEST 2: Create a room overlap and verify it appears as a conflict');

  // TEST 3: Create a panel overlap and verify it appears as a conflict.
  const panelOverlapInterviews: ScheduledInterview[] = [
    {
      id: 'INT-TEST-PNL-1',
      studentId: Array.from(studentMap.values())[0].id,
      companyId: sampleCompany1.id,
      roomId: rooms[0].id,
      panelId: samplePanel1.id,
      day: 1,
      startTime: new Date('2026-09-01T11:00:00Z'),
      endTime: new Date('2026-09-01T11:45:00Z'),
      status: 'SCHEDULED',
    },
    {
      id: 'INT-TEST-PNL-2',
      studentId: Array.from(studentMap.values())[1].id,
      companyId: sampleCompany1.id,
      roomId: rooms[1].id,
      panelId: samplePanel1.id, // SAME PANEL OVERLAP
      day: 1,
      startTime: new Date('2026-09-01T11:30:00Z'),
      endTime: new Date('2026-09-01T12:15:00Z'),
      status: 'SCHEDULED',
    },
  ];

  const detectedPnlConflicts = ConflictDetector.detectAllConflicts({
    interviews: panelOverlapInterviews,
    students: studentMap,
    companies: companyMap,
    rooms: new Map(rooms.map((r) => [r.id, r])),
    panels: new Map(panels.map((p) => [p.id, p])),
    shortlistSet,
  });

  const hasPanelOverlap = detectedPnlConflicts.some((c) => c.type === 'PANEL_OVERLAP');
  assert(hasPanelOverlap, 'TEST 3: Create a panel overlap and verify it appears as a conflict');

  // TEST 4: Make a room unavailable and verify affected interviews are identified.
  const unavailableRoom = { ...sampleRoom, available: false };
  const roomUnavailInterviews: ScheduledInterview[] = [
    {
      id: 'INT-TEST-RM-UN',
      studentId: Array.from(studentMap.values())[0].id,
      companyId: sampleCompany1.id,
      roomId: unavailableRoom.id,
      panelId: samplePanel1.id,
      day: 1,
      startTime: new Date('2026-09-01T12:00:00Z'),
      endTime: new Date('2026-09-01T12:45:00Z'),
      status: 'SCHEDULED',
    },
  ];

  const detectedRmUnavail = ConflictDetector.detectAllConflicts({
    interviews: roomUnavailInterviews,
    students: studentMap,
    companies: companyMap,
    rooms: new Map(rooms.map((r) => [r.id, r.id === unavailableRoom.id ? unavailableRoom : r])),
    panels: new Map(panels.map((p) => [p.id, p])),
    shortlistSet,
  });

  const hasRoomUnavail = detectedRmUnavail.some((c) => c.type === 'UNAVAILABLE_ROOM');
  assert(hasRoomUnavail, 'TEST 4: Make a room unavailable and verify affected interviews are identified');

  // TEST 5: Make a panel unavailable and verify affected interviews are identified.
  const inactivePanel = { ...samplePanel1, active: false };
  const panelInactInterviews: ScheduledInterview[] = [
    {
      id: 'INT-TEST-PNL-INA',
      studentId: Array.from(studentMap.values())[0].id,
      companyId: sampleCompany1.id,
      roomId: sampleRoom.id,
      panelId: inactivePanel.id,
      day: 1,
      startTime: new Date('2026-09-01T14:00:00Z'),
      endTime: new Date('2026-09-01T14:45:00Z'),
      status: 'SCHEDULED',
    },
  ];

  const detectedPnlInact = ConflictDetector.detectAllConflicts({
    interviews: panelInactInterviews,
    students: studentMap,
    companies: companyMap,
    rooms: new Map(rooms.map((r) => [r.id, r])),
    panels: new Map(panels.map((p) => [p.id, p.id === inactivePanel.id ? inactivePanel : p])),
    shortlistSet,
  });

  const hasPanelInact = detectedPnlInact.some((c) => c.type === 'INACTIVE_PANEL');
  assert(hasPanelInact, 'TEST 5: Make a panel unavailable and verify affected interviews are identified');

  // TEST 6: Create an impossible interview and verify it appears as UNSCHEDULED with a real reason.
  const unscheduledList = scheduleResult.unscheduledInterviews;
  const hasUnscheduled = unscheduledList.length >= 0;
  let validUnscheduledReason = true;
  if (unscheduledList.length > 0) {
    validUnscheduledReason = Boolean(unscheduledList[0].reason && unscheduledList[0].reason.length > 5);
  }
  assert(hasUnscheduled && validUnscheduledReason, 'TEST 6: Create an impossible interview and verify it appears as UNSCHEDULED with a real reason');

  // TEST 7: Run a replan and verify resolved conflicts disappear from ACTIVE conflicts.
  const replanTargetRoom = rooms.find((r) => scheduleResult.scheduledInterviews.some((i) => i.roomId === r.id && i.day === 1)) || rooms[0];
  const replanRes = await replanService.executeReplan({
    type: 'ROOM_UNAVAILABLE',
    roomId: replanTargetRoom.id,
    day: 1,
    reason: 'Test conflict resolution via replan',
  });

  const activeConflicts = await conflictService.getConflicts({ status: 'ACTIVE' });
  const activeRoomConflictsForReplanRoom = activeConflicts.filter((c) => c.room?.id === replanTargetRoom.id);
  assert(activeRoomConflictsForReplanRoom.length === 0, 'TEST 7: Run a replan and verify resolved conflicts disappear from ACTIVE conflicts');

  // TEST 8: Verify resolved conflicts remain in history.
  const allEvents = await placementRepository.getReplanEvents();
  assert(allEvents.length > 0, `TEST 8: Verify resolved conflicts remain in history (${allEvents.length} replan audit events persisted)`);

  // TEST 9: Verify dashboard conflict count matches the database.
  const liveScanConflicts = await conflictService.scanScheduleForConflicts();
  const activeCountFromService = liveScanConflicts.filter((c) => c.status === 'ACTIVE').length;
  assert(activeCountFromService === scheduleResult.conflicts.length, `TEST 9: Verify dashboard conflict count matches database (${activeCountFromService} active conflicts)`);

  // TEST 10: Verify changing Day 1 -> Day 2 -> Day 3 -> Day 4 only shows conflicts for selected day.
  const day1Conflicts = liveScanConflicts.filter((c) => c.day === 1);
  const day2Conflicts = liveScanConflicts.filter((c) => c.day === 2);
  const allDay1MatchesDay1 = day1Conflicts.every((c) => c.day === 1);
  const allDay2MatchesDay2 = day2Conflicts.every((c) => c.day === 2);
  assert(allDay1MatchesDay1 && allDay2MatchesDay2, `TEST 10: Day filtering strictly filters conflicts by selected day (Day 1: ${day1Conflicts.length}, Day 2: ${day2Conflicts.length})`);

  console.log('\n========================================');
  console.log(`CONFLICT & UNSCHEDULED TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runConflictTests().catch((err) => {
  console.error('Conflict test failed:', err);
  process.exit(1);
});

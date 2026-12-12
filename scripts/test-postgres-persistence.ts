import { ChangeType as PrismaChangeType, ReplanEventType as PrismaReplanEventType } from '@prisma/client';
import prisma, { checkDatabaseConnection } from '../src/lib/db';
import { ReplanAuditor } from '../src/lib/replanning/audit';
import {
  mapChangeTypeToPrisma,
  mapReplanEventTypeToPrisma,
} from '../src/lib/replanning/change-type-mapper';
import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { placementRepository } from '../src/db/repository';
import { ChangeType as DomainChangeType, ReplanEventType as DomainReplanEventType } from '../src/types/domain';

async function runPostgresPersistenceTests() {
  console.log('================================================================');
  console.log('POSTGRESQL PERSISTENCE, ENUM MAPPING & TRANSACTION ROLLBACK TESTS');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`PASS: ${testName}`);
      passed++;
    } else {
      console.error(`FAIL: ${testName}${detail ? ` - ${detail}` : ''}`);
      failed++;
    }
  }

  // =========================================================================
  // PART 1: TYPE-SAFE ENUM MAPPING VERIFICATION
  // =========================================================================
  console.log('--- PART 1: ENUM MAPPING VERIFICATION ---');

  assert(
    mapChangeTypeToPrisma('ROOM_SWAP') === PrismaChangeType.MOVED_ROOM,
    'MAP 1: ROOM_SWAP maps to Prisma ChangeType.MOVED_ROOM'
  );
  assert(
    mapChangeTypeToPrisma('TIME_SHIFT') === PrismaChangeType.MOVED_TIME,
    'MAP 2: TIME_SHIFT maps to Prisma ChangeType.MOVED_TIME'
  );
  assert(
    mapChangeTypeToPrisma('PANEL_REASSIGN') === PrismaChangeType.MOVED_PANEL,
    'MAP 3: PANEL_REASSIGN maps to Prisma ChangeType.MOVED_PANEL'
  );
  assert(
    mapChangeTypeToPrisma('CANCELLED') === PrismaChangeType.CANCELLED,
    'MAP 4: CANCELLED maps to Prisma ChangeType.CANCELLED'
  );
  assert(
    mapChangeTypeToPrisma('UNSCHEDULED') === PrismaChangeType.UNSCHEDULED,
    'MAP 5: UNSCHEDULED maps to dedicated Prisma ChangeType.UNSCHEDULED'
  );
  assert(
    mapChangeTypeToPrisma('REASSIGNED') === PrismaChangeType.REASSIGNED,
    'MAP 6: Existing REASSIGNED value is preserved'
  );
  assert(
    mapChangeTypeToPrisma('MOVED_ROOM') === PrismaChangeType.MOVED_ROOM &&
      mapChangeTypeToPrisma('MOVED_TIME') === PrismaChangeType.MOVED_TIME &&
      mapChangeTypeToPrisma('MOVED_PANEL') === PrismaChangeType.MOVED_PANEL,
    'MAP 7: Canonical Prisma ChangeType values pass through intact'
  );

  let rejectedUnchanged = false;
  try {
    mapChangeTypeToPrisma('UNCHANGED');
  } catch {
    rejectedUnchanged = true;
  }
  assert(rejectedUnchanged, 'MAP 8: UNCHANGED is rejected instead of unsafely cast');

  assert(
    mapReplanEventTypeToPrisma('COMPANY_LATE') === PrismaReplanEventType.COMPANY_DELAY &&
      mapReplanEventTypeToPrisma('STUDENT_WITHDRAWN') === PrismaReplanEventType.STUDENT_WITHDRAWAL,
    'MAP 9: Disruption trigger aliases map to canonical Prisma ReplanEventType'
  );

  const unitOnly = process.argv.includes('--unit-only');
  if (unitOnly) {
    console.log('\n[INFO] --unit-only specified; skipping live PostgreSQL persistence assertions.');
    console.log(`\nSUMMARY (UNIT ONLY): ${passed} PASSED, ${failed} FAILED`);
    if (failed > 0) process.exit(1);
    return;
  }

  // =========================================================================
  // PART 2: LIVE POSTGRESQL PERSISTENCE & ATOMIC ROLLBACK TESTS
  // =========================================================================
  console.log('\n--- PART 2: LIVE POSTGRESQL PERSISTENCE & TRANSACTION TESTS ---');

  const isConnected = await checkDatabaseConnection();
  assert(
    isConnected,
    'PG 1: Connected to live PostgreSQL database',
    'DATABASE_URL must point to a reachable PostgreSQL instance for persistence tests'
  );

  if (!isConnected) {
    console.error('\nABORT: Live PostgreSQL connection is required to verify database persistence and rollback.');
    process.exit(1);
  }

  // Seed fresh dataset & schedule in PostgreSQL
  await placementService.generateDataset({ randomSeed: 42 });
  await scheduleService.generateSchedule([1, 2, 3, 4]);

  const interviews = await prisma.interview.findMany({
    where: { status: 'SCHEDULED' },
    orderBy: { id: 'asc' },
    take: 25,
  });
  const rooms = await prisma.room.findMany({ where: { available: true }, orderBy: { id: 'asc' } });
  const panels = await prisma.panel.findMany({ where: { active: true }, orderBy: { id: 'asc' } });

  assert(
    interviews.length >= 6 && rooms.length >= 2,
    `PG 2: Seeded PostgreSQL interviews (${interviews.length} sampled) and rooms (${rooms.length})`
  );

  // Pick distinct interviews for each persistence scenario
  const intRoomSwap = interviews[0];
  const intTimeShift = interviews[1];
  const intCancel = interviews[2];
  const intUnscheduled = interviews[3];
  const intReassigned = interviews[4];
  const intRollback = interviews[5];

  // Find an interview whose company has at least 2 active panels for PANEL_REASSIGN
  const panelsByCompany = new Map<string, typeof panels>();
  for (const p of panels) {
    if (!panelsByCompany.has(p.companyId)) panelsByCompany.set(p.companyId, []);
    panelsByCompany.get(p.companyId)!.push(p);
  }
  const intPanelReassign =
    interviews.slice(6).find((i) => (panelsByCompany.get(i.companyId)?.length || 0) >= 2) ||
    (await prisma.interview.findFirst({
      where: {
        status: 'SCHEDULED',
        id: { notIn: interviews.slice(0, 6).map((i) => i.id) },
        companyId: {
          in: Array.from(panelsByCompany.entries())
            .filter(([, list]) => list.length >= 2)
            .map(([companyId]) => companyId),
        },
      },
    }));

  if (!intPanelReassign) {
    throw new Error('Could not find a scheduled interview with a multi-panel company for PANEL_REASSIGN test');
  }

  const alternateRoom = rooms.find((r) => r.id !== intRoomSwap.roomId)!;
  const alternatePanel = panelsByCompany
    .get(intPanelReassign.companyId)!
    .find((p) => p.id !== intPanelReassign.panelId)!;

  // TEST PG 3: ROOM_SWAP -> MOVED_ROOM
  const roomSwapEventId = `PG-TEST-ROOM-SWAP-${Date.now()}`;
  await ReplanAuditor.persistChanges(roomSwapEventId, 'ROOM_UNAVAILABLE', 'PG test: room swap', [
    {
      interviewId: intRoomSwap.id,
      changeType: 'ROOM_SWAP',
      oldRoomId: intRoomSwap.roomId || undefined,
      newRoomId: alternateRoom.id,
      oldPanelId: intRoomSwap.panelId || undefined,
      newPanelId: intRoomSwap.panelId || undefined,
      oldStartTime: intRoomSwap.startTime,
      newStartTime: intRoomSwap.startTime,
      oldEndTime: intRoomSwap.endTime,
      newEndTime: intRoomSwap.endTime,
      reason: 'Room maintenance swap',
      studentId: intRoomSwap.studentId,
      companyId: intRoomSwap.companyId,
    },
  ]);

  const savedRoomSwap = await prisma.scheduleChange.findFirst({
    where: { replanEventId: roomSwapEventId, interviewId: intRoomSwap.id },
  });
  const updatedRoomSwapInt = await prisma.interview.findUnique({ where: { id: intRoomSwap.id } });
  assert(
    savedRoomSwap?.changeType === PrismaChangeType.MOVED_ROOM &&
      savedRoomSwap.newRoomId === alternateRoom.id &&
      updatedRoomSwapInt?.roomId === alternateRoom.id,
    'PG 3: ROOM_SWAP persists as MOVED_ROOM and updates Interview.roomId in PostgreSQL'
  );

  // TEST PG 4: TIME_SHIFT -> MOVED_TIME
  const timeShiftEventId = `PG-TEST-TIME-SHIFT-${Date.now()}`;
  const shiftedStart = new Date(intTimeShift.startTime.getTime() + 45 * 60 * 1000);
  const shiftedEnd = new Date(intTimeShift.endTime.getTime() + 45 * 60 * 1000);
  await ReplanAuditor.persistChanges(timeShiftEventId, 'COMPANY_DELAY', 'PG test: time shift', [
    {
      interviewId: intTimeShift.id,
      changeType: 'TIME_SHIFT',
      oldRoomId: intTimeShift.roomId || undefined,
      newRoomId: intTimeShift.roomId || undefined,
      oldPanelId: intTimeShift.panelId || undefined,
      newPanelId: intTimeShift.panelId || undefined,
      oldStartTime: intTimeShift.startTime,
      newStartTime: shiftedStart,
      oldEndTime: intTimeShift.endTime,
      newEndTime: shiftedEnd,
      reason: 'Company delayed 45 minutes',
      studentId: intTimeShift.studentId,
      companyId: intTimeShift.companyId,
    },
  ]);

  const savedTimeShift = await prisma.scheduleChange.findFirst({
    where: { replanEventId: timeShiftEventId, interviewId: intTimeShift.id },
  });
  const updatedTimeShiftInt = await prisma.interview.findUnique({ where: { id: intTimeShift.id } });
  assert(
    savedTimeShift?.changeType === PrismaChangeType.MOVED_TIME &&
      savedTimeShift.newStartTime?.getTime() === shiftedStart.getTime() &&
      updatedTimeShiftInt?.startTime.getTime() === shiftedStart.getTime(),
    'PG 4: TIME_SHIFT persists as MOVED_TIME and updates Interview.startTime in PostgreSQL'
  );

  // TEST PG 5: PANEL_REASSIGN -> MOVED_PANEL
  const panelEventId = `PG-TEST-PANEL-${Date.now()}`;
  await ReplanAuditor.persistChanges(panelEventId, 'PANEL_UNAVAILABLE', 'PG test: panel reassignment', [
    {
      interviewId: intPanelReassign.id,
      changeType: 'PANEL_REASSIGN',
      oldRoomId: intPanelReassign.roomId || undefined,
      newRoomId: intPanelReassign.roomId || undefined,
      oldPanelId: intPanelReassign.panelId || undefined,
      newPanelId: alternatePanel.id,
      oldStartTime: intPanelReassign.startTime,
      newStartTime: intPanelReassign.startTime,
      oldEndTime: intPanelReassign.endTime,
      newEndTime: intPanelReassign.endTime,
      reason: 'Panel reassigned after interviewer dropout',
      studentId: intPanelReassign.studentId,
      companyId: intPanelReassign.companyId,
    },
  ]);

  const savedPanelReassign = await prisma.scheduleChange.findFirst({
    where: { replanEventId: panelEventId, interviewId: intPanelReassign.id },
  });
  const updatedPanelInt = await prisma.interview.findUnique({ where: { id: intPanelReassign.id } });
  assert(
    savedPanelReassign?.changeType === PrismaChangeType.MOVED_PANEL &&
      savedPanelReassign.newPanelId === alternatePanel.id &&
      updatedPanelInt?.panelId === alternatePanel.id,
    'PG 5: PANEL_REASSIGN persists as MOVED_PANEL and updates Interview.panelId in PostgreSQL'
  );

  // TEST PG 6: CANCELLED -> CANCELLED
  const cancelEventId = `PG-TEST-CANCEL-${Date.now()}`;
  await ReplanAuditor.persistChanges(cancelEventId, 'STUDENT_WITHDRAWAL', 'PG test: cancellation', [
    {
      interviewId: intCancel.id,
      changeType: 'CANCELLED',
      oldRoomId: intCancel.roomId || undefined,
      oldPanelId: intCancel.panelId || undefined,
      oldStartTime: intCancel.startTime,
      oldEndTime: intCancel.endTime,
      reason: 'Candidate withdrew',
      studentId: intCancel.studentId,
      companyId: intCancel.companyId,
    },
  ]);

  const savedCancel = await prisma.scheduleChange.findFirst({
    where: { replanEventId: cancelEventId, interviewId: intCancel.id },
  });
  const updatedCancelInt = await prisma.interview.findUnique({ where: { id: intCancel.id } });
  assert(
    savedCancel?.changeType === PrismaChangeType.CANCELLED && updatedCancelInt?.status === 'CANCELLED',
    'PG 6: CANCELLED persists as CANCELLED and updates Interview.status to CANCELLED in PostgreSQL'
  );

  // TEST PG 7: UNSCHEDULED -> UNSCHEDULED
  const unschedEventId = `PG-TEST-UNSCHED-${Date.now()}`;
  const unschedReason = 'No feasible alternative slot after room outage';
  await ReplanAuditor.persistChanges(unschedEventId, 'ROOM_UNAVAILABLE', 'PG test: unscheduled outcome', [
    {
      interviewId: intUnscheduled.id,
      changeType: 'UNSCHEDULED',
      oldRoomId: intUnscheduled.roomId || undefined,
      oldPanelId: intUnscheduled.panelId || undefined,
      oldStartTime: intUnscheduled.startTime,
      oldEndTime: intUnscheduled.endTime,
      reason: unschedReason,
      studentId: intUnscheduled.studentId,
      companyId: intUnscheduled.companyId,
    },
  ]);

  const savedUnsched = await prisma.scheduleChange.findFirst({
    where: { replanEventId: unschedEventId, interviewId: intUnscheduled.id },
  });
  const updatedUnschedInt = await prisma.interview.findUnique({ where: { id: intUnscheduled.id } });
  assert(
    savedUnsched?.changeType === PrismaChangeType.UNSCHEDULED &&
      updatedUnschedInt?.unscheduledReason === unschedReason,
    'PG 7: UNSCHEDULED persists as dedicated ChangeType.UNSCHEDULED with Interview.unscheduledReason'
  );

  // TEST PG 8: Existing REASSIGNED behaviour preserved via PrismaPlacementRepository.saveReplanTransaction
  const reassignedEvent = await placementRepository.saveReplanTransaction(
    {
      weekId: intReassigned.weekId,
      type: DomainReplanEventType.MANUAL_REPLAN,
      description: 'PG test: preserve REASSIGNED change type',
      timestamp: new Date(),
      executionTimeMs: 10,
      affectedInterviewsCount: 1,
      frozenInterviewsCount: 0,
      rescheduledCount: 1,
      cancelledCount: 0,
      validated: true,
    },
    [
      {
        interviewId: intReassigned.id,
        changeType: DomainChangeType.REASSIGNED,
        beforeState: {
          interviewId: intReassigned.id,
          studentId: intReassigned.studentId,
          companyId: intReassigned.companyId,
          panelId: intReassigned.panelId,
          roomId: intReassigned.roomId,
          day: intReassigned.day,
          startTime: intReassigned.startTime,
          endTime: intReassigned.endTime,
          status: intReassigned.status as any,
        },
        afterState: {
          interviewId: intReassigned.id,
          studentId: intReassigned.studentId,
          companyId: intReassigned.companyId,
          panelId: intReassigned.panelId,
          roomId: alternateRoom.id,
          day: intReassigned.day,
          startTime: intReassigned.startTime,
          endTime: intReassigned.endTime,
          status: intReassigned.status as any,
        },
        reason: 'Manual resource reassignment',
      },
    ],
    []
  );

  const savedReassigned = await prisma.scheduleChange.findFirst({
    where: { replanEventId: reassignedEvent.id, interviewId: intReassigned.id },
  });
  assert(
    savedReassigned?.changeType === PrismaChangeType.REASSIGNED,
    'PG 8: Existing REASSIGNED ChangeType persists intact via saveReplanTransaction'
  );

  // TEST PG 9: REAL POSTGRESQL TRANSACTION ROLLBACK (ATOMICITY)
  const rollbackEventId = `PG-TEST-ROLLBACK-${Date.now()}`;
  const rollbackTargetRoom = rooms.find((r) => r.id !== intRollback.roomId)!;
  let transactionThrew = false;

  try {
    await ReplanAuditor.persistChanges(rollbackEventId, 'ROOM_UNAVAILABLE', 'PG test: atomic rollback', [
      // First change is valid and would mutate intRollback if transaction were not atomic
      {
        interviewId: intRollback.id,
        changeType: 'ROOM_SWAP',
        oldRoomId: intRollback.roomId || undefined,
        newRoomId: rollbackTargetRoom.id,
        oldPanelId: intRollback.panelId || undefined,
        newPanelId: intRollback.panelId || undefined,
        oldStartTime: intRollback.startTime,
        newStartTime: intRollback.startTime,
        oldEndTime: intRollback.endTime,
        newEndTime: intRollback.endTime,
        reason: 'Valid first change in failing batch',
        studentId: intRollback.studentId,
        companyId: intRollback.companyId,
      },
      // Second change targets a non-existent interview -> triggers Prisma P2025 inside $transaction
      {
        interviewId: 'NON-EXISTENT-INTERVIEW-FOR-ROLLBACK-TEST',
        changeType: 'CANCELLED',
        reason: 'Intentional mid-transaction failure',
        studentId: intRollback.studentId,
        companyId: intRollback.companyId,
      },
    ]);
  } catch {
    transactionThrew = true;
  }

  const rolledBackEvent = await prisma.replanEvent.findUnique({ where: { id: rollbackEventId } });
  const rolledBackChanges = await prisma.scheduleChange.count({ where: { replanEventId: rollbackEventId } });
  const postRollbackInterview = await prisma.interview.findUnique({ where: { id: intRollback.id } });

  assert(transactionThrew, 'PG 9a: Mid-transaction failure rejects the replan persistence promise');
  assert(
    rolledBackEvent === null && rolledBackChanges === 0,
    'PG 9b: Failed transaction leaves 0 ReplanEvent and 0 ScheduleChange rows in PostgreSQL'
  );
  assert(
    postRollbackInterview?.roomId === intRollback.roomId &&
      postRollbackInterview?.panelId === intRollback.panelId &&
      postRollbackInterview?.startTime.getTime() === intRollback.startTime.getTime() &&
      postRollbackInterview?.status === intRollback.status,
    'PG 9c: Failed transaction rolls back prior Interview update cleanly (no partial DB mutations)'
  );

  console.log('\n================================================================');
  console.log(`POSTGRESQL PERSISTENCE TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runPostgresPersistenceTests()
  .catch((err) => {
    console.error('PostgreSQL persistence test failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


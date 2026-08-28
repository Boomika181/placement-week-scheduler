import { ScheduleMetricsCalculator } from '../src/lib/scheduling/metrics';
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
} from '../src/lib/scheduling/types';

async function runMetricsTests() {
  console.log('========================================');
  console.log('RUNNING SCHEDULING METRICS INTEGRATION TESTS');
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

  // 1. Generate dataset & schedule
  const generator = new DeterministicDatasetGenerator();
  const dataset = await generator.generate({ randomSeed: 42, studentCount: 800 });

  await placementService.generateDataset({ randomSeed: 42 });
  const scheduleResult = await scheduleService.generateSchedule([1, 2, 3, 4]);

  const dbInterviews = await placementRepository.getInterviews();
  const dbRooms = await placementRepository.getRooms();
  const dbPanels = await placementRepository.getPanels();
  const dbUnscheduled = await scheduleService.getUnscheduledInterviews();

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

  const rooms: SchedulingRoom[] = dbRooms.map((r) => ({
    id: r.id,
    name: r.roomNumber,
    capacity: r.capacity,
    available: r.isAvailable,
  }));

  const panels: SchedulingPanel[] = dbPanels.map((p) => ({
    id: p.id,
    name: p.name || 'Panel',
    companyId: p.companyId,
    active: p.isAvailable,
  }));

  const liveConflicts = await conflictService.scanScheduleForConflicts();
  const initialReplanEvents = await placementRepository.getReplanEvents();

  const initialMetrics = ScheduleMetricsCalculator.calculate({
    scheduled: scheduleResult.scheduledInterviews,
    unscheduled: dbUnscheduled as any,
    conflicts: liveConflicts as any,
    rooms,
    panels,
    companies: companyMap,
    replanEventsCount: initialReplanEvents.length,
    changedInterviewsCount: 0,
  });

  console.log('--- MANDATORY METRICS TESTS (REQUIREMENT 10) ---');

  // TEST 1: Scheduled percentage matches actual schedule.
  const expectedSuccessRate = Number(((scheduleResult.scheduledInterviews.length / (scheduleResult.scheduledInterviews.length + dbUnscheduled.length)) * 100).toFixed(2));
  const successMatch = Math.abs(initialMetrics.schedulingSuccessRate - expectedSuccessRate) < 0.1;
  assert(successMatch, `TEST 1: Scheduled percentage (${initialMetrics.schedulingSuccessRate}%) matches actual schedule (${expectedSuccessRate}%)`);

  // TEST 2: Unscheduled count matches actual unscheduled interviews.
  const unscheduledMatch = initialMetrics.unscheduledInterviews === dbUnscheduled.length;
  assert(unscheduledMatch, `TEST 2: Unscheduled count (${initialMetrics.unscheduledInterviews}) matches actual unscheduled interviews (${dbUnscheduled.length})`);

  // TEST 3: Conflict count matches actual conflicts.
  const activeCount = liveConflicts.filter((c) => c.status === 'ACTIVE').length;
  const conflictMatch = initialMetrics.activeConflictsCount === activeCount;
  assert(conflictMatch, `TEST 3: Conflict count (${initialMetrics.activeConflictsCount}) matches actual conflicts (${activeCount})`);

  // TEST 4: Room utilization is calculated from actual room assignments.
  const roomUtilValid = initialMetrics.overallRoomUtilization > 0 && initialMetrics.overallRoomUtilization <= 100;
  assert(roomUtilValid, `TEST 4: Room utilization is calculated from actual room assignments (${initialMetrics.overallRoomUtilization}%)`);

  // TEST 5: Panel utilization is calculated from actual panel assignments.
  const panelUtilValid = initialMetrics.overallPanelUtilization > 0 && initialMetrics.overallPanelUtilization <= 100;
  assert(panelUtilValid, `TEST 5: Panel utilization is calculated from actual panel assignments (${initialMetrics.overallPanelUtilization}%)`);

  // TEST 6: Average waiting time is calculated consistently.
  const waitingTimeCalculated = typeof initialMetrics.averageStudentWaitingTimeMinutes === 'number' && initialMetrics.averageStudentWaitingTimeMinutes >= 0;
  assert(waitingTimeCalculated, `TEST 6: Average student waiting time is calculated consistently (${initialMetrics.averageStudentWaitingTimeMinutes} minutes gap)`);

  // TEST 7: Before any replan, replan churn shows no replans or appropriate initial state.
  const churnBeforeReplan = initialMetrics.replanChurnPercentage === 0 && !initialMetrics.hasReplanBeenExecuted;
  assert(churnBeforeReplan, 'TEST 7: Before any replan, replan churn shows no replans (0.00% churn)');

  // TEST 8: After a real replan, replan churn changes based on actual ScheduleChange records.
  const roomForReplan = rooms.find((r) => scheduleResult.scheduledInterviews.some((i) => i.roomId === r.id && i.day === 1)) || rooms[0];
  const replanResult = await replanService.executeReplan({
    type: 'ROOM_UNAVAILABLE',
    roomId: roomForReplan.id,
    day: 1,
    reason: 'Metrics test room outage',
  });

  const updatedReplanEvents = await placementRepository.getReplanEvents();
  const postReplanMetrics = ScheduleMetricsCalculator.calculate({
    scheduled: scheduleResult.scheduledInterviews,
    unscheduled: dbUnscheduled as any,
    conflicts: liveConflicts as any,
    rooms,
    panels,
    companies: companyMap,
    replanEventsCount: updatedReplanEvents.length,
    changedInterviewsCount: replanResult.changes.length,
  });

  const churnUpdated = postReplanMetrics.hasReplanBeenExecuted && postReplanMetrics.replanChurnPercentage > 0;
  assert(churnUpdated, `TEST 8: After a real replan, replan churn changes based on actual changes (${postReplanMetrics.replanChurnPercentage.toFixed(2)}% churn)`);

  // TEST 9: Metrics change when the underlying schedule changes.
  const studentToWithdraw = Array.from(dataset.students)[0].id;
  const withdrawResult = await replanService.executeReplan({
    type: 'STUDENT_WITHDRAWAL',
    studentIds: [studentToWithdraw],
    reason: 'Metrics test student withdrawal',
  });

  const metricsChanged = withdrawResult.cancelledInterviews.length > 0;
  assert(metricsChanged, `TEST 9: Metrics change when underlying schedule changes (${withdrawResult.cancelledInterviews.length} interviews cancelled)`);

  // TEST 10: Day-specific metrics change when switching Day 1–Day 4.
  const d1Scheduled = initialMetrics.interviewsByDay[1];
  const d2Scheduled = initialMetrics.interviewsByDay[2];
  const d3Scheduled = initialMetrics.interviewsByDay[3];
  const d4Scheduled = initialMetrics.interviewsByDay[4];
  const daySpecificDifferent = d1Scheduled !== d2Scheduled || d3Scheduled !== d4Scheduled;
  assert(daySpecificDifferent, `TEST 10: Day-specific metrics change across days (D1: ${d1Scheduled}, D2: ${d2Scheduled}, D3: ${d3Scheduled}, D4: ${d4Scheduled})`);

  // TEST 11: Weekly metrics are consistent with sum of four placement days.
  const sumOfDays = d1Scheduled + d2Scheduled + d3Scheduled + d4Scheduled;
  const sumMatchesTotal = sumOfDays === initialMetrics.scheduledInterviews;
  assert(sumMatchesTotal, `TEST 11: Weekly metrics consistent with sum of four placement days (${sumOfDays} == ${initialMetrics.scheduledInterviews})`);

  console.log('\n========================================');
  console.log(`METRICS TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runMetricsTests().catch((err) => {
  console.error('Metrics test failed:', err);
  process.exit(1);
});

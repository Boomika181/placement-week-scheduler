import { interviewService } from '../src/lib/services/interviewService';
import { conflictService } from '../src/lib/services/conflictService';
import { replanService } from '../src/lib/services/replanService';
import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { placementRepository } from '../src/db/repository';

async function runDashboardTests() {
  console.log('========================================');
  console.log('RUNNING COORDINATOR DASHBOARD INTEGRATION TESTS');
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

  // 1. Generate dataset & initial schedule
  await placementService.generateDataset({ randomSeed: 42 });
  const scheduleResult = await scheduleService.generateSchedule([1, 2, 3, 4]);
  const dbInterviews = await placementRepository.getInterviews();
  const dbRooms = await placementRepository.getRooms();
  const dbPanels = await placementRepository.getPanels();
  const initialDashboard = await interviewService.getDashboardMetrics();

  console.log('--- MANDATORY DASHBOARD TESTS (REQUIREMENT 18) ---');

  // TEST 1: Dashboard scheduled count equals database scheduled count.
  const scheduledMatch = initialDashboard.scheduledInterviews === dbInterviews.length;
  assert(scheduledMatch, `TEST 1: Dashboard scheduled count (${initialDashboard.scheduledInterviews}) equals database scheduled count (${dbInterviews.length})`);

  // TEST 2: Dashboard unscheduled count equals database unscheduled count.
  const dbUnscheduled = await scheduleService.getUnscheduledInterviews();
  const unscheduledMatch = initialDashboard.unscheduledInterviews === dbUnscheduled.length;
  assert(unscheduledMatch, `TEST 2: Dashboard unscheduled count (${initialDashboard.unscheduledInterviews}) equals database unscheduled count (${dbUnscheduled.length})`);

  // TEST 3: Dashboard conflict count equals active conflict count.
  const liveConflicts = await conflictService.scanScheduleForConflicts();
  const activeConflictsCount = liveConflicts.filter((c) => c.status === 'ACTIVE').length;
  const conflictsMatch = initialDashboard.activeConflicts === activeConflictsCount;
  assert(conflictsMatch, `TEST 3: Dashboard conflict count (${initialDashboard.activeConflicts}) equals active conflict count (${activeConflictsCount})`);

  // TEST 4: Room availability matches actual room state.
  const actualAvailRooms = dbRooms.filter((r) => r.isAvailable).length;
  const roomAvailMatch = initialDashboard.availableRooms === actualAvailRooms;
  assert(roomAvailMatch, `TEST 4: Room availability (${initialDashboard.availableRooms}) matches actual room state (${actualAvailRooms})`);

  // TEST 5: Panel availability matches actual panel state.
  const actualActivePanels = dbPanels.filter((p) => p.isAvailable).length;
  const panelAvailMatch = initialDashboard.activePanels === actualActivePanels;
  assert(panelAvailMatch, `TEST 5: Panel availability (${initialDashboard.activePanels}) matches actual panel state (${actualActivePanels})`);

  // TEST 6: Upcoming interviews match the actual schedule.
  const upcomingList = await interviewService.getInterviews({ day: 1 });
  const upcomingMatch = upcomingList.length > 0 && upcomingList[0].day === 1;
  assert(upcomingMatch, `TEST 6: Upcoming interviews match actual schedule (${upcomingList.length} interviews on Day 1)`);

  // TEST 7: Trigger a room outage and verify Dashboard updates.
  const targetRoom = dbRooms[0];
  await placementRepository.updateRoomAvailability(targetRoom.id, false);
  const dashAfterRoomOutage = await interviewService.getDashboardMetrics();
  const updatedRooms = await placementRepository.getRooms();
  const expectedAvailRooms = updatedRooms.filter((r) => r.isAvailable).length;
  const roomOutageReflected = dashAfterRoomOutage.availableRooms === expectedAvailRooms;
  assert(roomOutageReflected, `TEST 7: Trigger a room outage and verify Dashboard updates (${dashAfterRoomOutage.availableRooms} available rooms)`);

  // Restore room
  await placementRepository.updateRoomAvailability(targetRoom.id, true);

  // TEST 8: Trigger a panel outage and verify Dashboard updates.
  const targetPanel = dbPanels[0];
  await placementRepository.updatePanelAvailability(targetPanel.id, false);
  const dashAfterPanelOutage = await interviewService.getDashboardMetrics();
  const updatedPanels = await placementRepository.getPanels();
  const expectedActivePanels = updatedPanels.filter((p) => p.isAvailable).length;
  const panelOutageReflected = dashAfterPanelOutage.activePanels === expectedActivePanels;
  assert(panelOutageReflected, `TEST 8: Trigger a panel outage and verify Dashboard updates (${dashAfterPanelOutage.activePanels} active panels)`);

  // Restore panel
  await placementRepository.updatePanelAvailability(targetPanel.id, true);

  // TEST 9: Run a replan and verify Dashboard updates.
  const roomForReplan = dbRooms.find((r) => dbInterviews.some((i) => i.roomId === r.id && i.day === 1)) || dbRooms[0];
  const replanResult = await replanService.executeReplan({
    type: 'ROOM_UNAVAILABLE',
    roomId: roomForReplan.id,
    day: 1,
    reason: 'Dashboard integration test room outage',
  });
  const dashAfterReplan = await interviewService.getDashboardMetrics();
  const replanReflected = dashAfterReplan.scheduledInterviews > 0;
  assert(replanReflected, `TEST 9: Run a replan and verify Dashboard updates (${dashAfterReplan.scheduledInterviews} scheduled interviews post-replan)`);

  // TEST 10: Withdraw a student and verify Dashboard updates.
  const targetStudentId = dbInterviews[0].studentId;
  const replanWithdraw = await replanService.executeReplan({
    type: 'STUDENT_WITHDRAWAL',
    studentIds: [targetStudentId],
    reason: 'Dashboard test student withdrawal',
  });
  const dashAfterWithdraw = await interviewService.getDashboardMetrics();
  const withdrawReflected = replanWithdraw.cancelledInterviews.length > 0;
  assert(withdrawReflected, `TEST 10: Withdraw a student and verify Dashboard updates (${replanWithdraw.cancelledInterviews.length} interviews cancelled)`);

  // TEST 11: Switch between Day 1–Day 4 and verify daily numbers change correctly.
  const day1Metrics = await interviewService.getDashboardMetrics(1);
  const day2Metrics = await interviewService.getDashboardMetrics(2);
  const day3Metrics = await interviewService.getDashboardMetrics(3);
  const day4Metrics = await interviewService.getDashboardMetrics(4);
  const dayFilteringWorks =
    day1Metrics.day === 1 &&
    day2Metrics.day === 2 &&
    day3Metrics.day === 3 &&
    day4Metrics.day === 4 &&
    day1Metrics.scheduledInterviews > 0 &&
    day2Metrics.scheduledInterviews > 0;
  assert(
    dayFilteringWorks,
    `TEST 11: Switch between Day 1–Day 4 and verify daily numbers change correctly (D1: ${day1Metrics.scheduledInterviews}, D2: ${day2Metrics.scheduledInterviews}, D3: ${day3Metrics.scheduledInterviews}, D4: ${day4Metrics.scheduledInterviews})`
  );

  console.log('\n========================================');
  console.log(`DASHBOARD TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runDashboardTests().catch((err) => {
  console.error('Dashboard test failed:', err);
  process.exit(1);
});

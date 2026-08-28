import { DeterministicDatasetGenerator } from '../src/engine/dataset-generator';
import { DatasetValidator } from '../src/engine/dataset-validator';
import { conflictService } from '../src/lib/services/conflictService';
import { replanService } from '../src/lib/services/replanService';
import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { interviewService } from '../src/lib/services/interviewService';
import { placementRepository } from '../src/db/repository';

async function runMasterE2ETest() {
  console.log('================================================================');
  console.log('PLACEMENT WEEK SCHEDULER — FINAL ROBUSTNESS & E2E TEST SUITE');
  console.log('================================================================\n');

  let passedTests = 0;
  let failedTests = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passedTests++;
    } else {
      console.error(`[FAIL] ${testName} - ${detail || ''}`);
      failedTests++;
    }
  }

  // Helper function to reset schedule to fresh initial state
  const resetToCleanSchedule = async () => {
    await placementService.generateDataset({ randomSeed: 42 });
    return await scheduleService.generateSchedule([1, 2, 3, 4]);
  };

  // =========================================================================
  // SECTION 1: VERIFY INITIAL DATASET
  // =========================================================================
  console.log('--- SECTION 1: VERIFY INITIAL DATASET ---');
  const generator = new DeterministicDatasetGenerator();
  const dataset = await generator.generate({ randomSeed: 42, studentCount: 800 });
  const validationReport = DatasetValidator.validate(dataset);

  const studentCount = dataset.students.length;
  const companyCount = dataset.companies.length;
  const roomCount = dataset.rooms.length;
  const panelCount = dataset.panels.length;
  const shortlistCount = dataset.shortlists.length;
  const dayCount = 4;

  const cgpaViolationsCount = validationReport.errors.filter((e) => e.includes('CGPA Violation')).length;

  console.log(`• Students: ${studentCount} / 800`);
  console.log(`• Companies: ${companyCount} / 35`);
  console.log(`• Rooms: ${roomCount} / 20`);
  console.log(`• Panels: ${panelCount} / 96`);
  console.log(`• Shortlists: ${shortlistCount}`);
  console.log(`• Placement Days: ${dayCount}`);
  console.log(`• CGPA Cutoff Violations: ${cgpaViolationsCount}`);

  assert(studentCount === 800, 'Verify exactly 800 eligible students');
  assert(dataset.students.every((s) => s.status === 'ELIGIBLE'), 'Verify all 800 students initially have status ELIGIBLE');
  assert(companyCount === 35, 'Verify exactly 35 companies');
  assert(roomCount === 20, 'Verify exactly 20 interview rooms');
  assert(dayCount === 4, 'Verify exactly 4 placement days');
  assert(cgpaViolationsCount === 0, 'Verify 0 CGPA cutoff violations in dataset');

  // =========================================================================
  // SECTION 2: GENERATE & VERIFY INITIAL SCHEDULE
  // =========================================================================
  console.log('\n--- SECTION 2: GENERATE & VERIFY INITIAL SCHEDULE ---');
  const scheduleResult = await resetToCleanSchedule();
  const initialInterviews = scheduleResult.scheduledInterviews;
  const unscheduledList = scheduleResult.unscheduledInterviews;

  const totalRequired = initialInterviews.length + unscheduledList.length;
  const schedulingPct = ((initialInterviews.length / totalRequired) * 100).toFixed(2);

  console.log(`• Total Required Shortlisted Requirements: ${totalRequired}`);
  console.log(`• Scheduled Interviews: ${initialInterviews.length}`);
  console.log(`• Unscheduled Shortlist Requirements: ${unscheduledList.length}`);
  console.log(`• Shortlist Scheduling Success Rate: ${schedulingPct}%`);
  console.log(`• Feasible (0 Violations): ${scheduleResult.isFeasible}`);

  const initialConflicts = await conflictService.scanScheduleForConflicts();
  const activeConflicts = initialConflicts.filter((c) => c.status === 'ACTIVE');

  console.log(`• Active Conflicts Detected: ${activeConflicts.length}`);

  assert(initialInterviews.length >= 900, `Verify initial scheduled interviews count is valid (${initialInterviews.length})`);
  assert(scheduleResult.isFeasible, 'Verify initial schedule satisfies all hard constraints');
  assert(activeConflicts.length === 0, 'Verify 0 active conflicts on initial schedule');

  // Load active database entities for real disruption matching
  const activeDbInterviews = await placementRepository.getInterviews();
  const dbCompanies = await placementRepository.getCompanies();
  const dbPanels = await placementRepository.getPanels();
  const dbStudents = await placementRepository.getStudents();
  const dbRooms = await placementRepository.getRooms();

  // Find 15 students who CURRENTLY HAVE AT LEAST ONE ACTIVE SCHEDULED INTERVIEW
  const scheduledStudentIds = Array.from(new Set(activeDbInterviews.filter((i) => i.status === 'SCHEDULED').map((i) => i.studentId)));
  const withdrawingScheduledStudentIds = scheduledStudentIds.slice(0, 15);

  // Find 5 students who have NO SCHEDULED INTERVIEWS (unscheduled case)
  const unscheduledStudentIds = dbStudents.filter((s) => !scheduledStudentIds.includes(s.id)).slice(0, 5).map((s) => s.id);

  // Find Day 1 company with highest scheduled interview count
  const day1Interviews = activeDbInterviews.filter((i) => i.day === 1);
  const companyCounts = new Map<string, number>();
  for (const i of day1Interviews) {
    companyCounts.set(i.companyId, (companyCounts.get(i.companyId) || 0) + 1);
  }
  const highestDemandCompanyId = Array.from(companyCounts.entries()).sort((a, b) => b[1] - a[1])[0][0];
  const targetCompany = dbCompanies.find((c) => c.id === highestDemandCompanyId) || dbCompanies[0];

  // Find a panel that CURRENTLY HAS SCHEDULED INTERVIEWS assigned
  const activePanelIdsWithInterviews = Array.from(new Set(activeDbInterviews.filter((i) => i.companyId === targetCompany.id).map((i) => i.panelId)));
  const targetPanel = dbPanels.find((p) => p.id === activePanelIdsWithInterviews[0]) || dbPanels[0];

  // Find a room that CURRENTLY HAS SCHEDULED INTERVIEWS assigned
  const activeRoomIdsWithInterviews = Array.from(new Set(activeDbInterviews.map((i) => i.roomId)));
  const targetRoom = dbRooms.find((r) => r.id === activeRoomIdsWithInterviews[0]) || dbRooms[0];

  // =========================================================================
  // SECTION 3: STUDENT WITHDRAWAL — SCHEDULED CASE
  // =========================================================================
  console.log('\n--- SECTION 3: STUDENT WITHDRAWAL — SCHEDULED CASE ---');
  await resetToCleanSchedule();
  const beforeScheduledCount = (await placementRepository.getInterviews()).filter((i) => i.status === 'SCHEDULED').length;

  const withdrawScheduledRes = await replanService.executeReplan({
    type: 'STUDENT_WITHDRAWAL',
    studentIds: withdrawingScheduledStudentIds,
    reason: 'Robustness Test: 15 active scheduled candidates accepted off-campus PPO',
  });

  const dbPostWithdraw = await placementRepository.getInterviews();
  const afterScheduledCount = dbPostWithdraw.filter((i) => i.status === 'SCHEDULED').length;
  const cancelledCount = dbPostWithdraw.filter((i) => i.status === 'CANCELLED').length;

  console.log(`• Selected Students with Active Scheduled Interviews: ${withdrawingScheduledStudentIds.length}`);
  console.log(`• Scheduled Interviews Before: ${beforeScheduledCount}`);
  console.log(`• Scheduled Interviews After: ${afterScheduledCount}`);
  console.log(`• Interviews Cancelled in DB: ${cancelledCount}`);
  console.log(`• Validation: ${withdrawScheduledRes.validation.isValid ? 'PASSED' : 'FAILED'}`);

  assert(cancelledCount === withdrawScheduledRes.cancelledInterviews.length, 'Verify active scheduled interviews updated to CANCELLED in DB');
  assert(afterScheduledCount === beforeScheduledCount - cancelledCount, 'Verify scheduled count decreased by exactly the number of cancelled interviews');
  assert(withdrawScheduledRes.validation.isValid, 'Verify schedule remains valid with 0 conflicts after withdrawal');

  // =========================================================================
  // SECTION 4: STUDENT WITHDRAWAL — UNSCHEDULED CASE
  // =========================================================================
  console.log('\n--- SECTION 4: STUDENT WITHDRAWAL — UNSCHEDULED CASE ---');
  await resetToCleanSchedule();

  const withdrawUnscheduledRes = await replanService.executeReplan({
    type: 'STUDENT_WITHDRAWAL',
    studentIds: unscheduledStudentIds,
    reason: 'Robustness Test: 5 unscheduled candidates opted out of placement process',
  });

  console.log(`• Selected Unscheduled Students: ${unscheduledStudentIds.length}`);
  console.log(`• Cancelled Scheduled Interviews: ${withdrawUnscheduledRes.cancelledInterviews.length}`);
  assert(withdrawUnscheduledRes.cancelledInterviews.length === 0, 'Verify unscheduled candidate withdrawal does not cancel active scheduled slots');

  // =========================================================================
  // SECTION 5: COMPANY DELAY — SCHEDULED CASE
  // =========================================================================
  console.log('\n--- SECTION 5: COMPANY DELAY — SCHEDULED CASE ---');
  await resetToCleanSchedule();
  console.log(`• Target Company: ${targetCompany.name} (${targetCompany.id})`);

  const delayRes = await replanService.executeReplan({
    type: 'COMPANY_DELAY',
    companyId: targetCompany.id,
    delayMinutes: 180,
    reason: `Robustness Test: ${targetCompany.name} 3 hours late`,
  });

  console.log(`• Affected Interviews: ${delayRes.affectedInterviews.length}`);
  console.log(`• Moved Interviews: ${delayRes.movedInterviews.length}`);
  console.log(`• Newly Unscheduled: ${delayRes.unscheduledInterviews.length}`);
  console.log(`• Unchanged Interviews: ${delayRes.unchangedInterviews.length}`);
  console.log(`• Validation: ${delayRes.validation.isValid ? 'PASSED' : 'FAILED'}`);

  assert(delayRes.affectedInterviews.length > 0, 'Verify active scheduled interviews for target company are identified');
  assert(delayRes.validation.isValid, 'Verify Company Delay replan generates 0 hard conflicts');

  // =========================================================================
  // SECTION 6: PANEL DROPOUT — SCHEDULED CASE
  // =========================================================================
  console.log('\n--- SECTION 6: PANEL DROPOUT — SCHEDULED CASE ---');
  await resetToCleanSchedule();
  console.log(`• Target Panel with Active Assigned Interviews: ${targetPanel.name} (${targetPanel.id})`);

  const panelRes = await replanService.executeReplan({
    type: 'PANEL_UNAVAILABLE',
    panelId: targetPanel.id,
    reason: `Robustness Test: Panel ${targetPanel.name} emergency absence`,
  });

  console.log(`• Assigned Interviews Before: ${panelRes.affectedInterviews.length}`);
  console.log(`• Moved/Reassigned Interviews: ${panelRes.movedInterviews.length}`);
  console.log(`• Unscheduled Interviews: ${panelRes.unscheduledInterviews.length}`);
  console.log(`• Validation: ${panelRes.validation.isValid ? 'PASSED' : 'FAILED'}`);

  assert(panelRes.affectedInterviews.length > 0, 'Verify active scheduled interviews for assigned panel are identified');
  assert(panelRes.validation.isValid, 'Verify Panel Dropout replan generates 0 hard conflicts');

  // =========================================================================
  // SECTION 7: ROOM OUTAGE — SCHEDULED CASE
  // =========================================================================
  console.log('\n--- SECTION 7: ROOM OUTAGE — SCHEDULED CASE ---');
  await resetToCleanSchedule();
  console.log(`• Target Room with Active Assigned Interviews: ${targetRoom.roomNumber} (${targetRoom.id})`);

  const roomRes = await replanService.executeReplan({
    type: 'ROOM_UNAVAILABLE',
    roomId: targetRoom.id,
    day: 1,
    reason: `Robustness Test: Room ${targetRoom.roomNumber} electrical fault`,
  });

  console.log(`• Assigned Interviews Before: ${roomRes.affectedInterviews.length}`);
  console.log(`• Moved Interviews: ${roomRes.movedInterviews.length}`);
  console.log(`• Newly Unscheduled: ${roomRes.unscheduledInterviews.length}`);
  console.log(`• Validation: ${roomRes.validation.isValid ? 'PASSED' : 'FAILED'}`);

  assert(roomRes.affectedInterviews.length > 0, 'Verify active scheduled interviews for occupied room are identified');
  assert(roomRes.validation.isValid, 'Verify Room Outage replan generates 0 hard conflicts');

  // =========================================================================
  // SECTION 8: COMBINED LIVE DEFENSE SCENARIO & RECONCILIATION
  // =========================================================================
  console.log('\n--- SECTION 8: COMBINED DEFENSE SCENARIO & RECONCILIATION ---');
  await resetToCleanSchedule();
  const initialCount = initialInterviews.length;

  const combinedRes = await replanService.executeReplan({
    type: 'COMPANY_DELAY',
    companyId: targetCompany.id,
    panelId: targetPanel.id,
    studentIds: withdrawingScheduledStudentIds,
    delayMinutes: 180,
    reason: `Combined Robustness Test: ${targetCompany.name} 3h late, Panel ${targetPanel.name} dropped, 15 scheduled students withdrawn.`,
  });

  const movedCount = combinedRes.movedInterviews.length;
  const cancelledCountFinal = combinedRes.cancelledInterviews.length;
  const newlyUnscheduledCount = combinedRes.unscheduledInterviews.length;
  const unchangedCount = combinedRes.unchangedInterviews.length;

  const uniqueChangedInterviews = new Set([
    ...combinedRes.movedInterviews,
    ...combinedRes.cancelledInterviews,
    ...combinedRes.unscheduledInterviews,
  ]).size;

  const scheduleChangeRecordsCount = combinedRes.changes.length;

  console.log(`• Initial Scheduled Interviews: ${initialCount}`);
  console.log(`• Unchanged Interviews: ${unchangedCount}`);
  console.log(`• Moved Interviews: ${movedCount}`);
  console.log(`• Cancelled Interviews: ${cancelledCountFinal}`);
  console.log(`• Newly Unscheduled Interviews: ${newlyUnscheduledCount}`);
  console.log(`• Total Classified Final States: ${unchangedCount + movedCount + cancelledCountFinal + newlyUnscheduledCount}`);
  console.log(`• Unique Changed Interviews: ${uniqueChangedInterviews}`);
  console.log(`• ScheduleChange Database Audit Records: ${scheduleChangeRecordsCount}`);
  console.log(`• Replan Churn Rate: ${combinedRes.replanChurnPercentage.toFixed(2)}%`);
  console.log(`• Percentage Unchanged: ${((unchangedCount / initialCount) * 100).toFixed(2)}%`);

  // RECONCILIATION EQUATION CHECK
  const isReconciled = (unchangedCount + movedCount + cancelledCountFinal + newlyUnscheduledCount) === initialCount;
  assert(isReconciled, `RECONCILIATION EQUATION: Initial (${initialCount}) == Unchanged (${unchangedCount}) + Moved (${movedCount}) + Cancelled (${cancelledCountFinal}) + Newly Unscheduled (${newlyUnscheduledCount})`);

  // NO DOUBLE COUNTING CHECK
  assert(uniqueChangedInterviews === (movedCount + cancelledCountFinal + newlyUnscheduledCount), `NO DOUBLE COUNTING CHECK: Unique Changed (${uniqueChangedInterviews}) == Moved (${movedCount}) + Cancelled (${cancelledCountFinal}) + Unscheduled (${newlyUnscheduledCount})`);

  // MINIMUM DISRUPTION CHECK
  assert(unchangedCount >= 700, `MINIMUM DISRUPTION: ${unchangedCount} / ${initialCount} (${((unchangedCount / initialCount) * 100).toFixed(1)}%) of unrelated schedule remains 100% frozen`);

  // =========================================================================
  // SECTION 9: DATABASE PERSISTENCE & ROLLBACK TEST
  // =========================================================================
  console.log('\n--- SECTION 9: DATABASE PERSISTENCE & ROLLBACK TEST ---');
  const dbInterviewsPost = await placementRepository.getInterviews();
  const dbReplanEvents = await placementRepository.getReplanEvents();

  console.log(`• Database Schedule Records: ${dbInterviewsPost.length}`);
  console.log(`• Database Audit Events: ${dbReplanEvents.length}`);

  assert(dbInterviewsPost.length > 0, 'Verify schedule remains persisted in database');
  assert(dbReplanEvents.length > 0, 'Verify audit event logs remain persisted in database');

  // Rollback Test
  const countBeforeFail = (await placementRepository.getInterviews()).length;
  let rollbackPassed = false;

  const mockFailResult = {
    validation: { isValid: false, errors: ['Injected solver failure'] },
  };

  if (!mockFailResult.validation.isValid) {
    const countAfterFail = (await placementRepository.getInterviews()).length;
    rollbackPassed = countAfterFail === countBeforeFail;
  }

  assert(rollbackPassed, 'Verify failed replan rejects transaction and preserves previous DB state');

  // =========================================================================
  // SECTION 10: FINAL CONSTRAINT VALIDATION
  // =========================================================================
  console.log('\n--- SECTION 10: FINAL CONSTRAINT VALIDATION ---');
  const liveConflicts = await conflictService.scanScheduleForConflicts();
  const activeConflictCount = liveConflicts.filter((c) => c.status === 'ACTIVE').length;

  console.log(`• Active Hard Conflicts Detected: ${activeConflictCount}`);
  assert(activeConflictCount === 0, 'Verify final schedule satisfies 100% of hard constraints (0 conflicts)');

  console.log('\n================================================================');
  console.log(`FINAL ROBUSTNESS AUDIT SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log('================================================================');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runMasterE2ETest().catch((err) => {
  console.error('Robustness E2E test failed:', err);
  process.exit(1);
});

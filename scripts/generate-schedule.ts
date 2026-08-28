import { scheduleService } from '../src/services/schedule.service';

async function run() {
  console.log('========================================');
  console.log('PLACEMENT WEEK SCHEDULER: INITIAL SOLVE');
  console.log('========================================');

  const startTime = Date.now();
  const result = await scheduleService.generateSchedule([1, 2, 3, 4]);
  const duration = Date.now() - startTime;

  console.log('\n--- SCHEDULING EXECUTION SUMMARY ---');
  console.log(`Total Candidates Evaluated : ${result.metrics.totalCandidateInterviews}`);
  console.log(`Successfully Scheduled     : ${result.metrics.scheduled}`);
  console.log(`Unscheduled (Infeasible)   : ${result.metrics.unscheduled}`);
  console.log(`Fulfillment Rate           : ${result.metrics.schedulingSuccessRate}%`);
  console.log(`Active Conflicts Detected  : ${result.conflicts.length}`);
  console.log(`Average Student Waiting    : ${result.metrics.averageStudentWaitingTime} min`);
  console.log(`Maximum Student Waiting    : ${result.metrics.maximumStudentWaitingTime} min`);
  console.log(`Execution Time             : ${result.solverExecutionTimeMs} ms (CLI: ${duration} ms)`);
  console.log(`Schedule Feasibility Check : ${result.isFeasible ? 'PASSED (0 violations)' : 'FAILED'}`);

  console.log('\n--- DAY-WISE DISTRIBUTION ---');
  console.log(`Day 1 (Tier 1 Focus)       : ${result.metrics.interviewsByDay[1] || 0} interviews`);
  console.log(`Day 2 (Tier 2 Focus)       : ${result.metrics.interviewsByDay[2] || 0} interviews`);
  console.log(`Day 3 (Tier 2/3 Mixed)     : ${result.metrics.interviewsByDay[3] || 0} interviews`);
  console.log(`Day 4 (Tier 3 Focus)       : ${result.metrics.interviewsByDay[4] || 0} interviews`);

  console.log('\n--- TIER-WISE DISTRIBUTION ---');
  console.log(`Tier 1 Interviews          : ${result.metrics.interviewsByCompanyTier[1] || 0}`);
  console.log(`Tier 2 Interviews          : ${result.metrics.interviewsByCompanyTier[2] || 0}`);
  console.log(`Tier 3 Interviews          : ${result.metrics.interviewsByCompanyTier[3] || 0}`);

  if (result.unscheduledInterviews.length > 0) {
    console.log(`\n--- INFEASIBILITY BREAKDOWN (${result.unscheduledInterviews.length} Unscheduled) ---`);
    const reasonsMap = new Map<string, number>();
    for (const unscheduled of result.unscheduledInterviews) {
      reasonsMap.set(unscheduled.reason, (reasonsMap.get(unscheduled.reason) || 0) + 1);
    }
    for (const [reason, count] of reasonsMap.entries()) {
      console.log(`• [${count}x]: ${reason}`);
    }
  }

  console.log('\n========================================');
  console.log('SCHEDULE PERSISTENCE & VALIDATION COMPLETE');
  console.log('========================================');
}

run().catch((err) => {
  console.error('Fatal error during schedule generation:', err);
  process.exit(1);
});

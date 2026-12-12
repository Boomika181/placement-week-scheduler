import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { companyService } from '../src/lib/services/companyService';
import { interviewService } from '../src/lib/services/interviewService';
import { placementRepository } from '../src/db/repository';

async function runCompaniesModuleTests() {
  console.log('========================================');
  console.log('RUNNING COMPANIES MODULE & SCHEDULE CROSS-CHECK TESTS');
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
  await placementService.generateDataset({ randomSeed: 42 });
  await scheduleService.generateSchedule([1, 2, 3, 4]);

  const allCompanies = await companyService.getCompanies();
  const allShortlists = await placementRepository.getShortlists();
  const allInterviews = await placementRepository.getInterviews();
  const allPanels = await placementRepository.getPanels();

  // TEST 1: Company Count
  assert(allCompanies.length === 35, `TEST 1: Exactly 35 canonical companies returned (${allCompanies.length})`);

  // TEST 2: Tier Counts Reconcile
  const t1 = allCompanies.filter((c: any) => c.tier === 'TIER_1' || c.priorityTier === 1).length;
  const t2 = allCompanies.filter((c: any) => c.tier === 'TIER_2' || c.priorityTier === 2).length;
  const t3 = allCompanies.filter((c: any) => c.tier === 'TIER_3' || c.priorityTier === 3).length;
  assert(t1 === 12 && t2 === 14 && t3 === 9 && (t1 + t2 + t3 === 35), `TEST 2: Tier counts derived from DB (T1: ${t1}, T2: ${t2}, T3: ${t3}, Total: ${t1 + t2 + t3})`);

  // TEST 3: GlobalTech Solutions (COMP-29) Shortlist & Scheduled Aggregation
  const gt = allCompanies.find((c: any) => c.id === 'COMP-29') as any;
  const gtDbShortlists = allShortlists.filter(s => s.companyId === 'COMP-29').length;
  const gtDbScheduled = allInterviews.filter(i => i.companyId === 'COMP-29' && (i.status === 'SCHEDULED' || i.status === 'COMPLETED')).length;
  assert(gt.shortlistedCount === gtDbShortlists && gt.shortlistedCount === 459, `TEST 3: GlobalTech shortlist count (${gt.shortlistedCount}) matches DB shortlists (${gtDbShortlists})`);
  assert(gt.scheduledCount === gtDbScheduled && gt.scheduledCount === 108, `TEST 4: GlobalTech scheduled count (${gt.scheduledCount}) matches DB interviews (${gtDbScheduled})`);

  // TEST 5: Panel Count
  const gtDbPanels = allPanels.filter(p => p.companyId === 'COMP-29').length;
  assert(gt.panelsCount === gtDbPanels && gt.panelsCount === 6, `TEST 5: GlobalTech panel count (${gt.panelsCount}) matches DB panel records (${gtDbPanels})`);

  // TEST 6: Unscheduled Calculation
  const expectedUnsched = Math.max(0, gt.shortlistedCount - gt.scheduledCount);
  assert(gt.unscheduledCount === expectedUnsched && gt.unscheduledCount === 351, `TEST 6: Unscheduled calculation (${gt.unscheduledCount}) equals shortlisted - scheduled (${expectedUnsched})`);

  // TEST 7: Company Search by Name ("GlobalTech")
  const searchGlobalTech = allCompanies.filter((c: any) => c.name.toLowerCase().includes('globaltech'));
  assert(searchGlobalTech.length === 1 && searchGlobalTech[0].id === 'COMP-29', `TEST 7: Search by name ('GlobalTech') finds GlobalTech Solutions`);

  // TEST 8: Company Search by ID ("COMP-29")
  const searchId = allCompanies.filter((c: any) => c.id.toLowerCase().includes('comp-29'));
  assert(searchId.length === 1 && searchId[0].id === 'COMP-29', `TEST 8: Search by ID ('COMP-29') finds matching company record`);

  // TEST 9: Tier Filter (Tier 1)
  const tier1Filtered = allCompanies.filter((c: any) => c.tier === 'TIER_1' || c.priorityTier === 1);
  assert(tier1Filtered.length === 12, `TEST 9: Tier filter for Tier 1 returns 12 companies`);

  // TEST 10: Active Placement Day Filtering (Day 1)
  const day1Companies = await companyService.getCompanies({ day: 1 });
  const gtDay1 = day1Companies.find((c: any) => c.id === 'COMP-29') as any;
  assert(gtDay1 && gtDay1.scheduledCount === 108, `TEST 10: Day 1 filtering correctly returns Day 1 company schedule state`);

  console.log('\n--- 5 COMPANY CROSS-CHECKS WITH SCHEDULE PAGE ---');
  const targetCompanyIds = ['COMP-29', 'COMP-01', 'COMP-02', 'COMP-11', 'COMP-19'];

  for (let idx = 0; idx < targetCompanyIds.length; idx++) {
    const compId = targetCompanyIds[idx];
    const compRecord = allCompanies.find((c: any) => c.id === compId) as any;
    const compDayInterviews = await interviewService.getInterviews({ companyId: compId });
    const schedInSchedule = compDayInterviews.filter(i => i.status === 'SCHEDULED' || i.status === 'COMPLETED').length;

    console.log(`[COMPANY ${idx + 1}] ID: ${compRecord.id} | Name: ${compRecord.name} (Day ${compRecord.placementDay || compRecord.day})`);
    console.log(`  SCHEDULE PAGE INTERVIEWS : ${schedInSchedule} scheduled slots`);
    console.log(`  COMPANIES PAGE RECORD    : Shortlists=${compRecord.shortlistedCount} | Scheduled=${compRecord.scheduledCount} | Unscheduled=${compRecord.unscheduledCount} | Panels=${compRecord.panelsCount}`);
    assert(compRecord.scheduledCount === schedInSchedule, `  CROSS-CHECK ${idx + 1}: Companies scheduledCount (${compRecord.scheduledCount}) === Schedule page interviews (${schedInSchedule})`);
  }

  console.log(`\n========================================`);
  console.log(`COMPANIES MODULE TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

runCompaniesModuleTests().catch((error) => {
  console.error('runCompaniesModuleTests failed unexpectedly:', error);
  process.exit(1);
});

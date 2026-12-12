import prisma from '../src/lib/db';
import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { companyService } from '../src/lib/services/companyService';
import { roomService } from '../src/lib/services/roomService';
import {
  buildPaginationMeta,
  MAX_PAGE_LIMIT,
  PaginationValidationError,
  parsePaginationQuery,
} from '../src/lib/validation/pagination';

async function runApiOptimizationTests() {
  console.log('================================================================');
  console.log('API OPTIMIZATION, PROJECTION & PAGINATION REGRESSION TESTS');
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

  function assertThrows400(fn: () => unknown, testName: string) {
    let threw400 = false;
    try {
      fn();
    } catch (err) {
      if (err instanceof PaginationValidationError && err.statusCode === 400) {
        threw400 = true;
      }
    }
    assert(threw400, testName);
  }

  // =========================================================================
  // PART 1: PAGINATION VALIDATION & BOUNDARIES
  // =========================================================================
  console.log('--- PART 1: PAGINATION VALIDATION ---');

  const noPag = parsePaginationQuery({});
  assert(!noPag.enabled, 'PAG 1: Omitting page/limit disables pagination for backward compatibility');

  const validPag = parsePaginationQuery({ page: '2', limit: '10' });
  assert(
    validPag.enabled && validPag.page === 2 && validPag.limit === 10 && validPag.skip === 10,
    'PAG 2: Valid page=2&limit=10 computes skip=10'
  );

  const maxPag = parsePaginationQuery({ page: '1', limit: String(MAX_PAGE_LIMIT) });
  assert(
    maxPag.enabled && maxPag.limit === MAX_PAGE_LIMIT,
    `PAG 3: Boundary limit=${MAX_PAGE_LIMIT} is accepted`
  );

  assertThrows400(() => parsePaginationQuery({ page: '0', limit: '10' }), 'PAG 4: Rejects page=0 with 400');
  assertThrows400(() => parsePaginationQuery({ page: '-2', limit: '10' }), 'PAG 5: Rejects negative page with 400');
  assertThrows400(() => parsePaginationQuery({ page: 'abc', limit: '10' }), 'PAG 6: Rejects non-numeric page with 400');
  assertThrows400(() => parsePaginationQuery({ page: '1', limit: '0' }), 'PAG 7: Rejects limit=0 with 400');
  assertThrows400(
    () => parsePaginationQuery({ page: '1', limit: String(MAX_PAGE_LIMIT + 1) }),
    `PAG 8: Rejects limit>${MAX_PAGE_LIMIT} with 400`
  );

  const emptyMeta = buildPaginationMeta(0, 1, 20);
  assert(
    emptyMeta.total === 0 && emptyMeta.totalPages === 0 && !emptyMeta.hasNextPage && !emptyMeta.hasPreviousPage,
    'PAG 9: Empty total metadata computes totalPages=0 and false navigation flags'
  );

  // =========================================================================
  // PART 2: SEED DATASET & SCHEDULE
  // =========================================================================
  await placementService.generateDataset({ randomSeed: 42 });
  await scheduleService.generateSchedule([1, 2, 3, 4]);

  // =========================================================================
  // PART 3: OPTIMIZED COMPANY API & AGGREGATIONS
  // =========================================================================
  console.log('\n--- PART 2: OPTIMIZED COMPANY API ---');

  const allCompaniesRes = await companyService.getCompaniesPaginated();
  assert(
    allCompaniesRes.total === 35 && allCompaniesRes.data.length === 35,
    `COMP 1: Unpaginated query returns all 35 companies (total=${allCompaniesRes.total})`
  );

  const gt = allCompaniesRes.data.find((c: any) => c.id === 'COMP-29') as any;
  assert(
    gt && gt.shortlistedCount === 459 && gt.scheduledCount === 108 && gt.unscheduledCount === 351 && gt.panelsCount === 6,
    `COMP 2: Grouped DB aggregation matches GlobalTech counts (short=${gt?.shortlistedCount}, sched=${gt?.scheduledCount}, unsched=${gt?.unscheduledCount}, panels=${gt?.panelsCount})`
  );

  assert(
    gt && !('shortlists' in gt) && !('interviews' in gt) && Array.isArray(gt.panels) && gt.panels.length === 6,
    'COMP 3: Heavy shortlists/interviews arrays omitted while lightweight panels array is preserved for frontend'
  );

  const compPage1 = await companyService.getCompaniesPaginated({
    pagination: parsePaginationQuery({ page: '1', limit: '10' }),
  });
  const compPage4 = await companyService.getCompaniesPaginated({
    pagination: parsePaginationQuery({ page: '4', limit: '10' }),
  });
  const compPageEmpty = await companyService.getCompaniesPaginated({
    pagination: parsePaginationQuery({ page: '10', limit: '10' }),
  });

  assert(
    compPage1.data.length === 10 &&
      compPage1.total === 35 &&
      compPage1.pagination.totalPages === 4 &&
      compPage1.pagination.hasNextPage &&
      !compPage1.pagination.hasPreviousPage,
    'COMP 4: Page 1 of 4 returns 10 companies with accurate pagination metadata'
  );
  assert(
    compPage4.data.length === 5 &&
      compPage4.pagination.hasPreviousPage &&
      !compPage4.pagination.hasNextPage,
    'COMP 5: Final page (page 4) returns remaining 5 companies'
  );
  assert(
    compPageEmpty.data.length === 0 && compPageEmpty.total === 35,
    'COMP 6: Out-of-range page returns empty array with accurate total'
  );

  const compFiltered = await companyService.getCompaniesPaginated({
    tier: 1,
    pagination: parsePaginationQuery({ page: '1', limit: '5' }),
  });
  assert(
    compFiltered.total === 12 && compFiltered.data.length === 5 && compFiltered.pagination.totalPages === 3,
    'COMP 7: Existing tier=1 filter combines accurately with pagination'
  );

  // =========================================================================
  // PART 4: OPTIMIZED ROOM API & PROJECTION
  // =========================================================================
  console.log('\n--- PART 3: OPTIMIZED ROOM API ---');

  const allRoomsRes = await roomService.getRoomsPaginated({ day: 1 });
  assert(
    allRoomsRes.total === 20 && allRoomsRes.data.length === 20,
    `ROOM 1: Unpaginated Day 1 query returns all 20 rooms (total=${allRoomsRes.total})`
  );

  const room01 = allRoomsRes.data.find((r: any) => r.id === 'R-01') as any;
  const firstInv = room01?.interviews?.[0];
  assert(
    room01 && Array.isArray(room01.interviews) && room01.interviews.length === 17,
    `ROOM 2: Room 01 retains exact 17 Day 1 interviews (${room01?.interviews?.length})`
  );
  assert(
    Boolean(firstInv?.student?.name) &&
      Boolean(firstInv?.company?.name) &&
      Boolean(firstInv?.panel?.name) &&
      !('email' in (firstInv?.student || {})) &&
      !('cgpa' in (firstInv?.student || {})),
    'ROOM 3: Projected room interviews preserve frontend fields (student/company/panel names) without unnecessary columns'
  );

  const roomsPage1 = await roomService.getRoomsPaginated({
    day: 1,
    pagination: parsePaginationQuery({ page: '1', limit: '5' }),
  });
  const roomsEmpty = await roomService.getRoomsPaginated({
    day: 1,
    pagination: parsePaginationQuery({ page: '5', limit: '5' }),
  });
  const roomsAvail = await roomService.getRoomsPaginated({
    available: true,
    pagination: parsePaginationQuery({ page: '1', limit: '10' }),
  });

  assert(
    roomsPage1.data.length === 5 && roomsPage1.total === 20 && roomsPage1.pagination.totalPages === 4,
    'ROOM 4: Room pagination returns 5 rooms per page across 4 pages'
  );
  assert(
    roomsEmpty.data.length === 0 && roomsEmpty.total === 20,
    'ROOM 5: Out-of-range room page returns empty array with total=20'
  );
  assert(
    roomsAvail.total === 19 && roomsAvail.data.length === 10 && roomsAvail.pagination.totalPages === 2,
    'ROOM 6: Existing available=true filter combines accurately with pagination'
  );

  console.log('\n================================================================');
  console.log(`API OPTIMIZATION TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runApiOptimizationTests()
  .catch((err) => {
    console.error('API optimization test failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

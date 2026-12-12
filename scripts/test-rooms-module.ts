import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { roomService } from '../src/lib/services/roomService';
import { interviewService } from '../src/lib/services/interviewService';
import { placementRepository } from '../src/db/repository';

async function runRoomsModuleTests() {
  console.log('========================================');
  console.log('RUNNING ROOMS MODULE & SCHEDULE CROSS-CHECK TESTS');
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

  const allRooms = await roomService.getRooms({ day: 1 });
  const allDbRooms = await placementRepository.getRooms();
  const day1Interviews = await interviewService.getInterviews({ day: 1 });

  // TEST 1: Room Count
  assert(allRooms.length === 20, `TEST 1: Exactly 20 canonical rooms returned (${allRooms.length})`);

  // TEST 2: Available Room Count
  const availCount = allRooms.filter(r => (r as any).available ?? (r as any).isAvailable).length;
  assert(availCount === 19, `TEST 2: Exactly 19 available rooms (${availCount})`);

  // TEST 3: Outage Room Count (Room 07)
  const outageRoom = allRooms.find(r => r.id === 'R-07' || (r as any).roomNumber === 'Room 07') as any;
  const isOutage = !((outageRoom as any).isAvailable ?? outageRoom.available);
  assert(isOutage, `TEST 3: Room 07 outage state is preserved (available: false)`);

  // TEST 4: Room 07 Has Zero Scheduled Interviews
  const room07Interviews = day1Interviews.filter(i => i.roomId === 'R-07');
  assert(room07Interviews.length === 0, `TEST 4: Room 07 has 0 scheduled interviews during outage state`);

  // TEST 5: Room 01 Scheduled Interview Count & Utilization
  const room01Record = allRooms.find(r => r.id === 'R-01') as any;
  const room01Interviews = Array.isArray(room01Record.interviews) ? room01Record.interviews : [];
  const room01SchedCount = room01Interviews.filter((i: any) => i.status === 'SCHEDULED' || i.status === 'COMPLETED').length;
  assert(room01SchedCount === 17, `TEST 5: Room 01 has exact 17 scheduled interviews on Day 1 (${room01SchedCount})`);

  // TEST 6: Room Search by Room Number ("Room 01")
  const searchRoom01 = allRooms.filter(r => ((r as any).name || (r as any).roomNumber || '').toLowerCase().includes('room 01'));
  assert(searchRoom01.length === 1 && searchRoom01[0].id === 'R-01', `TEST 6: Search by room number ('Room 01') finds Room 01`);

  // TEST 7: Active Placement Day Filtering (Day 1 vs Day 2)
  const day2Rooms = await roomService.getRooms({ day: 2 });
  const room01Day2Interviews = Array.isArray((day2Rooms.find(r => r.id === 'R-01') as any)?.interviews) ? (day2Rooms.find(r => r.id === 'R-01') as any).interviews : [];
  assert(room01Day2Interviews.length > 0 && room01Day2Interviews.length !== room01SchedCount, `TEST 7: Active placement day filtering produces distinct Day 2 interviews (${room01Day2Interviews.length}) vs Day 1 (${room01SchedCount})`);

  console.log('\n--- 5 ROOM CROSS-CHECKS WITH SCHEDULE PAGE ---');
  const targetRoomIds = ['R-01', 'R-02', 'R-03', 'R-04', 'R-05'];

  for (let idx = 0; idx < targetRoomIds.length; idx++) {
    const roomId = targetRoomIds[idx];
    const roomRecord = allRooms.find((r: any) => r.id === roomId) as any;
    const roomInterviewsInSchedule = day1Interviews.filter(i => i.roomId === roomId && (i.status === 'SCHEDULED' || i.status === 'COMPLETED'));
    const rawInterviews = Array.isArray(roomRecord.interviews) ? roomRecord.interviews : [];

    console.log(`[ROOM ${idx + 1}] ID: ${roomId} | Room Number: ${roomRecord.name || roomRecord.roomNumber}`);
    console.log(`  SCHEDULE PAGE INTERVIEWS : ${roomInterviewsInSchedule.length} scheduled slots`);
    console.log(`  ROOMS PAGE RECORD        : ${rawInterviews.length} assigned interviews`);
    assert(rawInterviews.length === roomInterviewsInSchedule.length, `  CROSS-CHECK ${idx + 1}: Rooms assigned interviews (${rawInterviews.length}) === Schedule page room interviews (${roomInterviewsInSchedule.length})`);
  }

  console.log(`\n========================================`);
  console.log(`ROOMS MODULE TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

runRoomsModuleTests().catch((error) => {
  console.error('runRoomsModuleTests failed unexpectedly:', error);
  process.exit(1);
});

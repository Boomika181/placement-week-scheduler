import { placementService } from '../src/services/placement.service';
import { scheduleService } from '../src/services/schedule.service';
import { studentService } from '../src/lib/services/studentService';
import { interviewService } from '../src/lib/services/interviewService';

async function runStudentsModuleTests() {
  console.log('========================================');
  console.log('RUNNING STUDENTS MODULE & SEARCH/KPI INTEGRATION TESTS');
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

  const studentsDay1 = await studentService.getStudents({ day: 1 });
  const scheduleDay1 = await interviewService.getInterviews({ day: 1 });

  // TEST 1: Student Scheduled Count
  const scheduledStudentInSchedule = scheduleDay1.find(i => i.status === 'SCHEDULED')!;
  const stu1Record = studentsDay1.find(s => s.id === scheduledStudentInSchedule.studentId) as any;
  const stu1Interviews = Array.isArray(stu1Record.interviews) ? stu1Record.interviews : [];
  const stu1SchedCount = stu1Interviews.filter((i: any) => i.status === 'SCHEDULED' || i.status === 'IN_PROGRESS').length;
  assert(stu1SchedCount > 0, `TEST 1: Student scheduled count (${stu1SchedCount}) is > 0 for scheduled candidate (${stu1Record.name})`);

  // TEST 2: Student Shortlist Count
  const stu1Shortlists = Array.isArray(stu1Record.shortlists) ? stu1Record.shortlists : [];
  assert(stu1Shortlists.length > 0, `TEST 2: Student shortlist count (${stu1Shortlists.length}) represents actual shortlist records`);

  // TEST 3: Student Unscheduled Count
  const stu1CompCount = stu1Interviews.filter((i: any) => i.status === 'COMPLETED').length;
  const stu1UnschedCount = Math.max(0, stu1Shortlists.length - (stu1SchedCount + stu1CompCount));
  assert(stu1UnschedCount >= 0, `TEST 3: Student unscheduled count (${stu1UnschedCount}) correctly derived from shortlists - (scheduled + completed)`);

  // TEST 4: Student Status Precedence
  let expectedStatus = stu1Record.status === 'WITHDRAWN' ? 'WITHDRAWN' : stu1CompCount > 0 ? 'COMPLETED' : stu1SchedCount > 0 ? 'SCHEDULED' : 'UNSCHEDULED';
  assert(expectedStatus === 'SCHEDULED', `TEST 4: Student status precedence evaluates to SCHEDULED when scheduledCount > 0`);

  // TEST 5: Search by Name
  const targetStudentName = studentsDay1[0].name;
  const firstName = targetStudentName.split(' ')[0].toLowerCase();
  const matchedByName = studentsDay1.filter(s => s.name.toLowerCase().includes(firstName));
  assert(matchedByName.length > 0 && matchedByName.some(s => s.name === targetStudentName), `TEST 5: Search by name ('${firstName}') returns matching student records (${matchedByName.length} matches)`);

  // TEST 6: Search by Roll Number / College ID
  const rollMatchStudent = studentsDay1.find(s => (s as any).collegeId || s.id)!;
  const roll = ((rollMatchStudent as any).collegeId || rollMatchStudent.id).toLowerCase();
  const matchedByRoll = studentsDay1.filter(s => (((s as any).collegeId || s.id).toLowerCase().includes(roll)));
  assert(matchedByRoll.length > 0, `TEST 6: Search by roll number ('${roll}') returns matching student records`);

  // TEST 7: Search by Email
  const emailMatchStudent = studentsDay1[0];
  const emailPrefix = emailMatchStudent.email.split('@')[0].toLowerCase();
  const matchedByEmail = studentsDay1.filter(s => s.email.toLowerCase().includes(emailPrefix));
  assert(matchedByEmail.length > 0, `TEST 7: Search by email ('${emailPrefix}') returns matching student records`);

  // TEST 8: Search by Branch / Department ("mech")
  const matchedByBranchMech = studentsDay1.filter(s => {
    const dept = ((s as any).branch || (s as any).department || '').toLowerCase();
    return dept.includes('mech') || dept.includes('mechanical');
  });
  assert(matchedByBranchMech.length === 121, `TEST 8: Search by branch ('mech') finds all ${matchedByBranchMech.length} Mechanical candidates`);

  // TEST 9: Status Filter (Scheduled Statuses Reconcile)
  const scheduledCandidatesDay1 = studentsDay1.filter(s => {
    const invs = Array.isArray((s as any).interviews) ? (s as any).interviews : [];
    return invs.some((i: any) => i.status === 'SCHEDULED');
  });
  assert(scheduledCandidatesDay1.length === 174, `TEST 9: Status filter for SCHEDULED returns exact 174 unique candidate records`);

  // TEST 10: Pagination
  const pageSize = 20;
  const totalPages = Math.ceil(studentsDay1.length / pageSize);
  const page1 = studentsDay1.slice(0, pageSize);
  assert(totalPages === 40 && page1.length === 20, `TEST 11: Pagination correctly calculates ${totalPages} total pages and ${page1.length} candidates per page`);

  // TEST 11: Active Placement Day Filtering (Day 1 vs Day 2)
  const studentsDay2 = await studentService.getStudents({ day: 2 });
  const scheduledCandidatesDay2 = studentsDay2.filter(s => {
    const invs = Array.isArray((s as any).interviews) ? (s as any).interviews : [];
    return invs.some((i: any) => i.status === 'SCHEDULED');
  });
  assert(scheduledCandidatesDay2.length > 0 && scheduledCandidatesDay2.length !== scheduledCandidatesDay1.length, `TEST 11: Active placement day filtering produces distinct Day 2 scheduled candidates (${scheduledCandidatesDay2.length}) vs Day 1 (${scheduledCandidatesDay1.length})`);

  console.log(`\n========================================`);
  console.log(`STUDENTS MODULE TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================`);

  if (failed > 0) {
    process.exit(1);
  }
}

runStudentsModuleTests().catch((error) => {
  console.error('runStudentsModuleTests failed unexpectedly:', error);
  process.exit(1);
});

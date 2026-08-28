import { DatasetGenerationResult } from '../types/engine';

export interface ShortlistDistributionStats {
  studentsWith1: number;
  studentsWith2: number;
  studentsWith3: number;
  studentsWith4: number;
  studentsWith5Plus: number;
  averageShortlistsPerStudent: number;
  maxShortlistsOnSingleStudent: number;
}

export interface DatasetValidationMetrics {
  totalStudents: number;
  totalCompanies: number;
  totalRooms: number;
  totalPanels: number;
  totalShortlists: number;
  cgpaComplianceRate: number; // Percentage (should be 100%)
  day1MassRecruitersCount: number;
  dayDistribution: Record<number, number>;
  panelCountRange: [number, number];
  interviewDurationRange: [number, number];
  cgpaCutoffRange: [number, number];
  shortlistDistribution: ShortlistDistributionStats;
}

export interface DatasetValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  metrics: DatasetValidationMetrics;
}

export class DatasetValidator {
  static validate(dataset: DatasetGenerationResult, expectedStudentCount: number = 800): DatasetValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const { students, companies, rooms, panels, shortlists } = dataset;

    // 1. Exact Count Checks
    if (students.length !== expectedStudentCount) {
      errors.push(`Dataset contains ${students.length} students; expected exactly ${expectedStudentCount}.`);
    }
    if (companies.length !== 35) {
      errors.push(`Dataset contains ${companies.length} companies; expected exactly 35.`);
    }
    if (rooms.length !== 20) {
      errors.push(`Dataset contains ${rooms.length} rooms; expected exactly 20.`);
    }

    // 2. Duplicate ID Checks
    const studentIds = new Set<string>();
    for (const s of students) {
      if (studentIds.has(s.id)) errors.push(`Duplicate student ID detected: ${s.id}`);
      studentIds.add(s.id);
    }

    const companyIds = new Map<string, typeof companies[0]>();
    for (const c of companies) {
      if (companyIds.has(c.id)) errors.push(`Duplicate company ID detected: ${c.id}`);
      companyIds.set(c.id, c);
    }

    const roomIds = new Set<string>();
    for (const r of rooms) {
      if (roomIds.has(r.id)) errors.push(`Duplicate room ID detected: ${r.id}`);
      roomIds.add(r.id);
    }

    // 3. Four-Day Placement Week Check
    const dayDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const c of companies) {
      if (c.placementDay < 1 || c.placementDay > 4) {
        errors.push(`Company ${c.name} (${c.id}) is configured on invalid Placement Day ${c.placementDay}; must be 1, 2, 3, or 4.`);
      } else {
        dayDistribution[c.placementDay] = (dayDistribution[c.placementDay] || 0) + 1;
      }
    }

    for (let day = 1; day <= 4; day++) {
      if ((dayDistribution[day] || 0) === 0) {
        errors.push(`Placement Day ${day} has 0 companies assigned.`);
      }
    }

    // 4. CGPA Cutoff Eligibility & Shortlist Compliance (100% Rule)
    const studentMap = new Map(students.map((s) => [s.id, s]));
    let compliantShortlists = 0;
    const companyShortlistCounts = new Map<string, number>();
    const studentShortlistCounts = new Map<string, number>();

    for (const sl of shortlists) {
      const student = studentMap.get(sl.studentId);
      const company = companyIds.get(sl.companyId);

      if (!student) {
        errors.push(`Shortlist ${sl.id} references non-existent student ID: ${sl.studentId}`);
        continue;
      }
      if (!company) {
        errors.push(`Shortlist ${sl.id} references non-existent company ID: ${sl.companyId}`);
        continue;
      }

      if (student.cgpa >= company.minCgpa) {
        compliantShortlists++;
      } else {
        errors.push(
          `CGPA Violation in Shortlist: Student ${student.name} (CGPA ${student.cgpa}) is shortlisted by ${company.name} (Min CGPA ${company.minCgpa})`
        );
      }

      companyShortlistCounts.set(company.id, (companyShortlistCounts.get(company.id) || 0) + 1);
      studentShortlistCounts.set(student.id, (studentShortlistCounts.get(student.id) || 0) + 1);
    }

    const cgpaComplianceRate = shortlists.length > 0 ? (compliantShortlists / shortlists.length) * 100 : 0;
    if (cgpaComplianceRate < 100) {
      errors.push(`CGPA Compliance rate is ${cgpaComplianceRate.toFixed(2)}%; expected 100%.`);
    }

    // 5. Day 1 Mass Recruiter Check
    let day1MassRecruitersCount = 0;
    const massThreshold = Math.min(100, Math.floor(expectedStudentCount * 0.35));
    for (const c of companies) {
      if (c.placementDay === 1) {
        const count = companyShortlistCounts.get(c.id) || 0;
        if (count >= massThreshold) {
          day1MassRecruitersCount++;
        }
      }
    }
    if (day1MassRecruitersCount === 0) {
      errors.push(`Day 1 must contain high-volume/mass recruiters (companies with >= ${massThreshold} shortlisted candidates).`);
    }

    // 6. Overlapping Shortlist Distribution Breakdown
    let studentsWith1 = 0;
    let studentsWith2 = 0;
    let studentsWith3 = 0;
    let studentsWith4 = 0;
    let studentsWith5Plus = 0;
    let maxShortlistsOnSingleStudent = 0;

    for (const s of students) {
      const count = studentShortlistCounts.get(s.id) || 0;
      if (count > maxShortlistsOnSingleStudent) maxShortlistsOnSingleStudent = count;

      if (count === 1) studentsWith1++;
      else if (count === 2) studentsWith2++;
      else if (count === 3) studentsWith3++;
      else if (count === 4) studentsWith4++;
      else if (count >= 5) studentsWith5Plus++;
    }

    if (studentsWith1 === 0 || studentsWith2 === 0 || studentsWith3 === 0 || studentsWith4 === 0 || studentsWith5Plus === 0) {
      warnings.push('Shortlist distribution should contain candidates across all overlap buckets (1, 2, 3, 4, and 5+ shortlists).');
    }

    // 7. Panel Verification
    for (const p of panels) {
      if (!companyIds.has(p.companyId)) {
        errors.push(`Panel ${p.id} references non-existent company ID: ${p.companyId}`);
      }
    }

    // 8. Parameter Ranges
    const panelCounts = companies.map((c) => c.maxPanels);
    const minPanels = Math.min(...panelCounts);
    const maxPanels = Math.max(...panelCounts);

    const durations = companies.map((c) => c.interviewDurationMinutes);
    const minDuration = Math.min(...durations);
    const maxDuration = Math.max(...durations);

    const cutoffs = companies.map((c) => c.minCgpa);
    const minCutoff = Math.min(...cutoffs);
    const maxCutoff = Math.max(...cutoffs);

    const totalShortlistsCount = shortlists.length;
    const avgShortlists = students.length > 0 ? Number((totalShortlistsCount / students.length).toFixed(2)) : 0;

    const metrics: DatasetValidationMetrics = {
      totalStudents: students.length,
      totalCompanies: companies.length,
      totalRooms: rooms.length,
      totalPanels: panels.length,
      totalShortlists: totalShortlistsCount,
      cgpaComplianceRate,
      day1MassRecruitersCount,
      dayDistribution,
      panelCountRange: [minPanels, maxPanels],
      interviewDurationRange: [minDuration, maxDuration],
      cgpaCutoffRange: [minCutoff, maxCutoff],
      shortlistDistribution: {
        studentsWith1,
        studentsWith2,
        studentsWith3,
        studentsWith4,
        studentsWith5Plus,
        averageShortlistsPerStudent: avgShortlists,
        maxShortlistsOnSingleStudent,
      },
    };

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      metrics,
    };
  }
}

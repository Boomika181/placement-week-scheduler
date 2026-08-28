import { IDatasetGeneratorContract } from './scheduler.interface';
import {
  Student,
  Company,
  Panel,
  Room,
  Shortlist,
  StudentStatus,
  CompanyTier,
} from '../types/domain';
import { DatasetGenerationConfig, DatasetGenerationResult } from '../types/engine';
import { DATASET_CONFIG } from '../config/dataset.config';
import { SeedablePRNG } from '../utils/prng';
import { DatasetValidator, DatasetValidationResult } from './dataset-validator';

const FIRST_NAMES = [
  'Aarav', 'Diya', 'Rohan', 'Ananya', 'Kabir', 'Sneha', 'Vikram', 'Pooja', 'Ishaan', 'Tanya',
  'Karthik', 'Shruti', 'Varun', 'Aditya', 'Meera', 'Rahul', 'Nisha', 'Gautam', 'Divya', 'Siddharth',
  'Bhavna', 'Arjun', 'Tanvi', 'Manish', 'Kavita', 'Neha', 'Alok', 'Preeti', 'Yash', 'Shreya',
  'Rajesh', 'Priya', 'Amit', 'Sunita', 'Deepak', 'Anushka', 'Sanjay', 'Ritu', 'Karan', 'Poonam'
];

const LAST_NAMES = [
  'Sharma', 'Patel', 'Verma', 'Rao', 'Mehta', 'Reddy', 'Malhotra', 'Nair', 'Gupta', 'Sen',
  'Raja', 'Deshmukh', 'Pillai', 'Iyer', 'Kapoor', 'Bose', 'Chopra', 'Joshi', 'Menon', 'Bhatia',
  'Saxena', 'Trivedi', 'Pandey', 'Kulkarni', 'Deshpande', 'Agarwal', 'Banerjee', 'Chatterjee', 'Singhal', 'Mishra'
];

export interface DefinitiveCompanySpec {
  id: string;
  name: string;
  tier: CompanyTier;
  minCgpa: number;
  interviewDurationMinutes: number;
  placementDay: number;
  operatingWindowStart: string;
  operatingWindowEnd: string;
  maxPanels: number;
  category: string;
}

export const DEFINITIVE_COMPANIES_SPEC: DefinitiveCompanySpec[] = [
  // Day 1: 5 Tier-1 Selective + 4 Day-1 Mass Recruiters
  { id: 'COMP-01', name: 'NovaTech Systems', tier: CompanyTier.TIER_1, minCgpa: 8.5, interviewDurationMinutes: 45, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Cloud & Systems' },
  { id: 'COMP-02', name: 'FinEdge Capital', tier: CompanyTier.TIER_1, minCgpa: 8.5, interviewDurationMinutes: 45, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Quant Finance' },
  { id: 'COMP-03', name: 'CloudCore Infrastructure', tier: CompanyTier.TIER_1, minCgpa: 8.0, interviewDurationMinutes: 45, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Distributed Systems' },
  { id: 'COMP-04', name: 'DataPulse Analytics', tier: CompanyTier.TIER_1, minCgpa: 8.2, interviewDurationMinutes: 45, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Data Science & AI' },
  { id: 'COMP-05', name: 'Nexus AI Research', tier: CompanyTier.TIER_1, minCgpa: 8.8, interviewDurationMinutes: 50, placementDay: 1, operatingWindowStart: '09:30', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Generative AI' },
  { id: 'COMP-29', name: 'GlobalTech Solutions', tier: CompanyTier.TIER_3, minCgpa: 6.0, interviewDurationMinutes: 30, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 6, category: 'IT Mass Recruiter' },
  { id: 'COMP-31', name: 'Tata Consultancy Services', tier: CompanyTier.TIER_3, minCgpa: 6.0, interviewDurationMinutes: 30, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 6, category: 'IT Mass Recruiter' },
  { id: 'COMP-33', name: 'LTIMindtree Digital', tier: CompanyTier.TIER_3, minCgpa: 6.0, interviewDurationMinutes: 30, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 5, category: 'IT Mass Recruiter' },
  { id: 'COMP-34', name: 'Cognizant Cloud Systems', tier: CompanyTier.TIER_3, minCgpa: 6.2, interviewDurationMinutes: 30, placementDay: 1, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 5, category: 'IT Mass Recruiter' },

  // Day 2: 9 Companies
  { id: 'COMP-06', name: 'Quantix Global', tier: CompanyTier.TIER_1, minCgpa: 8.5, interviewDurationMinutes: 45, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'High Frequency Trading' },
  { id: 'COMP-07', name: 'Apex Semiconductor', tier: CompanyTier.TIER_1, minCgpa: 8.0, interviewDurationMinutes: 45, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '17:30', maxPanels: 3, category: 'VLSI & Silicon' },
  { id: 'COMP-08', name: 'Stripe Global Tech', tier: CompanyTier.TIER_1, minCgpa: 8.5, interviewDurationMinutes: 45, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Payments Tech' },
  { id: 'COMP-09', name: 'Vertex Labs', tier: CompanyTier.TIER_1, minCgpa: 8.2, interviewDurationMinutes: 45, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Full-Stack & Cloud' },
  { id: 'COMP-10', name: 'DataForge Systems', tier: CompanyTier.TIER_1, minCgpa: 8.4, interviewDurationMinutes: 45, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Big Data & ML Ops' },
  { id: 'COMP-22', name: 'LogiChain Solutions', tier: CompanyTier.TIER_2, minCgpa: 7.2, interviewDurationMinutes: 35, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Supply Chain Tech' },
  { id: 'COMP-23', name: 'Acuity Microelectronics', tier: CompanyTier.TIER_2, minCgpa: 7.5, interviewDurationMinutes: 40, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '17:30', maxPanels: 2, category: 'Embedded Micro' },
  { id: 'COMP-26', name: 'Pinnacle ERP Labs', tier: CompanyTier.TIER_2, minCgpa: 7.2, interviewDurationMinutes: 35, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Enterprise SaaS' },
  { id: 'COMP-30', name: 'InfoSys Digital', tier: CompanyTier.TIER_3, minCgpa: 6.2, interviewDurationMinutes: 30, placementDay: 2, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 5, category: 'Enterprise Digital' },

  // Day 3: 9 Companies
  { id: 'COMP-11', name: 'Oracle Cloud Systems', tier: CompanyTier.TIER_1, minCgpa: 8.0, interviewDurationMinutes: 45, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Enterprise Cloud' },
  { id: 'COMP-12', name: 'Intel Silicon Design', tier: CompanyTier.TIER_1, minCgpa: 8.2, interviewDurationMinutes: 45, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '17:30', maxPanels: 3, category: 'Silicon & Microprocessors' },
  { id: 'COMP-13', name: 'HyperScale Networks', tier: CompanyTier.TIER_2, minCgpa: 7.5, interviewDurationMinutes: 40, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Network Engineering' },
  { id: 'COMP-14', name: 'CyberShield Security', tier: CompanyTier.TIER_2, minCgpa: 7.5, interviewDurationMinutes: 40, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '17:30', maxPanels: 3, category: 'Cybersecurity' },
  { id: 'COMP-15', name: 'AeroDynamics Lab', tier: CompanyTier.TIER_2, minCgpa: 7.2, interviewDurationMinutes: 40, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Aerospace & Robotics' },
  { id: 'COMP-21', name: 'Solaris Health AI', tier: CompanyTier.TIER_2, minCgpa: 7.5, interviewDurationMinutes: 40, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 2, category: 'MedTech Diagnostics' },
  { id: 'COMP-25', name: 'Terraform Geosystems', tier: CompanyTier.TIER_2, minCgpa: 7.0, interviewDurationMinutes: 35, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Spatial GIS' },
  { id: 'COMP-27', name: 'Orbit Space Technologies', tier: CompanyTier.TIER_3, minCgpa: 6.8, interviewDurationMinutes: 35, placementDay: 3, operatingWindowStart: '09:30', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Satellite Avionics' },
  { id: 'COMP-35', name: 'TechMahindra Digital', tier: CompanyTier.TIER_3, minCgpa: 6.5, interviewDurationMinutes: 30, placementDay: 3, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 4, category: 'IT Services' },

  // Day 4: 8 Companies
  { id: 'COMP-16', name: 'Vanguard Robotics', tier: CompanyTier.TIER_2, minCgpa: 7.5, interviewDurationMinutes: 40, placementDay: 4, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Mechatronics' },
  { id: 'COMP-17', name: 'Zenith BioTech', tier: CompanyTier.TIER_2, minCgpa: 7.0, interviewDurationMinutes: 40, placementDay: 4, operatingWindowStart: '09:30', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Bioinformatics' },
  { id: 'COMP-18', name: 'OmniStream Media', tier: CompanyTier.TIER_2, minCgpa: 7.5, interviewDurationMinutes: 40, placementDay: 4, operatingWindowStart: '09:00', operatingWindowEnd: '17:30', maxPanels: 3, category: 'CDN Tech' },
  { id: 'COMP-19', name: 'Atlas Automotive AI', tier: CompanyTier.TIER_2, minCgpa: 7.5, interviewDurationMinutes: 40, placementDay: 4, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Autonomous Driving' },
  { id: 'COMP-20', name: 'QuantumGrid Energy', tier: CompanyTier.TIER_2, minCgpa: 7.0, interviewDurationMinutes: 35, placementDay: 4, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 2, category: 'Smart Grid' },
  { id: 'COMP-24', name: 'Beacon Insurance Tech', tier: CompanyTier.TIER_2, minCgpa: 7.0, interviewDurationMinutes: 35, placementDay: 4, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'InsurTech' },
  { id: 'COMP-28', name: 'SwiftPay Systems', tier: CompanyTier.TIER_3, minCgpa: 6.8, interviewDurationMinutes: 35, placementDay: 4, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 3, category: 'Neo-Banking' },
  { id: 'COMP-32', name: 'Wipro Turbo Labs', tier: CompanyTier.TIER_3, minCgpa: 6.2, interviewDurationMinutes: 30, placementDay: 4, operatingWindowStart: '09:00', operatingWindowEnd: '18:00', maxPanels: 5, category: 'Application Services' },
];

export class DeterministicDatasetGenerator implements IDatasetGeneratorContract {
  async generate(config?: Partial<DatasetGenerationConfig>): Promise<DatasetGenerationResult> {
    const seed = config?.randomSeed ?? DATASET_CONFIG.SEED;
    const prng = new SeedablePRNG(seed);

    const studentCount = config?.studentCount || DATASET_CONFIG.STUDENT_COUNT;

    // 1. Generate Companies (35 Companies)
    const companies: Company[] = DEFINITIVE_COMPANIES_SPEC.map((spec) => ({
      id: spec.id,
      name: spec.name,
      tier: spec.tier,
      minCgpa: spec.minCgpa,
      interviewDurationMinutes: spec.interviewDurationMinutes,
      placementDay: spec.placementDay,
      operatingWindowStart: spec.operatingWindowStart,
      operatingWindowEnd: spec.operatingWindowEnd,
      maxPanels: spec.maxPanels,
      createdAt: new Date('2026-09-01T00:00:00Z'),
      updatedAt: new Date('2026-09-01T00:00:00Z'),
    }));

    // 2. Generate Panels for each Company
    const panels: Panel[] = [];
    let panelIdCounter = 1;

    for (const c of companies) {
      for (let pNum = 1; pNum <= c.maxPanels; pNum++) {
        panels.push({
          id: `PANEL-${c.id}-${pNum}`,
          companyId: c.id,
          panelNumber: pNum,
          name: `Panel ${c.name.split(' ')[0]} ${pNum}`,
          isAvailable: true,
          createdAt: new Date('2026-09-01T00:00:00Z'),
          updatedAt: new Date('2026-09-01T00:00:00Z'),
        });
      }
    }

    // 3. Generate 20 Interview Rooms
    const rooms: Room[] = [];
    for (let r = 1; r <= 20; r++) {
      const roomNum = `Room ${String(r).padStart(2, '0')}`;
      const building = r <= 10 ? 'Main Academic Block' : 'Turing Science Tower';
      rooms.push({
        id: `R-${String(r).padStart(2, '0')}`,
        roomNumber: roomNum,
        building,
        capacity: 2,
        isAvailable: r !== 7, // Room 07 starts with an outage for maintenance demo scenario
        createdAt: new Date('2026-09-01T00:00:00Z'),
        updatedAt: new Date('2026-09-01T00:00:00Z'),
      });
    }

    // 4. Generate Exactly 800 Eligible Students with realistic Indian names & CGPA distribution
    const students: Student[] = [];
    for (let i = 1; i <= studentCount; i++) {
      const dept = prng.pick(DATASET_CONFIG.DEPARTMENTS);
      const deptCode = DATASET_CONFIG.DEPARTMENT_CODES[dept] || 'CS';
      const rollNumber = `21${deptCode}${String(i).padStart(3, '0')}`;

      const fn = prng.pick(FIRST_NAMES);
      const ln = prng.pick(LAST_NAMES);
      const name = `${fn} ${ln}`;
      const email = `${fn.toLowerCase()}.${ln.toLowerCase()}${String(i).padStart(3, '0')}@university.edu`;

      // Realistic Gaussian CGPA distribution (Mean 7.9, StdDev 0.85, clamped 6.00 to 9.95)
      const cgpa = prng.nextGaussian(7.9, 0.85, 6.0, 9.95);

      // Every student starts as ELIGIBLE at the beginning of placement week (Mirai Labs Assignment A requirement)
      const status = StudentStatus.ELIGIBLE;

      students.push({
        id: `STU-${String(i).padStart(4, '0')}`,
        rollNumber,
        name,
        email,
        cgpa,
        department: dept,
        status,
        createdAt: new Date('2026-09-01T00:00:00Z'),
        updatedAt: new Date('2026-09-01T00:00:00Z'),
      });
    }

    // 5. Generate Shortlists with 100% CGPA Cutoff Enforcement
    const shortlists: Shortlist[] = [];
    let shortlistCounter = 1;

    for (let sIdx = 0; sIdx < students.length; sIdx++) {
      const s = students[sIdx];
      let studentShortlistCount = 0;

      for (let cIdx = 0; cIdx < companies.length; cIdx++) {
        const c = companies[cIdx];

        // STRICT MANDATORY HARD CONSTRAINT: Student CGPA must meet or exceed company cutoff!
        if (s.cgpa < c.minCgpa) {
          continue; // Zero exceptions allowed
        }

        // Calculate realistic probability of shortlist
        const isMassRecruiter = (c.id === 'COMP-29' || c.id === 'COMP-31' || c.id === 'COMP-33' || c.id === 'COMP-34' || c.id === 'COMP-30' || c.id === 'COMP-32');

        let prob = 0;
        if (isMassRecruiter) {
          prob = 0.55; // High demand mass recruiters
        } else if (c.tier === CompanyTier.TIER_1) {
          prob = s.cgpa >= 8.8 ? 0.45 : s.cgpa >= 8.5 ? 0.30 : 0.15;
        } else if (c.tier === CompanyTier.TIER_2) {
          prob = s.cgpa >= 8.0 ? 0.35 : 0.22;
        } else {
          prob = 0.25;
        }

        if (prng.next() < prob && studentShortlistCount < 6) {
          studentShortlistCount++;
          shortlists.push({
            id: `SL-${String(shortlistCounter++).padStart(5, '0')}`,
            studentId: s.id,
            companyId: c.id,
            preferenceRank: studentShortlistCount,
            priorityScore: Math.round(s.cgpa * 10),
            createdAt: new Date('2026-09-01T00:00:00Z'),
          });
        }
      }

      // Guarantee at least 1 shortlist for every eligible student
      if (studentShortlistCount === 0) {
        const eligibleComps = companies.filter((c) => s.cgpa >= c.minCgpa);
        if (eligibleComps.length > 0) {
          const comp = prng.pick(eligibleComps);
          shortlists.push({
            id: `SL-${String(shortlistCounter++).padStart(5, '0')}`,
            studentId: s.id,
            companyId: comp.id,
            preferenceRank: 1,
            priorityScore: Math.round(s.cgpa * 10),
            createdAt: new Date('2026-09-01T00:00:00Z'),
          });
        }
      }
    }

    const result: DatasetGenerationResult = {
      companies,
      students,
      panels,
      rooms,
      shortlists,
      generatedAt: new Date(),
      summary: {
        totalStudents: students.length,
        totalCompanies: companies.length,
        totalShortlists: shortlists.length,
        totalPanels: panels.length,
        totalRooms: rooms.length,
      },
    };

    // 6. Run Dataset Validation Step
    const validation = DatasetValidator.validate(result, studentCount);
    if (!validation.isValid) {
      throw new Error(`Generated dataset failed validation audit: ${validation.errors.join('; ')}`);
    }

    return result;
  }
}

export const deterministicDatasetGenerator = new DeterministicDatasetGenerator();

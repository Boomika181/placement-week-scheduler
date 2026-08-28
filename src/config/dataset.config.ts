/**
 * Configuration for Deterministic Dataset Generator
 */

export const DATASET_CONFIG = {
  SEED: 42,
  STUDENT_COUNT: 800,
  COMPANY_COUNT: 35,
  ROOM_COUNT: 20,
  PLACEMENT_DAYS: [1, 2, 3, 4] as const,
  CGPA_MEAN: 7.9,
  CGPA_STD_DEV: 0.85,
  CGPA_MIN: 6.0,
  CGPA_MAX: 9.95,
  DEPARTMENTS: [
    'Computer Science',
    'Information Tech',
    'Electronics',
    'Electrical',
    'Mechanical',
    'Civil',
  ],
  DEPARTMENT_CODES: {
    'Computer Science': 'CS',
    'Information Tech': 'IT',
    'Electronics': 'EC',
    'Electrical': 'EE',
    'Mechanical': 'ME',
    'Civil': 'CE',
  } as Record<string, string>,
};

import { z } from 'zod';

// Helper regex for HH:mm 24-hour time format
export const timeStringRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Enums as Zod Enums
export const StudentStatusEnum = z.enum([
  'ELIGIBLE',
  'SCHEDULED',
  'COMPLETED',
  'UNSCHEDULED',
  'WITHDRAWN',
]);

export const CompanyStatusEnum = z.enum([
  'ACTIVE',
  'DELAYED',
  'COMPLETED',
  'AT_RISK',
]);

export const InterviewStatusEnum = z.enum([
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
]);

export const ReplanEventTypeEnum = z.enum([
  'COMPANY_DELAY',
  'PANEL_UNAVAILABLE',
  'STUDENT_WITHDRAWAL',
  'ROOM_UNAVAILABLE',
  'MANUAL_REPLAN',
]);

export const ChangeTypeEnum = z.enum([
  'MOVED_TIME',
  'MOVED_ROOM',
  'MOVED_PANEL',
  'CANCELLED',
  'REASSIGNED',
  'UNSCHEDULED',
]);

export const ConflictTypeEnum = z.enum([
  'STUDENT_OVERLAP',
  'ROOM_OVERLAP',
  'PANEL_OVERLAP',
  'COMPANY_WINDOW_VIOLATION',
  'CGPA_VIOLATION',
  'SHORTLIST_VIOLATION',
  'INACTIVE_PANEL',
  'UNAVAILABLE_ROOM',
  'WRONG_PLACEMENT_DAY',
  'WITHDRAWN_STUDENT',
  'ROOM_CONFLICT',
  'PANEL_CONFLICT',
  'OPERATING_WINDOW',
  'ELIGIBILITY',
  'RESOURCE_EXHAUSTION',
]);

export const ConflictSeverityEnum = z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);

export const ConflictStatusEnum = z.enum(['ACTIVE', 'RESOLVED']);

// 1. Student Schema
export const StudentSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email address'),
  collegeId: z.string().min(2, 'College ID is required').max(30),
  cgpa: z
    .number()
    .min(0.0, 'CGPA cannot be negative')
    .max(10.0, 'CGPA cannot exceed 10.0'),
  branch: z.string().min(2, 'Branch is required').max(50),
  status: StudentStatusEnum.default('ELIGIBLE'),
});

export const CreateStudentSchema = StudentSchema.omit({ id: true });
export const UpdateStudentSchema = StudentSchema.partial();

// 2. Company Schema
export const CompanyBaseSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Company name is required').max(100),
  priorityTier: z
    .number()
    .int()
    .min(1, 'Tier must be between 1 and 3')
    .max(3, 'Tier must be between 1 and 3'),
  cgpaCutoff: z
    .number()
    .min(0.0, 'CGPA cutoff cannot be negative')
    .max(10.0, 'CGPA cutoff cannot exceed 10.0'),
  interviewDuration: z
    .number()
    .int()
    .positive('Interview duration must be a positive integer in minutes'),
  panelsCount: z
    .number()
    .int()
    .min(1, 'At least 1 interview panel is required')
    .max(20, 'Max 20 panels allowed'),
  day: z
    .number()
    .int()
    .min(1, 'Placement day must be between 1 and 4')
    .max(4, 'Placement day must be between 1 and 4'),
  startTime: z
    .string()
    .regex(timeStringRegex, 'Start time must be in HH:mm format (e.g. "09:00")'),
  endTime: z
    .string()
    .regex(timeStringRegex, 'End time must be in HH:mm format (e.g. "17:00")'),
  status: CompanyStatusEnum.default('ACTIVE'),
});

export const CompanySchema = CompanyBaseSchema.refine(
  (data) => {
    const [startHour, startMin] = data.startTime.split(':').map(Number);
    const [endHour, endMin] = data.endTime.split(':').map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    return endMinutes > startMinutes;
  },
  {
    message: 'End time must be strictly after start time',
    path: ['endTime'],
  }
);

export const CreateCompanySchema = CompanySchema;
export const UpdateCompanySchema = CompanyBaseSchema.partial();

// 3. Room Schema
export const RoomSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Room name is required').max(50),
  capacity: z.number().int().min(1, 'Capacity must be at least 1').default(1),
  available: z.boolean().default(true),
});

export const CreateRoomSchema = RoomSchema.omit({ id: true });
export const UpdateRoomSchema = RoomSchema.partial();

// 4. Panel Schema
export const PanelSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, 'Panel name is required').max(50),
  companyId: z.string().uuid('Valid companyId is required'),
  active: z.boolean().default(true),
});

export const CreatePanelSchema = PanelSchema.omit({ id: true });
export const UpdatePanelSchema = PanelSchema.partial();

// 5. Shortlist Schema
export const ShortlistSchema = z.object({
  id: z.string().uuid().optional(),
  studentId: z.string().uuid('Valid studentId is required'),
  companyId: z.string().uuid('Valid companyId is required'),
});

export const CreateShortlistSchema = ShortlistSchema.omit({ id: true });

// 6. Interview Schema
export const InterviewBaseSchema = z.object({
  id: z.string().uuid().optional(),
  studentId: z.string().uuid('Valid studentId is required'),
  companyId: z.string().uuid('Valid companyId is required'),
  panelId: z.string().uuid().nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  day: z
    .number()
    .int()
    .min(1, 'Placement day must be between 1 and 4')
    .max(4, 'Placement day must be between 1 and 4'),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  status: InterviewStatusEnum.default('SCHEDULED'),
});

export const InterviewSchema = InterviewBaseSchema.refine(
  (data) => data.endTime > data.startTime,
  {
    message: 'Interview end time must be after start time',
    path: ['endTime'],
  }
);

export const CreateInterviewSchema = InterviewBaseSchema.omit({ id: true });
export const UpdateInterviewSchema = InterviewBaseSchema.partial();

// 7. Conflict Schema
export const ConflictSchema = z.object({
  id: z.string().uuid().optional(),
  interviewId: z.string().uuid().nullable().optional(),
  type: ConflictTypeEnum,
  severity: ConflictSeverityEnum.default('HIGH'),
  description: z.string().min(3, 'Description is required'),
  status: ConflictStatusEnum.default('ACTIVE'),
  resolvedAt: z.coerce.date().nullable().optional(),
});

export const CreateConflictSchema = ConflictSchema.omit({ id: true });
export const ResolveConflictSchema = z.object({
  status: z.literal('RESOLVED'),
  resolvedAt: z.coerce.date().optional(),
});

// 8. Replan Event Schema
export const ReplanEventSchema = z.object({
  id: z.string().uuid().optional(),
  type: ReplanEventTypeEnum,
  description: z.string().min(3, 'Description is required').max(500),
  delayMinutes: z.number().int().positive().optional(),
  targetEntityId: z.string().optional(),
  day: z.number().int().min(1).max(4).optional(),
});

export const CreateReplanEventSchema = ReplanEventSchema.omit({ id: true });

// 9. Schedule Change Schema
export const ScheduleChangeSchema = z.object({
  id: z.string().uuid().optional(),
  replanEventId: z.string().uuid('Valid replanEventId is required'),
  interviewId: z.string().uuid('Valid interviewId is required'),
  changeType: ChangeTypeEnum,
  oldRoomId: z.string().uuid().nullable().optional(),
  newRoomId: z.string().uuid().nullable().optional(),
  oldPanelId: z.string().uuid().nullable().optional(),
  newPanelId: z.string().uuid().nullable().optional(),
  oldStartTime: z.coerce.date().nullable().optional(),
  newStartTime: z.coerce.date().nullable().optional(),
  reason: z.string().min(1, 'Reason is required'),
  affectedStudent: z.string().optional(),
  affectedCompany: z.string().optional(),
});

// Query Param Validators
export const DayQuerySchema = z.object({
  day: z.coerce.number().int().min(1).max(4).optional(),
  companyId: z.string().optional(),
  studentId: z.string().optional(),
  roomId: z.string().optional(),
  status: z.string().optional(),
});

export const CreateDisruptionSchema = z.object({
  type: ReplanEventTypeEnum,
  entityId: z.string().optional(),
  delayMinutes: z.number().int().min(1).max(360).optional(),
  day: z.number().int().min(1).max(4).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  details: z.string().max(500).optional(),
});

export const ExecuteReplanSchema = z.object({
  disruptionId: z.string().uuid().optional(),
  freezeCompleted: z.boolean().default(true),
  preserveTimeSlots: z.boolean().default(true),
});

export const GenerateDatasetSchema = z.object({
  studentCount: z.number().int().min(10).max(5000).default(800),
  companyCount: z.number().int().min(2).max(100).default(35),
  placementDays: z.number().int().min(1).max(10).default(4),
  roomCount: z.number().int().min(1).max(100).default(20),
  randomSeed: z.number().int().optional(),
});

export const GenerateScheduleSchema = z.object({
  days: z.array(z.number().int().min(1).max(10)).optional(),
  options: z
    .object({
      allowOvertime: z.boolean().optional(),
      tierPriorityWeight: z.number().min(0).max(10).optional(),
    })
    .optional(),
});


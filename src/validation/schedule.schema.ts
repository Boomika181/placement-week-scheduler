import { z } from 'zod';
import { InterviewStatus } from '../types/domain';

export const InterviewStatusEnum = z.nativeEnum(InterviewStatus);

export const GenerateDatasetSchema = z.object({
  studentCount: z.number().int().min(10).max(5000).default(800),
  companyCount: z.number().int().min(2).max(100).default(35),
  placementDays: z.number().int().min(1).max(4).default(4),
  roomCount: z.number().int().min(1).max(100).default(20),
  randomSeed: z.number().int().optional(),
});

export const GenerateScheduleSchema = z.object({
  days: z.array(z.number().int().min(1).max(4)).optional(),
  options: z
    .object({
      allowOvertime: z.boolean().optional(),
      tierPriorityWeight: z.number().min(0).max(10).optional(),
    })
    .optional(),
});

export const InterviewSchema = z.object({
  id: z.string().uuid().optional(),
  studentId: z.string().uuid(),
  companyId: z.string().uuid(),
  panelId: z.string().uuid().nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  day: z.number().int().min(1).max(4),
  startTime: z.string().datetime().or(z.date()),
  endTime: z.string().datetime().or(z.date()),
  status: InterviewStatusEnum.default(InterviewStatus.SCHEDULED),
  unscheduledReason: z.string().nullable().optional(),
  replanVersion: z.number().int().default(0),
});

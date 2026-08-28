import { z } from 'zod';
import { CompanyTier } from '../types/domain';

export const CompanyTierEnum = z.nativeEnum(CompanyTier);

const timeFormatRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const CompanySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(120),
  tier: CompanyTierEnum.default(CompanyTier.TIER_2),
  minCgpa: z.number().min(0.0).max(10.0),
  interviewDurationMinutes: z.number().int().min(15).max(180).default(45),
  placementDay: z.number().int().min(1).max(4),
  operatingWindowStart: z.string().regex(timeFormatRegex, 'Must be in HH:mm format (e.g. 09:00)'),
  operatingWindowEnd: z.string().regex(timeFormatRegex, 'Must be in HH:mm format (e.g. 18:00)'),
  maxPanels: z.number().int().min(1).max(20).default(3),
});

export const CreateCompanySchema = CompanySchema.omit({ id: true });

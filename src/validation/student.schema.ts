import { z } from 'zod';
import { StudentStatus } from '../types/domain';

export const StudentStatusEnum = z.nativeEnum(StudentStatus);

export const StudentSchema = z.object({
  id: z.string().uuid().optional(),
  rollNumber: z.string().min(3).max(30),
  name: z.string().min(2).max(100),
  email: z.string().email(),
  cgpa: z.number().min(0.0).max(10.0),
  department: z.string().min(2).max(50),
  status: StudentStatusEnum.default(StudentStatus.ELIGIBLE),
});

export const CreateStudentSchema = StudentSchema.omit({ id: true });
export const UpdateStudentStatusSchema = z.object({
  status: StudentStatusEnum,
});

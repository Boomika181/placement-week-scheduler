import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import type { Student, StudentStatus } from '../types';

export class StudentService {
  async getStudents(filters?: { status?: string; search?: string; branch?: string; day?: number; weekId?: string }): Promise<Student[]> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const where: Record<string, unknown> = {};
        if (filters?.status) {
          where.status = filters.status as StudentStatus;
        }
        if (filters?.branch) {
          where.branch = filters.branch;
        }
        if (filters?.search) {
          const q = filters.search.trim();
          where.OR = [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            { collegeId: { contains: q, mode: 'insensitive' } },
          ];
        }

        const interviewWhere: Record<string, any> = {};
        if (filters?.day !== undefined) interviewWhere.day = Number(filters.day);
        if (filters?.weekId) interviewWhere.weekId = filters.weekId;

        const students = await prisma.student.findMany({
          where,
          include: {
            shortlists: {
              include: {
                company: true,
              },
            },
            interviews: {
              where: Object.keys(interviewWhere).length > 0 ? interviewWhere : undefined,
              include: {
                company: true,
                room: true,
                panel: true,
              },
            },
          },
          orderBy: [{ cgpa: 'desc' }, { name: 'asc' }],
        });

        if (students.length > 0 || (filters && Object.keys(filters).length > 0)) {
          return students as unknown as Student[];
        }
      } catch (error) {
        console.warn('[StudentService.getStudents DB error, falling back]:', error);
      }
    }

    // Repository Fallback
    const repoStudents = await placementRepository.getStudents();
    const allShortlists = await placementRepository.getShortlists();
    const allInterviews = await placementRepository.getInterviews(filters?.weekId ? { weekId: filters.weekId } : undefined);

    let result = repoStudents;
    if (filters?.status) {
      result = result.filter((s) => s.status === filters.status);
    }
    if (filters?.branch) {
      result = result.filter((s) => (s as any).branch === filters.branch || (s as any).department === filters.branch);
    }
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          ((s as any).collegeId || (s as any).rollNumber || '').toLowerCase().includes(q)
      );
    }

    return result.map((s) => {
      const studentShortlists = allShortlists.filter((sl) => sl.studentId === s.id);
      const studentInterviews = allInterviews.filter(
        (i) => i.studentId === s.id && (filters?.day === undefined || i.day === Number(filters.day))
      );

      return {
        id: s.id,
        name: s.name,
        email: s.email,
        collegeId: (s as any).collegeId || (s as any).rollNumber,
        cgpa: s.cgpa,
        branch: (s as any).branch || (s as any).department,
        status: s.status,
        shortlists: studentShortlists,
        interviews: studentInterviews,
      };
    }) as unknown as Student[];
  }

  async getStudentById(id: string): Promise<Student | null> {
    const isConnected = await checkDatabaseConnection();
    if (isConnected) {
      try {
        const student = await prisma.student.findUnique({
          where: { id },
          include: {
            shortlists: { include: { company: true } },
            interviews: { include: { company: true, room: true, panel: true } },
          },
        });
        if (student) return student as unknown as Student | null;
      } catch (error) {
        console.warn('[StudentService.getStudentById DB error]:', error);
      }
    }

    const repoStudent = await placementRepository.getStudentById(id);
    return repoStudent as unknown as Student | null;
  }

  async createStudent(data: {
    name: string;
    email: string;
    collegeId: string;
    cgpa: number;
    branch: string;
    status?: StudentStatus;
  }): Promise<Student> {
    try {
      const created = await prisma.student.create({
        data: {
          name: data.name,
          email: data.email,
          collegeId: data.collegeId,
          cgpa: data.cgpa,
          branch: data.branch,
          status: (data.status as any) || 'ELIGIBLE',
        },
      });
      return created as unknown as Student;
    } catch (error) {
      console.error('[StudentService.createStudent error]:', error);
      throw error;
    }
  }

  async updateStudent(id: string, data: Partial<Omit<Student, 'id' | 'createdAt' | 'updatedAt'>>): Promise<Student> {
    try {
      const updated = await prisma.student.update({
        where: { id },
        data: data as any,
      });
      return updated as unknown as Student;
    } catch (error) {
      console.error('[StudentService.updateStudent error]:', error);
      throw error;
    }
  }
}

export const studentService = new StudentService();

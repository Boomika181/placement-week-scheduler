/**
 * Placement Service
 * Manages Placement Entities (Students, Companies, Panels, Rooms, Shortlists)
 */

import { IPlacementRepository, placementRepository } from '../db/repository';
import { IDatasetGeneratorContract } from '../engine/scheduler.interface';
import { DeterministicDatasetGenerator } from '../engine/dataset-generator';
import {
  Student,
  Company,
  Panel,
  Room,
  Shortlist,
  StudentStatus,
  InterviewStatus,
  PlacementWeek,
} from '../types/domain';
import { DatasetGenerationConfig, DatasetGenerationResult } from '../types/engine';
import prisma, { checkDatabaseConnection } from '../lib/db';

export class PlacementService {
  constructor(
    private repository: IPlacementRepository = placementRepository,
    private datasetGenerator: IDatasetGeneratorContract = new DeterministicDatasetGenerator()
  ) {}

  async generateDataset(config?: Partial<DatasetGenerationConfig>): Promise<DatasetGenerationResult> {
    // Delegates to isolated dataset generator engine
    const dataset = await this.datasetGenerator.generate(config);

    // Save generated entities to repository in a single atomic transaction
    await this.repository.saveFullDataset({
      companies: dataset.companies,
      students: dataset.students,
      panels: dataset.panels,
      rooms: dataset.rooms,
      shortlists: dataset.shortlists,
    });

    return dataset;
  }

  async getStudents(): Promise<Student[]> {
    return this.repository.getStudents();
  }

  async updateStudentStatus(id: string, status: StudentStatus): Promise<Student> {
    return this.repository.updateStudentStatus(id, status);
  }

  async getCompanies(): Promise<Company[]> {
    return this.repository.getCompanies();
  }

  async getPanels(): Promise<Panel[]> {
    return this.repository.getPanels();
  }

  async getRooms(): Promise<Room[]> {
    return this.repository.getRooms();
  }

  async getShortlists(): Promise<Shortlist[]> {
    return this.repository.getShortlists();
  }

  async resetAll(): Promise<void> {
    return this.repository.resetAll();
  }

  async getWeeks(): Promise<PlacementWeek[]> {
    return this.repository.getWeeks();
  }

  async getActiveWeek(): Promise<PlacementWeek | null> {
    return this.repository.getActiveWeek();
  }

  async startNewWeek(): Promise<void> {
    const activeWeek = await this.repository.getActiveWeek();
    if (activeWeek) {
      // Mark current week as completed
      await this.repository.updateWeekStatus(activeWeek.id, 'COMPLETED');
      
      // Mark all scheduled/moved/delayed interviews as completed
      const interviews = await this.repository.getInterviews({ weekId: activeWeek.id });
      for (const interview of interviews) {
        if (interview.status !== InterviewStatus.CANCELLED && !interview.unscheduledReason) {
          await this.repository.updateInterview(interview.id, { status: InterviewStatus.COMPLETED });
        }
      }
    }

    // Reset room/panel temporary availability states for the new week
    const rooms = await this.repository.getRooms();
    for (const room of rooms) {
      if (!room.isAvailable) {
        await this.repository.updateRoom(room.id, { isAvailable: true });
      }
    }

    const panels = await this.repository.getPanels();
    for (const panel of panels) {
      if (!panel.isAvailable) {
        await this.repository.updatePanel(panel.id, { isAvailable: true });
      }
    }

    // Reset student statuses (except WITHDRAWN)
    const students = await this.repository.getStudents();
    for (const student of students) {
      if (student.status !== StudentStatus.WITHDRAWN) {
        await this.repository.updateStudentStatus(student.id, StudentStatus.ELIGIBLE);
      }
    }

    // Create a new week
    const weeks = await this.repository.getWeeks();
    const nextWeekNumber = weeks.length + 1;
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + 4);

    const newWeek = await this.repository.createWeek({
      weekNumber: nextWeekNumber,
      startDate,
      endDate,
      status: 'ACTIVE',
    });

    // Recalculate schedules for the new week
    // Importing scheduleService dynamically to avoid circular dependency if any
    const { scheduleService } = await import('./schedule.service');
    await scheduleService.generateSchedule([1, 2, 3, 4]);
  }
}

export const placementService = new PlacementService();

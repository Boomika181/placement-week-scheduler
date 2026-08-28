/**
 * Disruption Service
 * Logs and tracks disruptions (Company Late, Panel Unavailable, Student Withdrawn, Room Unavailable)
 */

import { IPlacementRepository, placementRepository } from '../db/repository';
import { Disruption, DisruptionStatus, DisruptionType, StudentStatus } from '../types/domain';

export class DisruptionService {
  constructor(private repository: IPlacementRepository = placementRepository) {}

  async createDisruption(data: {
    type: DisruptionType;
    entityId?: string;
    delayMinutes?: number;
    day?: number;
    startTime?: string | Date;
    endTime?: string | Date;
    details?: string;
  }): Promise<Disruption> {
    // If student withdrew, update student status directly
    if (data.type === DisruptionType.STUDENT_WITHDRAWN && data.entityId) {
      await this.repository.updateStudentStatus(data.entityId, StudentStatus.WITHDRAWN);
    }

    // If panel unavailable, update panel
    if (data.type === DisruptionType.PANEL_UNAVAILABLE && data.entityId) {
      await this.repository.updatePanelAvailability(data.entityId, false);
    }

    // If room unavailable, update room
    if (data.type === DisruptionType.ROOM_UNAVAILABLE && data.entityId) {
      await this.repository.updateRoomAvailability(data.entityId, false);
    }

    const disruption = await this.repository.createDisruption({
      type: data.type,
      entityId: data.entityId || null,
      delayMinutes: data.delayMinutes || null,
      day: data.day || null,
      startTime: data.startTime || null,
      endTime: data.endTime || null,
      details: data.details || null,
      status: DisruptionStatus.PENDING,
    });

    return disruption;
  }

  async getDisruptions(status?: DisruptionStatus): Promise<Disruption[]> {
    return this.repository.getDisruptions(status ? { status } : undefined);
  }

  async getDisruptionById(id: string): Promise<Disruption | null> {
    return this.repository.getDisruptionById(id);
  }

  async markResolved(id: string): Promise<Disruption> {
    return this.repository.updateDisruptionStatus(id, DisruptionStatus.RESOLVED);
  }
}

export const disruptionService = new DisruptionService();

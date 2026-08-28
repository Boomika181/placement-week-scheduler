/**
 * Metrics Service
 * Computes real statistics directly from the database and validator contracts
 */

import { IPlacementRepository, placementRepository } from '../db/repository';
import { IMetricsCalculatorContract } from '../engine/validator.interface';
import { MetricsCalculator } from '../engine/validator';
import { ScheduleQualityMetrics } from '../types/metrics';
import { SystemStatusResponse } from '../types/api';

export class MetricsService {
  constructor(
    private repository: IPlacementRepository = placementRepository,
    private metricsCalculator: IMetricsCalculatorContract = new MetricsCalculator()
  ) {}

  /**
   * Reads real entity counts and system state
   */
  async getSystemStatus(): Promise<SystemStatusResponse> {
    const counts = await this.repository.getEntityCounts();
    const isInitialized = counts.students > 0 && counts.companies > 0;
    const replanEvents = await this.repository.getReplanEvents();

    return {
      isInitialized,
      datasetCounts: {
        students: counts.students,
        companies: counts.companies,
        panels: counts.panels,
        rooms: counts.rooms,
        shortlists: counts.shortlists,
      },
      scheduleCounts: counts.interviews,
      disruptionsCount: counts.disruptions,
      replanEventsCount: counts.replanEvents,
      lastScheduleGeneratedAt: counts.interviews.scheduled > 0 ? new Date().toISOString() : null,
      lastReplanAt: replanEvents.length > 0 ? new Date(replanEvents[0].timestamp).toISOString() : null,
    };
  }

  /**
   * Computes schedule metrics from real interview entries
   */
  async getScheduleMetrics(): Promise<ScheduleQualityMetrics> {
    return this.repository.getMetrics();
  }
}

export const metricsService = new MetricsService();

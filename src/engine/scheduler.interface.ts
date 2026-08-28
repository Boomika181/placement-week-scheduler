import {
  ISchedulingEngine,
  SchedulingInput,
  SchedulingResult,
  IDatasetGenerator,
  DatasetGenerationConfig,
  DatasetGenerationResult,
} from '../types/engine';

/**
 * Interface contract for Phase 2 Scheduling Engine implementation
 */
export interface ISchedulerEngineContract extends ISchedulingEngine {
  /**
   * Generates a feasible constraint-satisfying interview schedule
   * @param input List of students, companies, panels, rooms, shortlists
   */
  solve(input: SchedulingInput): Promise<SchedulingResult>;
}

/**
 * Interface contract for Phase 2 Dataset Generator
 */
export interface IDatasetGeneratorContract extends IDatasetGenerator {
  /**
   * Generates realistic, deterministic mock-free entities for 35 companies, 800 students, 20 rooms, 7 days
   */
  generate(config?: Partial<DatasetGenerationConfig>): Promise<DatasetGenerationResult>;
}

/**
 * Phase 1 Stub for Dataset Generator
 */
export class DatasetGeneratorStub implements IDatasetGeneratorContract {
  async generate(_config?: Partial<DatasetGenerationConfig>): Promise<DatasetGenerationResult> {
    throw new Error(
      'Phase 1 Architecture: Dataset generator algorithm is not implemented in this phase. (To be implemented in Phase 2)'
    );
  }
}

/**
 * Phase 1 Stub for Scheduling Engine
 */
export class SchedulingEngineStub implements ISchedulerEngineContract {
  async solve(_input: SchedulingInput): Promise<SchedulingResult> {
    throw new Error(
      'Phase 1 Architecture: Scheduling algorithm is not implemented in this phase. (To be implemented in Phase 2)'
    );
  }
}

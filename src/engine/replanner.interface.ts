import {
  IReplanningEngine,
  ReplanningInput,
  ReplanningResult,
} from '../types/engine';

/**
 * Interface contract for Phase 2 Replanning Engine implementation
 */
export interface IReplanningEngineContract extends IReplanningEngine {
  /**
   * Performs minimal-disruption replanning under active constraints
   * Order of preference: same interview -> same student -> same company -> same time -> same panel -> same room
   */
  replan(input: ReplanningInput): Promise<ReplanningResult>;
}

/**
 * Phase 1 Stub for Replanning Engine
 */
export class ReplanningEngineStub implements IReplanningEngineContract {
  async replan(_input: ReplanningInput): Promise<ReplanningResult> {
    throw new Error(
      'Phase 1 Architecture: Replanning engine algorithm is not implemented in this phase. (To be implemented in Phase 2)'
    );
  }
}

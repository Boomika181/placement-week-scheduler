import prisma, { checkDatabaseConnection } from '../db';
import { placementRepository } from '../../db/repository';
import type { Panel } from '../types';

export class PanelService {
  async getPanels(filters?: { companyId?: string; active?: boolean }): Promise<Panel[]> {
    const isConnected = await checkDatabaseConnection();
    if (!isConnected) {
      const repoPanels = await placementRepository.getPanels();
      return repoPanels.filter(p => {
        if (filters?.companyId && p.companyId !== filters.companyId) return false;
        if (filters?.active !== undefined && (p as any).isAvailable !== filters.active && (p as any).active !== filters.active) return false;
        return true;
      }) as unknown as Panel[];
    }

    try {
      const where: Record<string, unknown> = {};
      if (filters?.companyId) {
        where.companyId = filters.companyId;
      }
      if (filters?.active !== undefined) {
        where.active = filters.active;
      }

      const panels = await prisma.panel.findMany({
        where,
        include: {
          company: true,
          interviews: true,
        },
        orderBy: { name: 'asc' },
      });

      return panels as unknown as Panel[];
    } catch (error) {
      console.error('[PanelService.getPanels error]:', error);
      const repoPanels = await placementRepository.getPanels();
      return repoPanels as unknown as Panel[];
    }
  }

  async getPanelById(id: string): Promise<Panel | null> {
    const isConnected = await checkDatabaseConnection();
    if (!isConnected) {
      const repoPanels = await placementRepository.getPanels();
      const p = repoPanels.find(p => p.id === id);
      return (p as unknown as Panel) || null;
    }

    try {
      const panel = await prisma.panel.findUnique({
        where: { id },
        include: { company: true, interviews: true },
      });
      return panel as unknown as Panel | null;
    } catch (error) {
      console.error('[PanelService.getPanelById error]:', error);
      throw error;
    }
  }

  async createPanel(data: { name: string; companyId: string; active?: boolean }): Promise<Panel> {
    try {
      const panel = await prisma.panel.create({
        data: {
          name: data.name,
          companyId: data.companyId,
          active: data.active ?? true,
        },
      });
      return panel as unknown as Panel;
    } catch (error) {
      console.error('[PanelService.createPanel error]:', error);
      throw error;
    }
  }

  async updatePanel(id: string, data: { name?: string; active?: boolean }): Promise<Panel> {
    try {
      const panel = await prisma.panel.update({
        where: { id },
        data,
      });
      return panel as unknown as Panel;
    } catch (error) {
      console.error('[PanelService.updatePanel error]:', error);
      throw error;
    }
  }
}

export const panelService = new PanelService();

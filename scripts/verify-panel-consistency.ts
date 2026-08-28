import { placementService } from '../src/services/placement.service';
import { placementRepository } from '../src/db/repository';
import { scheduleService } from '../src/services/schedule.service';

async function verifyPanelConsistency() {
  await placementService.generateDataset({ randomSeed: 42 });
  await scheduleService.generateSchedule([1, 2, 3, 4]);

  const panels = await placementRepository.getPanels();
  const interviews = await placementRepository.getInterviews();

  const totalPanels = panels.length;
  const activePanels = panels.filter(p => p.isAvailable !== false).length;
  const unavailablePanels = panels.filter(p => p.isAvailable === false).length;

  const panelsWithInterviews = new Set(interviews.map(i => i.panelId)).size;

  let overlappingPanelInterviews = 0;
  const panelTimeMap = new Map<string, Array<{ start: number; end: number; id: string }>>();

  for (const inv of interviews) {
    if (inv.status === 'CANCELLED') continue;
    const startM = new Date(inv.startTime).getTime();
    const endM = new Date(inv.endTime).getTime();
    const key = `${inv.panelId}:${inv.day}`;
    if (!panelTimeMap.has(key)) panelTimeMap.set(key, []);
    const slots = panelTimeMap.get(key)!;
    for (const slot of slots) {
      if (startM < slot.end && endM > slot.start) {
        overlappingPanelInterviews++;
      }
    }
    slots.push({ start: startM, end: endM, id: inv.id });
  }

  console.log('========================================');
  console.log('DATABASE PANEL RESOURCE VERIFICATION RESULTS');
  console.log('========================================');
  console.log(`TOTAL_PANELS               : ${totalPanels}`);
  console.log(`ACTIVE_PANELS              : ${activePanels}`);
  console.log(`UNAVAILABLE_PANELS         : ${unavailablePanels}`);
  console.log(`PANELS_WITH_INTERVIEWS     : ${panelsWithInterviews}`);
  console.log(`OVERLAPPING_PANEL_INTERVIEWS: ${overlappingPanelInterviews}`);
  console.log('========================================');
}

verifyPanelConsistency().catch(console.error);

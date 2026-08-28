import { placementService } from '../src/services/placement.service';

async function run() {
  console.log('========================================');
  console.log('PLACEMENT WEEK: GENERATING DETERMINISTIC DATASET');
  console.log('========================================');

  const dataset = await placementService.generateDataset({ studentCount: 800 });

  console.log(`Generated ${dataset.companies.length} companies`);
  console.log(`Generated ${dataset.students.length} students`);
  console.log(`Generated ${dataset.rooms.length} rooms`);
  console.log(`Generated ${dataset.panels.length} panels`);
  console.log(`Generated ${dataset.shortlists.length} shortlists`);
  console.log('Deterministic dataset generation complete!');
}

run().catch((err) => {
  console.error('Dataset generation failed:', err);
  process.exit(1);
});

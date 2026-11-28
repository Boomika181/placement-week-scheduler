import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend } from 'k6/metrics';

// =============================================================================
// Read-Only API Performance Test Suite (Grafana k6)
// =============================================================================
// SAFETY: Strictly read-only GET endpoints only. Never hits destructive or
// state-changing routes (/dataset/reset, /dataset/generate, /schedule/generate,
// /replan, etc.).
// =============================================================================

const BASE_URL = __ENV.BASE_URL || 'http://app:3000';
const TEST_PROFILE = (__ENV.TEST_PROFILE || 'smoke').toLowerCase();

// Per-endpoint latency trends (milliseconds)
const healthLatency = new Trend('endpoint_health_duration', true);
const dashboardLatency = new Trend('endpoint_dashboard_duration', true);
const companiesLatency = new Trend('endpoint_companies_duration', true);
const roomsLatency = new Trend('endpoint_rooms_duration', true);
const interviewsLatency = new Trend('endpoint_interviews_duration', true);
const scheduleLatency = new Trend('endpoint_schedule_duration', true);
const metricsLatency = new Trend('endpoint_metrics_duration', true);

const PROFILES = {
  smoke: {
    vus: 1,
    duration: '30s',
  },
  load: {
    stages: [
      { duration: '15s', target: 1 },  // Warm-up to 1 VU
      { duration: '15s', target: 5 },  // Ramp to 5 VUs
      { duration: '15s', target: 10 }, // Ramp to 10 VUs
      { duration: '30s', target: 10 }, // Hold controlled load at 10 VUs
      { duration: '15s', target: 0 },  // Graceful ramp-down
    ],
  },
};

if (!PROFILES[TEST_PROFILE]) {
  throw new Error(`Unsupported TEST_PROFILE "${TEST_PROFILE}". Expected "smoke" or "load".`);
}

export const options = {
  ...PROFILES[TEST_PROFILE],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<2000', 'p(99)<4000'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

function parseJsonSafe(res) {
  try {
    return res.json();
  } catch {
    return null;
  }
}

export default function () {
  group('GET /api/health', () => {
    const res = http.get(`${BASE_URL}/api/health`, { tags: { endpoint: 'health' } });
    healthLatency.add(res.timings.duration);
    const body = parseJsonSafe(res);
    check(res, {
      'health: status 200': (r) => r.status === 200,
      'health: status is ok': () => body !== null && body.status === 'ok',
    });
  });

  group('GET /api/dashboard', () => {
    const res = http.get(`${BASE_URL}/api/dashboard`, { tags: { endpoint: 'dashboard' } });
    dashboardLatency.add(res.timings.duration);
    const body = parseJsonSafe(res);
    check(res, {
      'dashboard: status 200': (r) => r.status === 200,
      'dashboard: valid metrics payload': () =>
        body !== null &&
        body.success === true &&
        body.data !== null &&
        typeof body.data.scheduledInterviews === 'number',
    });
  });

  group('GET /api/companies', () => {
    const res = http.get(`${BASE_URL}/api/companies`, { tags: { endpoint: 'companies' } });
    companiesLatency.add(res.timings.duration);
    const body = parseJsonSafe(res);
    check(res, {
      'companies: status 200': (r) => r.status === 200,
      'companies: non-empty array': () =>
        body !== null && body.success === true && Array.isArray(body.data) && body.data.length > 0,
    });
  });

  group('GET /api/rooms', () => {
    const res = http.get(`${BASE_URL}/api/rooms`, { tags: { endpoint: 'rooms' } });
    roomsLatency.add(res.timings.duration);
    const body = parseJsonSafe(res);
    check(res, {
      'rooms: status 200': (r) => r.status === 200,
      'rooms: non-empty array': () =>
        body !== null && body.success === true && Array.isArray(body.data) && body.data.length > 0,
    });
  });

  group('GET /api/interviews?day=1', () => {
    const res = http.get(`${BASE_URL}/api/interviews?day=1`, { tags: { endpoint: 'interviews' } });
    interviewsLatency.add(res.timings.duration);
    const body = parseJsonSafe(res);
    check(res, {
      'interviews: status 200': (r) => r.status === 200,
      'interviews: array payload': () =>
        body !== null && body.success === true && Array.isArray(body.data),
    });
  });

  group('GET /api/schedule?day=1', () => {
    const res = http.get(`${BASE_URL}/api/schedule?day=1`, { tags: { endpoint: 'schedule' } });
    scheduleLatency.add(res.timings.duration);
    const body = parseJsonSafe(res);
    check(res, {
      'schedule: status 200': (r) => r.status === 200,
      'schedule: array payload': () =>
        body !== null && body.success === true && Array.isArray(body.data),
    });
  });

  group('GET /api/metrics', () => {
    const res = http.get(`${BASE_URL}/api/metrics`, { tags: { endpoint: 'metrics' } });
    metricsLatency.add(res.timings.duration);
    const body = parseJsonSafe(res);
    check(res, {
      'metrics: status 200': (r) => r.status === 200,
      'metrics: valid summary object': () =>
        body !== null &&
        body.success === true &&
        body.data !== null &&
        typeof body.data.totalScheduledInterviews === 'number',
    });
  });

  // Realistic pacing between iterations
  sleep(1);
}

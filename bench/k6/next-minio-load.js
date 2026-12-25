import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import {
  BASE_URL,
  MAX_ERROR_RATE,
  P95_MS,
  constantArrivalScenario,
  globalThresholds,
  writeSummary,
} from './lib/config.js';

const ROUTES = [
  { name: 'next_home', weight: 30 },
  { name: 'next_directory', weight: 25 },
  { name: 'next_business_page', weight: 25 },
  { name: 'minio_object', weight: 20 },
];

const TOTAL_WEIGHT = ROUTES.reduce((sum, route) => sum + route.weight, 0);
const routeDuration = {};
const routeOk = {};
for (const route of ROUTES) {
  routeDuration[route.name] = new Trend(`route_${route.name}_ms`, true);
  routeOk[route.name] = new Rate(`route_${route.name}_ok`);
}

export const options = {
  scenarios: {
    next_minio: constantArrivalScenario('default'),
  },
  thresholds: {
    ...globalThresholds(),
    ...Object.fromEntries(
      ROUTES.map((route) => [`route_${route.name}_ms`, [`p(95)<${P95_MS}`]]),
    ),
    ...Object.fromEntries(
      ROUTES.map((route) => [
        `route_${route.name}_ok`,
        [`rate>${1 - MAX_ERROR_RATE}`],
      ]),
    ),
  },
};

function jsonBody(response) {
  try {
    return response.json();
  } catch {
    return null;
  }
}

export function setup() {
  const listRes = http.get(`${BASE_URL}/api/businesses?page=1&pageSize=20`, {
    tags: { route: 'setup' },
  });
  const body = jsonBody(listRes);
  let slugs = (body?.data?.items || [])
    .filter((item) => item.slug && !item.houseAd && !item.bannerAd)
    .map((item) => item.slug)
    .filter(Boolean);
  if (slugs.length === 0) slugs = ['bench-biz-001'];
  return { slugs };
}

export default function (data) {
  let pick = Math.random() * TOTAL_WEIGHT;
  let route = ROUTES[0].name;
  for (const candidate of ROUTES) {
    pick -= candidate.weight;
    if (pick <= 0) {
      route = candidate.name;
      break;
    }
  }

  const slug = data.slugs[Math.floor(Math.random() * data.slugs.length)];
  let response;
  let ok = false;

  switch (route) {
    case 'next_home': {
      response = http.get(`${BASE_URL}/`, { tags: { route } });
      ok =
        response.status === 200 &&
        response.body.length > 1000 &&
        response.body.includes('<html');
      break;
    }
    case 'next_directory': {
      response = http.get(`${BASE_URL}/businesses?page=1`, {
        tags: { route },
      });
      ok =
        response.status === 200 &&
        response.body.length > 1000 &&
        response.body.includes('<html');
      break;
    }
    case 'next_business_page': {
      response = http.get(`${BASE_URL}/businesses/${slug}`, {
        tags: { route },
      });
      ok =
        response.status === 200 &&
        response.body.length > 1000 &&
        response.body.includes('application/ld+json');
      break;
    }
    case 'minio_object': {
      response = http.get(
        `${BASE_URL}/minio/shomalicard/bench/sample.webp`,
        { tags: { route } },
      );
      const contentType = response.headers['Content-Type'] || '';
      ok =
        response.status === 200 &&
        contentType.includes('image/webp') &&
        response.body.length > 1000;
      break;
    }
    default:
      break;
  }

  routeDuration[route].add(response.timings.duration);
  routeOk[route].add(ok);
  check(response, { [`${route} valid response`]: () => ok }, { route });
}

export function handleSummary(data) {
  return writeSummary(data);
}

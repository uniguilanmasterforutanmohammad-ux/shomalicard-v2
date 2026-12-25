import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import {
  BASE_URL,
  BENCH_PHONE,
  CSRF_TOKEN,
  MAX_ERROR_RATE,
  ORIGIN,
  P95_MS,
  constantArrivalScenario,
  globalThresholds,
  writeSummary,
} from './lib/config.js';

const ROUTES = [
  { name: 'businesses_list', weight: 25 },
  { name: 'home_sections', weight: 15 },
  { name: 'feed_posts', weight: 15 },
  { name: 'business_detail', weight: 15 },
  { name: 'categories', weight: 10 },
  { name: 'cities', weight: 10 },
  { name: 'stats', weight: 5 },
  { name: 'business_mine', weight: 5 },
  { name: 'business_click', weight: 5 },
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
    api: constantArrivalScenario('default'),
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

function loginBenchUser(csrfToken) {
  const headers = {
    'Content-Type': 'application/json',
    'x-csrf-token': csrfToken,
    Cookie: `sc_csrf=${csrfToken}`,
    Origin: ORIGIN,
  };
  const requestRes = http.post(
    `${BASE_URL}/api/auth/otp/request`,
    JSON.stringify({ phone: BENCH_PHONE, role: 'USER', channel: 'sms' }),
    { headers, tags: { route: 'setup' } },
  );
  const code = jsonBody(requestRes)?.data?.devCode;
  if (!code) return '';
  const verifyRes = http.post(
    `${BASE_URL}/api/auth/otp/verify`,
    JSON.stringify({ phone: BENCH_PHONE, role: 'USER', code }),
    { headers, tags: { route: 'setup' } },
  );
  return verifyRes.cookies?.sc_access?.[0]?.value || '';
}

export function setup() {
  const csrfRes = http.get(`${BASE_URL}/api/auth/csrf`, {
    tags: { route: 'setup' },
  });
  const csrfToken = jsonBody(csrfRes)?.data?.token || CSRF_TOKEN;
  const accessCookie = loginBenchUser(csrfToken);

  const listRes = http.get(`${BASE_URL}/api/businesses?page=1&pageSize=50`, {
    tags: { route: 'setup' },
  });
  const listBody = jsonBody(listRes);
  let slugs = (listBody?.data?.items || [])
    .filter((item) => item.slug && !item.houseAd && !item.bannerAd)
    .map((item) => item.slug)
    .filter(Boolean);
  if (slugs.length === 0) slugs = ['bench-biz-001'];

  return { csrfToken, accessCookie, slugs };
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
  const csrfCookie = `sc_csrf=${data.csrfToken}`;
  const authCookie = `${csrfCookie}; sc_access=${data.accessCookie}`;
  let response;
  let ok = false;

  switch (route) {
    case 'businesses_list': {
      response = http.get(`${BASE_URL}/api/businesses?page=1&pageSize=12`, {
        tags: { route },
      });
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        Array.isArray(body?.data?.items) &&
        body.data.items.length > 0;
      break;
    }
    case 'home_sections': {
      response = http.get(`${BASE_URL}/api/home-sections`, {
        tags: { route },
      });
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        Array.isArray(body?.data) &&
        body.data.length > 0;
      break;
    }
    case 'feed_posts': {
      response = http.get(`${BASE_URL}/api/feed/posts?page=1&pageSize=10`, {
        tags: { route },
      });
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        Array.isArray(body?.data?.items) &&
        body.data.items.length > 0;
      break;
    }
    case 'business_detail': {
      response = http.get(
        `${BASE_URL}/api/businesses/${slug}?view=business`,
        { tags: { route } },
      );
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        Boolean(body?.data?.id);
      break;
    }
    case 'categories': {
      response = http.get(`${BASE_URL}/api/categories`, { tags: { route } });
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        Array.isArray(body?.data) &&
        body.data.length > 0;
      break;
    }
    case 'cities': {
      response = http.get(`${BASE_URL}/api/cities`, { tags: { route } });
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        Array.isArray(body?.data) &&
        body.data.length > 0;
      break;
    }
    case 'stats': {
      response = http.get(`${BASE_URL}/api/stats`, { tags: { route } });
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        typeof body?.data?.businesses === 'number';
      break;
    }
    case 'business_mine': {
      response = http.get(`${BASE_URL}/api/businesses/mine`, {
        headers: {
          'x-csrf-token': data.csrfToken,
          Cookie: authCookie,
        },
        tags: { route },
      });
      const body = jsonBody(response);
      ok =
        response.status === 200 &&
        body?.success === true &&
        Array.isArray(body?.data) &&
        body.data.length > 0;
      break;
    }
    case 'business_click': {
      response = http.post(
        `${BASE_URL}/api/businesses/${slug}/click`,
        JSON.stringify({ source: 'bench' }),
        {
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': data.csrfToken,
            Cookie: csrfCookie,
            Origin: ORIGIN,
          },
          tags: { route },
        },
      );
      const body = jsonBody(response);
      ok =
        (response.status === 200 || response.status === 201) &&
        body?.success === true &&
        body?.data?.recorded === true;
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

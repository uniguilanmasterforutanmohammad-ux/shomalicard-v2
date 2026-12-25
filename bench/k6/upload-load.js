import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import encoding from 'k6/encoding';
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

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAO0lEQVRIiWM4kWJEU8QwakHKaBAZjaaiE6MZzWi0qDgxWpqmjFY4J0arzJTRVoXRaMMrZbTpaDSoW9cA1aV4TG/lBfsAAAAASUVORK5CYII=';
const pngBytes = encoding.b64decode(PNG_BASE64, 'std', 'b');

const uploadDuration = new Trend('route_upload_ms', true);
const uploadOk = new Rate('route_upload_ok');

export const options = {
  scenarios: {
    upload: constantArrivalScenario('default'),
  },
  thresholds: {
    ...globalThresholds(),
    route_upload_ms: [`p(95)<${P95_MS}`],
    route_upload_ok: [`rate>${1 - MAX_ERROR_RATE}`],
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
  const csrfRes = http.get(`${BASE_URL}/api/auth/csrf`, {
    tags: { route: 'setup' },
  });
  const csrfToken = jsonBody(csrfRes)?.data?.token || CSRF_TOKEN;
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
  let accessCookie = '';
  if (code) {
    const verifyRes = http.post(
      `${BASE_URL}/api/auth/otp/verify`,
      JSON.stringify({ phone: BENCH_PHONE, role: 'USER', code }),
      { headers, tags: { route: 'setup' } },
    );
    accessCookie = verifyRes.cookies?.sc_access?.[0]?.value || '';
  }
  return { csrfToken, accessCookie };
}

export default function (data) {
  const response = http.post(
    `${BASE_URL}/api/uploads?context=post`,
    { file: http.file(pngBytes, 'bench.png', 'image/png') },
    {
      headers: {
        'x-csrf-token': data.csrfToken,
        Cookie: `sc_csrf=${data.csrfToken}; sc_access=${data.accessCookie}`,
        Origin: ORIGIN,
      },
      tags: { route: 'upload' },
    },
  );
  const body = jsonBody(response);
  const ok =
    (response.status === 200 || response.status === 201) &&
    body?.success === true &&
    typeof body?.data?.url === 'string' &&
    body.data.url.length > 0;
  uploadDuration.add(response.timings.duration);
  uploadOk.add(ok);
  check(response, { 'upload valid response': () => ok }, { route: 'upload' });
}

export function handleSummary(data) {
  return writeSummary(data);
}

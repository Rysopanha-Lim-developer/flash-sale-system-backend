import http from "k6/http"
import { check } from "k6"
import exec from "k6/execution"
import { Counter } from "k6/metrics"

export const options = {
  scenarios: {
    contacts: {
      executor: 'constant-arrival-rate',
      duration: '5s',
      rate: 2000,
      timeUnit: '1s',
      preAllocatedVUs: 2000,
      maxVUs: 4000,
    },
  },
  thresholds:{
    http_req_duration: ['p(90)<500', 'p(95)<1000'],
    http_req_failed: ['rate<0.05'],
    dropped_iterations: ['count==0']
  }
};

http.setResponseCallback(http.expectedStatuses(200, 422));

const APP_PRIVATE_IP = __ENV.APP_PRIVATE_IP || "127.0.0.1";
const ticketsSold = new Counter("tickets_sold");

export default function() {

  const id = exec.scenario.iterationInTest;
  const body = JSON.stringify({
    userId: `user-${id+1}`
  });
  const params = {headers:{ "Content-Type": "application/json" }};
  const res = http.post(`http://${APP_PRIVATE_IP}:3000/api/events/801368c6-11ac-4450-a71e-7f580cc490cd/tickets`, body, params);
  if (res.status === 200) ticketsSold.add(1);
  check(res, {
    'status is 200 or 422': (r) => [200, 422].includes(r.status),
  });
}
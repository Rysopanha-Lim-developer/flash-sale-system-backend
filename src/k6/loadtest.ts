import http from "k6/http"
import { sleep,check } from "k6"


export const options = {
  vus: 100,
  duration: '60s',
  thresholds:{
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    // Less than 1% of requests may fail
    http_req_failed: ['rate<0.01'],
    // More than 99% of checks must pass
    checks: ['rate>0.99'],
  }
};

export default function() {
    const res = http.get("http://localhost:3000/api")
    check(res, {
      'status is 200': (r) => r.status === 200,
    });
    sleep(1)
}
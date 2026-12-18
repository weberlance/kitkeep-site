# Plan: Declined Template Requests

Lets `templates/requests.json` say that a template request was declined, so the app can show "Declined" instead of "Waiting". This is the first of three plans. The entries are written by the template request system, which needs this plan to be live on the site first. The app side is the "Your Template Requests" plan in the app repo. Agreed 2026-12-17.

Decisions for this plan:
- **The format gains one optional field, `declined`:**
  ```json
  {
    "fulfilled": {},
    "declined": { "3c9d1b7e-5a20-4f6c-8e41-92b7d0c6a513": { "closed": "2026-12-17" } }
  }
  ```
  - The keys are request IDs. `closed` (required) is the date the request was closed, written `YYYY-MM-DD`. No reason is published.
  - `fulfilled` stays required. Released apps ignore `declined`, so nothing changes for them.
- **An ID can't be in both lists.** The checks reject it.
- **Entries are temporary.** The app forgets a request 90 days after it was sent, so the request system removes declined entries older than 90 days.
- **Privacy.** The file is public. A random ID and a date say nothing about the person or the text of the request.

## Validation Commands
- `npm ci`
- `npm test`
- `npm run check`
- `npm run build`

### Task 1: Accept `declined` in `requests.json`
- [x] Extend `scripts/requests.js`: `declined` is optional; when present it is an object whose keys are request IDs (the same check as for `fulfilled`) and whose entries have exactly one field, `closed`, a real calendar date.
- [x] Reject an ID that is in both `fulfilled` and `declined`. Compare the IDs without regard to letter case, because the ID check accepts both cases.
- [x] Add tests to `test/requests.test.js`:
  - accepted: a file without `declined`, an empty `declined`, and a valid entry;
  - rejected: `declined` that isn't an object, a key that isn't a UUID, a missing `closed`, an impossible date such as `2026-02-30`, an unknown field, and an ID in both lists.
- [x] Describe `declined` in `docs/domain-rules.md` 2.8: the format, the rule about both lists, the 90 days, and that released apps ignore the field.
- [x] Privacy policy impact: the public file also lists the random IDs of declined requests and the dates they were closed. Confirmed on 2026-12-17; the policy text itself is updated by Task 2 of `docs/plans/completed/2026-12-18_privacy-policy-template-requests.md`.
- [x] Done when: all Validation Commands pass, the checks fail for each rejected case above, and the published site is built from a version that accepts `declined`.

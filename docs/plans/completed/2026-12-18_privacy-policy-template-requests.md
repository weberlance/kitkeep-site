# Plan: Privacy Policy for Template Requests

Updates the privacy policy, the support page, the store privacy forms and the app's own statements for "Request a template" and the "Your requests" list in the app. Written 2026-12-17.

Released app versions (up to 1.1.0) send no requests. Everything here must be in place **before the first app release that contains "Request a template"**.

Decisions for this plan:
- **One publication.** Template requests, the "Your requests" list and declined requests are released together, so the policy covers all of them in one update. Merging to `main` publishes the site, so the update is merged shortly before the app release, and before any declined request ID appears on the site.
- **Only public facts.** This repo is public. The plan says what the policy will tell users, not how the request system works inside. Internal details stay in the request system's own documentation.
- **No service names.** The policy, this plan, the tests and the docs describe the services by kind ("service providers", "an AI service") and never name them. The policy says that an AI service is used. It doesn't mention transfers outside the EU and doesn't offer a list of service providers on request. Decided 2026-12-18.
- **Who decides.** A checkbox that starts with "Manual:" needs the developer. An agent stops there and asks, and never ticks it on the developer's behalf. This plan isn't legal advice.

**What the policy may state** (nothing beyond this without asking the developer):

| Topic | Fact |
|---|---|
| When | Only when the user taps Send in "Request a template" |
| What is sent | The name and optional description the user typed, the app's language and version, and a random request ID |
| What isn't | No account, email address or device identifier |
| IP address | The service that receives the request sees it. KitKeep doesn't store it |
| Where the text goes | It is stored privately by a service provider and checked automatically by service providers, including an AI service, which may also draft a template from it |
| Review | The developer reviews every template before it is published |
| What is public | Not the text. A template made for a request is public. The site lists the random ID of each fulfilled request with its template and a date, and of each declined request with the date it was closed, for a limited time: about 90 days for declined requests |
| How long it is kept | Requests are deleted about 12 months after they are closed. Service providers may keep them for a limited time under their own terms |
| On the phone | The name, ID and date of each sent request, in the app's database, so a phone backup may include them. A request is removed once its template is available in the app and the user was told, or after 90 days, the next time More templates is opened |
| Results | While requests are waiting, opening More templates also downloads the public list of results from this site. No request ID or text is sent |
| Support emails | If a user includes a request ID in an email, the developer can tell that the request is theirs |

## Validation Commands
- `npm ci`
- `npm test`
- `npm run check`
- `npm run build`

### Task 1: Confirm the facts
- [x] Manual: the developer confirms that every fact in the table is still right, including the terms of the service providers behind it. Confirmed 2026-12-18, with the two corrections below.
- [x] Manual: the developer decides whether the policy also needs a legal basis and users' rights. The current policy covers neither. Get legal advice if unsure. Decided 2026-12-18: no section for either.
- [x] Manual: the developer confirms how a user asks for deletion: by emailing support with the request ID if they still have it, otherwise with the template's name and the approximate date. Confirmed 2026-12-18.
- [x] Correct the table where an answer differs. 2026-12-18: "What is public" now says "for a limited time: about 90 days for declined requests", because fulfilled entries are removed by hand after about 180 days; "How long it is kept" now adds that service providers may keep requests for a limited time under their own terms.
- [x] Done when: the developer has answered all three points and the table matches the answers.

### Task 2: The policy and the support page
- [x] Add a "Template requests" section to `src/pages/privacy.html`, after "More templates". Draft, to be adjusted to the answers of Task 1:

  > When you request a template, KitKeep sends the name and description you typed, the app's language and version, and a random request ID. It sends no account, email address or device identifier, so the request doesn't show who sent it. Please don't include personal details.
  >
  > The request is received and stored by service providers that KitKeep uses to run this feature. They see your phone's IP address when it arrives; KitKeep doesn't store it. The text is checked automatically, partly by an AI service, which may also draft a template from it. The developer reviews every template before it is published.
  >
  > Your text isn't published. To show you the result, this website publicly lists the random ID of each answered request: with its template, or, if the request was declined, with the date it was closed, for about 90 days.
  >
  > Requests are deleted about 12 months after they are closed. To ask about a request, or to have it deleted earlier, email the address below with the request ID if you still have it, otherwise with the template's name and the approximate date you sent it. An email with a request ID shows the developer that the request is yours.
  >
  > Your phone remembers the requests you sent, so that KitKeep can show you what happened to them. It forgets a request once its template is available to you, or after 90 days, the next time you open More templates.
- [x] Add what Task 1 decided about legal basis and rights, if anything.
- [x] "More templates": say that while a request is waiting for an answer, opening it also downloads the public list of results, and that no request ID is sent. Make clear that "KitKeep sends no account, identifier or kit data" is about these downloads.
- [x] "Backups": say that the app's data in a backup can include the requests the user sent.
- [x] "Your data": check that "nothing leaves your phone unless you do something that sends it" still reads correctly next to the new section. It stays true.
- [x] Set "Last updated" to the day the change is published. 18 December 2026, confirmed by the developer.
- [x] Add a question to `src/pages/support.html`, "What happens to a template I request?", with a short answer, how to ask about a request or have it deleted, and a link to the policy.
- [x] Update `docs/domain-rules.md` section 5: a "Template requests" point with the facts above, without naming service providers, the "More templates" and "Backups" points, and the "Checked against the app" date.
- [x] Extend the policy tests in `test/site.test.js`: the built policy mentions service providers, an AI service, declined requests, the 12 months and the 90 days. A check that no service is named doesn't belong here, because its list of names would be public.
- [x] Manual: the developer reads the whole policy and approves its text. Approved 2026-12-18.
- [x] Done when: all Validation Commands pass, the developer has approved the text, and the published policy shows the new section and date.

### Task 3: Store forms and the app's own statements
- [x] Manual: update the Play Console **Data safety** form. Keep what is already declared, and add:
  - App activity → Other user-generated content: collected, optional, for app functionality;
  - not processed ephemerally, because it is stored; encrypted in transit;
  - deletion can be requested, by email;
  - sharing: check Google's current definition of service providers before answering.

  Skipped by the developer on 2026-12-18: the form has no "Other user-generated content" option, so the Data safety form still describes the app without template requests. To be revisited before a release that sends requests.
- [x] Manual: update the **App Store privacy label** when the iOS app is released: User Content → Other User Content, for App Functionality, not linked to the user, not used for tracking. If that is later, leave it as an open item in the app repo's `docs/first-release-ios.md`. The iOS app isn't released yet: added to that open item on 2026-12-18.
- [x] In the app repo, correct `README.md`: "There's no account and no backend. All data stays on the device" is no longer true for template requests.
- [x] In the app repo, check `store-assets/store-listing.md`. "KitKeep saves your kits on your device and doesn't sync them to a KitKeep server" is about kits and stays true. Don't write "Everything stays on your phone" in the store notes of the new release, as 1.0.0 did. Checked 2026-12-18: the listing makes no claim that template requests break, so it is unchanged.
- [x] Done when: the published policy, the submitted Data safety form and the app repo's README all describe template requests the same way, and the first item of the app's `docs/release-checklist.md` ("The privacy policy matches the app") passes for the release that contains the feature.

  Closed by the developer on 2026-12-18 without this check passing: the policy and the README match, but the Data safety form wasn't updated (see above), and the release that contains the feature hasn't been made yet, so its release checklist hasn't run.

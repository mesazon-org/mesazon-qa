# QA website

Engineering counterpart of the [qa-website epic](../../pages/epics/10-qa-website.md) (issue 680). A plain HTML/CSS/JavaScript website that a tester runs on their own machine, next to the local stack, to try every product journey by hand and see each exact request and response. It adds no product behaviour and changes no gateway code, contract, middleware or config default.

## Status

In progress: L1 built (commit `9d67392`). Every decision below is agreed: issue 680 stage 2 answers 1a–10a, stage 3 answers 11a and 12a, product answers P1a–P5a and P6b, and the L1 round-1 answers (1b, 2a, 3a, 4, 5a, 6a, 7b, S1, S2). The slices are listed in the plan and tracked here.

**Docs for this feature are written by EM, not in Lead slices** (user decision, gate 2, confirmed in L1 round 1, answer 4). A Lead slice touches only its code and config files. After the user commits it, EM's post-slice doc update records the status, the facts the slice established, the user's corrections and the user's checklist ticks.

| Slice | Done | Remaining |
|---|---|---|
| L1 Skeleton: QA compose add-on, local web server, page shell | `compose/compose.qa.yaml`, `frontend/qa-website/nginx.conf`, `frontend/qa-website/index.html` (`9d67392`) | – |
| L2 Plumbing: request sender and display, session, router | – | all |
| L3 Sign up and onboarding | – | all |
| L4 Sign in and forgot password | – | all |
| L5 Choose or create an organization, Home | – | all |
| L6 Organization, logo upload, samples | – | all |
| L7 My account | – | all |
| L8 Customers | – | all |
| L9 Read customers or items from a file | – | all |
| L10 Catalogue | – | all |

## Scope

- **Owns:** `frontend/qa-website/` (pages, scripts, styles, web-server config, sample files) and `compose/compose.qa.yaml`.
- **Covers:** 43 Smithy requests and 4 Tapir uploads ([Requests](#requests)).
- **Excludes:**
  - health checks, the WhatsApp webhook, and the Customer Book and Catalogue batch adds;
  - real AI;
  - any deployed or shared environment;
  - automated browser tests ([Tests](#tests));
  - gateway changes of any kind, including CORS.
- **Boundary:** product behaviour, statuses and bodies are those of the linked feature docs. The website never checks input and never repeats a product rule.

## Requests

Every request goes to the same origin (`http://localhost:8090`), and the local web server forwards it unchanged to the gateway ([Local stack](#local-stack)). Auth key:

- **Basic:** `Authorization: Basic base64(UTF-8("email:password"))` built from the typed values.
- **Bearer:** `Authorization: Bearer <access token>` while the session holds one. The header is left out when none is held, so the product answers `401`.
- **Org:** `X-Organization-ID` is the selected organization ID exactly as held. It is left out when the ID was cleared, so the product answers `400`. A malformed ID gets the Smithy `500` ([Authentication](../project/authentication.md#route-hooks-and-dispatch)).

| Area (epic step) | Screen | Request | Auth |
|---|---|---|---|
| 1 | Sign up | `POST /signup/email` | none |
| 1 | Email code | `POST /signup/verify/email` | none |
| 1 | Password | `POST /onboard/password` | Bearer |
| 1 | Your details | `POST /onboard/details` | Bearer |
| 1 | Phone code (on open) | `GET /onboard/verify/phone-number` | Bearer |
| 1 | Phone code | `POST /onboard/verify/phone-number` | Bearer |
| 2 | Sign in | `POST /signin` | Basic |
| 3 | Forgot password | `POST /forgot/password` | none |
| 3 | Reset code | `POST /forgot/password/verify-otp` | none |
| 3 | New password | `POST /forgot/password/reset` | none |
| bar | Refresh token | `POST /token/refresh` | none (refresh token in body) |
| 4 | Create organization | `POST /organization-management/organization` | Bearer |
| 4 | Create organization: Check slug | `GET /organization-management/public/organization/uniqueness?slug=` | Bearer |
| 5 | Organization | `GET /organization-management/organization` | Bearer + Org |
| 5 | Edit organization | `PUT /organization-management/organization` | Bearer + Org |
| 5 | Edit organization: Check slug | `GET /organization-management/organization/uniqueness?slug=` | Bearer + Org |
| 5 | Hand over ownership | `PUT /organization-management/organization/owner` | Bearer + Org |
| 5 | Leave | `PUT /organization-management/organization/user/leave` | Bearer + Org |
| 5 | Archive organization | `PUT /organization-management/organization/archive` | Bearer + Org |
| 5 | Upload logo | `POST /organization-management/file/upload/image/logo` | Bearer + Org, upload |
| 6 | Customers, Show only chosen | `GET /customer-book/summary[?customerIDs=…]` | Bearer + Org |
| 6 | Add person | `POST /customer-book/individual` | Bearer + Org |
| 6 | Add business | `POST /customer-book/business` | Bearer + Org |
| 6 | Customer (person) | `GET /customer-book/individual/{customerID}` | Bearer + Org |
| 6 | Customer (business) | `GET /customer-book/business/{customerID}` | Bearer + Org |
| 6 | Edit person | `PUT /customer-book/individual/{customerID}` | Bearer + Org |
| 6 | Edit business and its contacts | `PUT /customer-book/business/{customerID}` | Bearer + Org |
| 6 | Archive | `PUT /customer-book/{customerID}/archive` | Bearer + Org |
| 6 | Check name | `GET /customer-book/uniqueness?…` | Bearer + Org |
| 6 | Read customers from a file | `POST /customer-book/file/ai/extract` | Bearer + Org, upload |
| 7 | Items, Show only chosen | `GET /catalogue/item/summary[?catalogueItemIDs=…]` | Bearer + Org |
| 7 | Add item | `POST /catalogue/item` | Bearer + Org |
| 7 | Item | `GET /catalogue/item/{catalogueItemID}` | Bearer + Org |
| 7 | Edit item | `PUT /catalogue/item/{catalogueItemID}` | Bearer + Org |
| 7 | Archive item | `PUT /catalogue/item/{catalogueItemID}/archive` | Bearer + Org |
| 7 | Archive variant | `PUT /catalogue/item/{catalogueItemID}/variant/{catalogueItemVariantID}/archive` | Bearer + Org |
| 7 | Check name, SKU or label | `GET /catalogue/item/uniqueness?…` | Bearer + Org |
| 7 | Upload image | `POST /catalogue/file/upload/image/item` | Bearer + Org, upload |
| 7 | Read items from a file | `POST /catalogue/file/ai/extract` | Bearer + Org, upload |
| 8 | Profile | `GET /user-management/user` | Bearer |
| 8 | Change name | `PUT /user-management/user` | Bearer |
| 8 | Change phone number | `PUT /user-management/user/phone-number` | Bearer |
| 8 | Phone change code | `PUT /user-management/user/phone-number/verify` | Bearer |
| 8 | Archive account | `PUT /user-management/user/archive` | Bearer |
| 8 | Archive account code | `PUT /user-management/user/archive/verify` | Bearer |
| 8 | Sign out | `PUT /user-management/user/sign-out` | Bearer |
| 8 | Change password | `PUT /user-management/user/password` | Bearer |

That is 47 requests. A list query (`customerIDs`, `catalogueItemIDs`) repeats its key once per chosen ID. The Lead confirms this form against the gateway with `curl` in the slice that builds it.

**Check buttons** (epic requirement 14). One press sends one request, containing only the value beside the button plus the identifiers of the record being edited:

- customer name: `name` and `customerType` from the form's kind, plus `customerID` on an edit;
- a business contact's full name (edit business only): `businessContactFullName` and `customerID`, plus `customerBusinessContactID` for an existing contact;
- item name: `name`, plus `catalogueItemID` on an edit;
- variant SKU or label: `sku` or `label`, plus `catalogueItemID` and `catalogueItemVariantID` on an edit.

An empty box is left out like any other, so the product's own refusal shows. For example, a label check on **Add item** is refused, because the product requires `catalogueItemID` with `label`.

## Local stack

Agreed: answers 3a, 4a and 5a. Built in L1 (`9d67392`).

- **`compose/compose.qa.yaml`** is an add-on layered on `compose/compose.yaml`. Plain `compose/compose.yaml` stays exactly as it is, so test mode is never on unless the QA command is used (epic non-functional 2, [Security: passcodes 4](../standards/security.md#passcodes)). The add-on does three things:
  - sets gateway `IS_DEV: "true"`, which accepts `123QWE` and skips every text message;
  - sets `AI_CLIENT_DATA_EXTRACTION_HOST: wiremock`, which uses the prepared fake AI answers;
  - adds the `qa-website` web server (`restart: always`, no `depends_on`: its upstreams are resolved per request).
  - Twilio needs no setting, because test mode never sends a text (`UserOnboardService` and `UserManagementService`, `ZIO.unlessDiscard(isDev || !isUnique)`).
- **Web server:** `nginx:1.30.9-alpine`, the stable line on nginx.org on 2026-12-11. The user confirmed keeping it (L1).
  - Published only on `127.0.0.1:8090`.
  - `frontend/qa-website/` is mounted read-only at `/usr/share/nginx/html/qa`, and `frontend/qa-website/nginx.conf` read-only as `/etc/nginx/conf.d/default.conf`, its only server config.
  - `/qa/nginx.conf` answers `404`, so the server's own config is not served (answer 7b).
  - `/qa` answers `301` to `/qa/` with a relative `Location`, because of `absolute_redirect off`, so the redirect stays on the published port (answer S1).
  - **Security headers** are sent on `/qa/` responses only, never on the forwarded product answers (answer 6a):
    - `Content-Security-Policy: default-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`;
    - `X-Content-Type-Options: nosniff`.
    - So pages may use only scripts and styles from their own files. No inline `<script>`, no `<style>` block, no `style="…"` attribute, no `on…=` handler attribute, and no `javascript:` link. Setting `element.style` from a script is allowed.
    - Requests go to the same origin only; pictures come from the same origin (`/s3/`), `blob:` or `data:`.
  - `server_tokens` keeps nginx's default, so nginx's own pages and `Server` header name its version (answer S2).
  - **Site:** `http://localhost:8090/qa/`, served with `Cache-Control: no-store`, so an edited script shows on reload.
  - **`/s3/…`** is forwarded to the storage mock `s3:9090`, with the `/s3` prefix removed ([Images](#images)).
  - **Everything else** is forwarded unchanged to `gateway:8080`: method, path, query, body and every request header. `proxy_pass` must carry no URI part, so the original request URI is passed as received, never normalised.
    - `Host` is forwarded as the browser sent it. The gateway never reads `Host`. `/s3/` keeps nginx's default `Host: s3:9090`, the host the links are signed for.
    - Per the nginx documentation (not checked here), nginx does not pass the upstream's `Date` and `Server` response headers. Those two headers in the panel are nginx's; every other response header is the product's.
  - **Limits:** the body limit is above the product's 20 MiB upload cap (`client_max_body_size 50m`), so the product's own refusal is reached. Header buffers are large enough for an over-2,000-character `X-Processing-Message` (`large_client_header_buffers 4 64k`). Read and send timeouts are `600s`, above the AI client's worst case of 3 minutes × 3 attempts plus retry delays.
  - **Upstreams** are resolved through Docker's DNS (`resolver 127.0.0.11`), with the upstream held in a variable. The server then starts even when the gateway is down and follows a restarted gateway. A down gateway shows as the server's `502`, like any answer.
- **Start** (verified in L1):
  1. `sbt "gateway-core/Docker/publishLocal; wiremock/Docker/publishLocal"`. This builds the two local images and took about 2 minutes. It can be skipped when both `local/gateway-core:latest` and `local/wiremock:latest` exist and are recent enough.
  2. `docker compose -f compose/compose.yaml -f compose/compose.qa.yaml up -d postgres flyway mailhog s3 wiremock gateway qa-website`
  3. Open `http://localhost:8090/qa/`. MailHog is `http://localhost:8025`.
  - WhatsApp (`waha`) is not started. The gateway is ready without it: `GET http://localhost:8082/readiness` → `204` (L1).
- **Stop:** `docker compose -f compose/compose.yaml -f compose/compose.qa.yaml down`. It keeps `compose/postgres_data`.
- **Data:** the QA stack shares the local `compose/postgres_data` volume with the ordinary local stack.
- **Verified in L1** (images built 2026-12-11 from `69e4d32`):
  - a malformed sign-up email through the web server → `400 VALIDATION_ERROR` with path `/email`;
  - the sign-in `401` carries no `WWW-Authenticate` header;
  - with the gateway stopped, the web server answers its own `502` HTML page;
  - `/s3/` reaches the storage mock (`200`, bucket list). Swapped presigned links are checked in L6.

## Flow and decisions

### Files

Plain HTML, CSS and JavaScript with ES modules loaded straight by the browser (answer 1a). There are no npm, framework, bundler or build steps, and nothing new is added to sbt or CI. `frontend/**` is already skipped by `pipeline-gateway-ci.yml` (answer 2a). The planned layout is one file per concern:

| File | Owns |
|---|---|
| `index.html`, `style.css` | page shell: a fixed layout that scripts fill and never rebuild (answer 5a). Ids: `session-bar`, `session-email`, `session-organization`, `session-role`, `session-refresh-token`, `session-clear`, `session-switch-organization`, `session-edit-organization-id`, `menu`, `screen`. |
| `js/app.js` | hash router, menu of every screen, start-up |
| `js/http.js` | building and sending a request, the exchange record, token hiding, the **Show request / response** panel, the header-text notice |
| `js/session.js` | tab session, session bar and its four buttons, next-screen rules |
| `js/form.js` | input rules, list sections, field-error placement by path, Check buttons |
| `js/upload.js` | file or sample picker, the sample list, upload sending, image display |
| `js/screens/*.js` | one module per area: `sign-up`, `sign-in`, `forgot-password`, `organizations`, `organization`, `account`, `customers`, `file-reading`, `catalogue` |

### Request building

The website checks nothing (epic requirement 3; answer 6a). It sends:

1. **Text box:** an empty box is left out of the request. A filled box is sent as the typed text, untrimmed.
2. **Number box** (price amount, quantity values): when the text is a plain decimal (`^-?\d+(\.\d+)?$`), it is written into the JSON as a number literal **with exactly the typed digits**. Otherwise it is sent as the typed string, which the product refuses as unreadable.
   - Never pass a number through JavaScript `Number`: `JSON.stringify(Number("12.50"))` gives `12.5`, and long decimals lose digits.
3. **Yes/no** (`isDefault`): a tick box sent as `true` or `false`.
   - In the `emails` and `phoneNumbers` lists, the **Default** tick of the first row the tester types in is ticked automatically, while no row is ticked. Once the tester changes any **Default** tick in that list themselves, nothing is ticked automatically any more, so a list with no default can still be sent.
4. **Phone country code** (`phoneCountryCode`, every phone number group): a drop-down of common codes (`+357` Cyprus, `+44` United Kingdom, then a few others), an empty choice that sends nothing, and **Other (type it)**, which opens a box whose text is sent as typed. The drop-down does not mark which regions the product supports; the product's own refusal shows.
5. **Fixed choices** (currency, selling unit, customer kind, role, language, item status, address type): a drop-down of the product's values plus an empty choice, which sends nothing. Unknown values cannot be sent; that is accepted (answer 6a).
6. **Clear it:** on edit forms, each field the product accepts as `null` (`@nullable`, for example an item's `description`, a customer's `taxID`) has a **clear it** tick that sends `null`.
7. **Identifiers the tester needs** (`otpID`, the selected organization ID, record IDs in addresses) are shown and editable, prefilled from the last answer that gave them. Tokens are never shown and never editable (`resetPasswordToken` is held only in memory).
8. **Lists** (answer 11a): a list with no rows is left out, like an empty box. Each row is sent as an object of its filled fields, by rules 1–7; a row with nothing filled is sent as `{}`, and the tester removes rows they do not want.
   - **Replace-type lists on edit forms** get a **replace this list** tick: organization and customer `emails`, `phoneNumbers` and `addresses`. Ticked, the list is sent with its rows as they stand, or `[]` when there are none. Unticked, it is left out, so the product keeps the stored list.
   - **Add-type and change-type lists** are only their rows and are left out when empty: `variantsInsert`, `variantsUpdate`, `customerBusinessContactsInsert`, `customerBusinessContactsUpdate`, `customerBusinessContactsArchive`, `usersUpdate`, `usersArchive`, and every list on an add form.
   - *Example:* Edit person with the tick off and no email rows sends no `emails`, so the emails stay. The tick on with no rows sends `"emails": []`, so all emails are removed. Add item with no variant rows sends no `variants`, and the product refuses it, pointing at `/variants`.
9. **Edit forms** (answer 12a): every edit form starts empty. The record's current values are shown just above it, read from the record's screen. Only what the tester types or ticks is sent. Edit forms are Edit organization, Edit person, Edit business and its contacts, Edit item and Change name.
   - A row in a change-type list carries the identifier of the stored entry it changes, such as `customerBusinessContactID`, `catalogueItemVariantID` or `userID`. The tester picks that entry from the current values shown above, and the identifier is prefilled and editable (rule 7).
   - *Example:* renaming an item sends only `{"name": "Olive Oil 1L"}`.
10. **Sending:** one press sends one request. The only automatic requests are:
   - the read a data screen makes when it opens (Organization, Customers, Customer, Items, Item, Profile), each with a **Reload** button;
   - the **Phone code** lookup the epic names.
   - Nothing retries, refreshes or polls.

### Header text the browser cannot send

Answer 7a. This is the website's only message of its own. Browsers accept header values only in Latin-1, with no control characters, and stop the request before it leaves. Headers are built before sending: `X-File-Name`, `X-Processing-Message` and `X-Organization-ID`. Basic credentials are never blocked: they are UTF-8 encoded, then base64, which is plain ASCII. Encode with `TextEncoder`; `btoa` on raw text throws for letters beyond Latin-1. When building them fails, the website sends nothing and shows beside the field:

> Your browser cannot send this text in a request header, so nothing was sent.

- A Greek or Cyrillic processing message or file name hits this notice. Rename the file, or use a command-line tool.
- Browsers also strip leading and trailing spaces from header values. The product trims these headers anyway.
- Unverified: whether the gateway reads Latin-1 letters such as `é` in a header exactly, and whether it decodes Basic credentials as UTF-8. The Lead checks the Basic case in L4 and the file name in L6, and records the results here.

### Showing answers

Epic requirements 3 and 4, non-functional 3, and P1a and P2a.

- **Readable result:** a short summary of the answer, for example "Created organization 0193…" or "Slug is taken". Below it is the closed **Show request / response** panel, which holds:
  - method and full URL sent;
  - every request header sent;
  - the body sent: the exact JSON text, indented. For an upload, the file name, size and type instead of the bytes;
  - status code and text;
  - every response header returned. The origin is the same, so all are readable;
  - the body returned, as the exact text returned and indented, or `(no body)` for `204` and the gateway's empty `500`.
- **Exact text:** indentation must not change any value. Re-indent the text without parsing it into JavaScript numbers.
  - Readable results may parse the body, so a price `12.50` can show as `12.5` there. The panel always shows the exact digits.
- **Hidden values** (epic non-functional 3):
  - The values of `accessToken`, `refreshToken` and `resetPasswordToken` become `<hidden>`, wherever they sit in a body sent or returned.
  - The whole `Authorization` header value becomes `<hidden>`, for both Basic and Bearer.
  - Passwords and codes are shown as typed (P1a).
  - Tokens are never written to the URL or the console.
- **Field errors:** each `invalidFields[].path` (a JSON Pointer, [Error responses](../../pages/error-responses.md#field-paths)) is shown beside the input bound to exactly that path. A list-level path (`/emails`, `/variants`) is shown beside that list's section. The product sends no reason per field ([Security: information leakage 4](../standards/security.md#information-leakage)), so the marker shows the path and the product's `message`.
  - A path with no matching input is listed in the result area and never dropped. Examples: `/variants/1/attributes/Colour`, and the uniqueness query paths `/name` and `/sku`.
  - To find an attribute input, decode `~1` as `/` and `~0` as `~`.
- **Rendering:** every value from an answer, including nginx error pages, is rendered as text, never as HTML. Stored names come back from the product, and the session tokens sit in tab storage, so this is what stops script injection.
- **Nothing reached the product:** when `fetch` itself fails, the result reads "Nothing reached the product: <browser error>".

### Session

Epic requirements 5, 6, 8 and 13, and P3a.

- **Storage:** the session is kept in `sessionStorage`, for this browser tab only. It holds:
  - the access and refresh tokens;
  - the email typed at sign up or sign in;
  - the organization list (ID, name, slug, role);
  - the selected organization ID;
  - each flow's pending `otpID`.
  - Browsers copy this storage when a tab is duplicated, so a duplicated tab starts with the same session.
- **Changes:** the session changes only after a `2xx`, and only through these actions:

| Action | Session change | Next screen |
|---|---|---|
| Email code (sign-up verify) | tokens; the email typed at **Sign up**; empty organization list | by onboard stage |
| Sign in | tokens; the typed email; organization list from the answer | by onboard stage, then the organization rule |
| Onboarding steps | none (stage from the answer) | by onboard stage |
| Refresh token | both tokens replaced | stays |
| Create organization | adds `{organizationID from the answer, typed name, typed slug, Owner}` and selects it | Home |
| Edit organization with a new name | that organization's name (P3a) | stays |
| Hand over ownership | own role becomes Admin | stays |
| Leave, Archive organization | that organization is removed; when it was selected, the organization rule picks again | organization rule |
| Change password | both tokens replaced from the answer | stays (Profile reachable) |
| Sign out, Archive account code | session emptied | Sign in |
| Switch organization (bar) | none | Choose organization |
| Edit organization ID (bar) | selected ID set to the typed text, any text; the bar shows that ID with name and role blank when it is not in the list | stays |
| Clear session (bar) | session emptied | stays |

- **Failed actions:** a failed action, including a failed **Refresh token**, leaves the session as it was.
- **Forgot password:** changes nothing in the session. The product's own effect, ending every other session, shows on the next refused request.
- **Own role:** changes only through the actions above, or by signing in again (epic requirement 13).
- **Onboard stage → screen:**
  - `EmailVerified` → **Password**
  - `PasswordProvided` → **Your details**
  - `PhoneVerification` → **Phone code**
  - `PhoneVerified` → the organization rule
- **Organization rule:**
  - no organizations → **Create organization**;
  - one → selected, then **Home**;
  - several → **Choose organization**.
- **Router:** every screen has its own `#/…` address, and the menu lists them all (epic requirement 9). A customer's address carries its kind, so the right read is chosen when the screen is opened directly.

### Uploads and samples

Epic requirements 11 and 12, and P4a and P5a.

- **Request:** each upload sends the raw file bytes with `Content-Type: application/octet-stream` (as the acceptance `GatewayClient` does), plus:
  - `X-File-Name` = the picked or sample file's name;
  - `X-Organization-ID`;
  - `X-Catalogue-Item-ID` for an item image;
  - `X-Processing-Message` only when that box is not empty.
- **Samples:** byte-for-byte copies of `backend/gateway/it/src/test/resources/assets-test/`, kept under the source folder's name so names and contents stay traceable. They are not hand-written; the slice that adds them lists them.

| Sample file | Source | Offered on |
|---|---|---|
| `samples/organization/image-1.jpeg` | `OrganizationManagementFileApiSpec/image-1.jpeg` | Upload logo |
| `samples/organization/malformed-1.png` | `OrganizationManagementFileApiSpec/malformed-1.png` (PNG signature, broken image) | Upload logo |
| `samples/catalogue/image-1.jpeg` | `CatalogueFileApiSpec/image-1.jpeg` | Upload image, Read items |
| `samples/catalogue/malformed-1.png` | `CatalogueFileApiSpec/malformed-1.png` (5 bytes of text named `.png`) | Upload logo, Upload image |
| `samples/catalogue/malformed-2.png` | `CatalogueFileApiSpec/malformed-2.png` (PNG signature, broken image) | Upload image |
| `samples/catalogue/pdf-1.pdf`, `spreadsheet-1.csv`, `spreadsheet-2.xlsx`, `spreadsheet-3.xls`, `compressed-1.zip` | `CatalogueFileApiSpec/` | Read items |
| `samples/customer-book/image-1.jpeg`, `pdf-1.pdf`, `spreadsheet-1.csv`, `spreadsheet-2.xlsx`, `spreadsheet-3.xls`, `compressed-1.zip` | `CustomerBookFileApiSpec/` | Read customers |
| `samples/customer-book/image-2.webp` | `CustomerBookFileApiSpec/image-2.webp`, the only valid WEBP | Upload logo, Upload image, Read items, Read customers |

There is no valid PNG test file, so there is no PNG sample. A PNG is picked from the computer (P4a). The ZIP is the "type that is not accepted" sample (P5a). The sample list lives in `js/upload.js`, because a static server does not list folders.

- **Fake AI:** WireMock answers any Catalogue or Customer Book extraction with a fixed answer, and a PDF with its own fixed answer (`backend/wiremock/mappings/ai-client-responses-*-acceptance.json`). Acceptance proves success for JPEG, PDF, CSV, XLS and XLSX. The Lead checks WEBP on Read items in L9.
  - A processing message containing a stub keyword makes the fake answer fail or change on purpose. The keywords are listed in `backend/wiremock/mappings/`, for example `AI_CLIENT_SPEC_ERROR` → `500`. The website offers no control for this, and the epic wording stays as it is (P6b).

### Images

Answer 5a. The product returns presigned links such as `http://s3:9090/organization-media/…`, because compose sets `S3_CLIENT_ORGANIZATION_MEDIA_URI: http://s3:9090`, and a browser on the host cannot resolve `s3`.

- To draw a picture, the website swaps the leading `http://s3:9090/` for `/s3/`. The panel and readable text still show the link exactly as returned.
- That the storage mock serves the swapped link without checking its signature is unverified. The Lead checks it in L6.

### Accepted limitations

These are written down rather than fixed:

- **Unreachable success paths** (answer 10a). No organization can have a second member, because adding people is not built. These paths are therefore not checkable by hand:
  - Hand over ownership success;
  - Leave success;
  - role changes and user removal in **Edit organization**;
  - refusals that need an Admin or User role.
  - The screens are built as the epic says.
- **Token storage:** tokens in `sessionStorage` can be read by any script on `localhost:8090`. That is accepted for a local-only tool; rendering as text ([Showing answers](#showing-answers)) is the guard.
- **Rejected uploads:** an upload refused before its body is read (a bad token, for example) can close the connection ([Authentication: rejected request bodies, gap](../project/authentication.md#rejected-request-bodies)). Through the web server, this may show as a `502` rather than the product's `401`/`403`.
- **Oversized uploads:** uploads over 20 MiB can hang ([Known issues](../known-issues.md#oversized-tapir-upload-can-hang-the-request-instead-of-failing-fast)) until the 600 s timeout.
- **Basic prompt:** if a `401` ever carries `WWW-Authenticate: Basic`, browsers may pop a login prompt. Verified in L1: the sign-in `401` carries no such header.

## Key files and config

- `compose/compose.qa.yaml`: the add-on above.
- `frontend/qa-website/nginx.conf`: the web-server rules above.
- `frontend/qa-website/` is described in [Files](#files).
- No gateway config default changes. The values used come from `backend/gateway/core/src/main/resources/application.conf`:
  - `IS_DEV`;
  - `AI_CLIENT_DATA_EXTRACTION_HOST`;
  - the 20 MiB upload caps;
  - the AI request timeout of 3 minutes, with 2 retries.

## Tests

Agreed exception (answer 8a): the website has no automated tests (epic out of scope). Its proof is the manual checklist below, which is its "failing tests":

- Every row starts unticked.
- Each slice report names the rows it makes pass.
- The user runs them in a browser after the slice.
- EM records the user's ticks in this table in the post-slice doc update.

**Machine checks** the Lead runs in every slice it affects:

- `docker compose -f compose/compose.yaml -f compose/compose.qa.yaml config -q`;
- `docker compose -f compose/compose.yaml -f compose/compose.qa.yaml run --rm --no-deps qa-website nginx -t`;
- `node --check <file>` on every JavaScript file the slice changed (exit `0`). Node.js comes from the tester's own install (v26 via nvm, on the login-shell `PATH`). It is used only for this syntax check: there is no `package.json` and nothing is installed with npm (user decision, issue 680). This checks syntax only, not behaviour;
- `curl` of `http://localhost:8090/qa/` and of each changed script (`200`);
- one product request through the web server, for example `POST /signup/email` with a malformed email → `400 VALIDATION_ERROR`.

There is no `sbt` check: no Scala, Smithy or build file changes.

**Running the stack for checks** (user decisions, L1 round 1):

- **Docker:** when Docker is not running, the Lead may start it with `open -a Docker` (answer 1b).
- **Images:** use the existing local images `local/gateway-core:latest` and `local/wiremock:latest`, whatever their age, and report their build dates. Build only an image that is missing (answer 2a).
- **Running containers:** if any container of the `compose` project (the ordinary local stack or the QA stack) is already running, stop and report it, rather than replacing or restarting it (answer 3a).
- **After the checks:** leave the QA stack running and give the user the stop command `docker compose -f compose/compose.yaml -f compose/compose.qa.yaml down` (answer 3a).

**Manual checklist** (epic scenarios; `n/c` = not checkable by hand, answer 10a). The epic, [qa-website](../../pages/epics/10-qa-website.md), holds the full scenario text.

| ID | Scenario (short) | Slice | Passed |
|---|---|---|---|
| 1.1 | New email signs up end to end with `123QWE`, ends on Create organization | L3, L5 | [ ] |
| 1.2 | Emailed code copied from MailHog | L3 | [ ] |
| 1.3 | Wrong code refused, screen stays | L3 | [ ] |
| 1.4 | Malformed email or phone: message beside the field | L3 | [ ] |
| 1.5 | New code before the resend timer: answer shown | L3 | [ ] |
| 1.6 | Password opened with no session: refusal shown | L3 | [ ] |
| 2.1 | Stopped after password, signs in: Your details | L4 | [ ] |
| 2.2 | One organization: selected, Home | L5 | [ ] |
| 2.3 | Several organizations: Choose organization | L5 | [ ] |
| 2.4 | No organization: Create organization | L5 | [ ] |
| 2.5 | Wrong password: refusal, no session stored | L4 | [ ] |
| 3.1 | Reset with `123QWE`, ends on Sign in, new password works | L4 | [ ] |
| 3.2 | Wrong reset code refused, screen stays | L4 | [ ] |
| 4.1 | Create organization: selected as Owner, Home | L5 | [ ] |
| 4.2 | Taken slug: check says taken, create refused | L5 | [ ] |
| 4.3 | Switch organization: later requests use it | L5 | [ ] |
| 5.1 | Sample logo uploaded and shown | L6 | [ ] |
| 5.2 | Broken sample image refused | L6 | [ ] |
| 5.3 | Made-up organization ID: Organization refused | L6 | [ ] |
| 5.4 | Cleared organization ID: Organization refused | L6 | [ ] |
| 5.5 | Owner archives the only organization: gone from bar, Create organization | L6 | [ ] |
| 6.1 | Person, then business with two contacts, both listed | L8 | [ ] |
| 6.2 | Taken customer name: check says taken, add refused | L8 | [ ] |
| 6.3 | Contact with malformed email: message beside that contact's email | L8 | [ ] |
| 6.4 | Each accepted sample read: prepared suggestions | L9 | [ ] |
| 6.5 | ZIP sample read: refusal shown | L9 | [ ] |
| 7.1 | Item with two variants, sample image uploaded, listed with image | L10 | [ ] |
| 7.2 | Broken sample image refused | L10 | [ ] |
| 7.3 | Only remaining variant archived: refusal shown | L10 | [ ] |
| 7.4 | Each accepted sample read: prepared suggestions | L9 | [ ] |
| 8.1 | Phone changed with `123QWE`, Profile shows it | L7 | [ ] |
| 8.2 | Wrong current password: refusal shown | L7 | [ ] |
| 8.3 | Refresh token: renewed, tokens hidden in the panel | L4 | [ ] |
| 8.4 | Password changed: still signed in, Profile opens | L7 | [ ] |
| 8.5 | Sign out: bar empty, Sign in opens | L7 | [ ] |
| n/c | Hand over ownership success, then role shows Admin | L6 | n/c |
| n/c | Leave success, then the organization rule | L6 | n/c |
| n/c | Role change and user removal in Edit organization | L6 | n/c |

**Technical checks** (EM-proposed rows proving rules in this doc; for the user to keep or strike at the plan gate):

| ID | Check | Slice | Passed |
|---|---|---|---|
| T1 | No token or Basic credential appears anywhere on screen, including the panel | L2–L4 | [ ] |
| T2 | A Greek processing message shows the header notice, and nothing is sent | L9 | [ ] |
| T3 | Edit organization with a new name updates the bar (P3a) | L6 | [ ] |
| T4 | A price typed as `12.50` is sent with exactly those digits | L10 | [ ] |
| T5 | Plain `docker compose -f compose/compose.yaml config` sets no `IS_DEV` and no AI host (machine check) | L1 | [x] machine-checked by the Lead in L1, and accepted with the user's approval of the L1 report, which showed the result (8a: a machine-check row needs no browser run) |

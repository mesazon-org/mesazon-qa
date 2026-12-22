---
title: qa-website
---

# qa-website

> **Status: not built yet.** Agreed for issue 680. Nothing on this page exists yet; it describes the website the team has asked for.

### Overview

A basic website the team uses on their own machine to try every product journey by hand: signing up, signing in, recovering a password, setting up an organization, keeping customers and catalogue items, uploading files, reading files with the AI, and looking after the account. It behaves like a plain, simple version of the real app, and for every action it also shows exactly what was sent and what came back, so a tester can check both the journey and the precise answer.

```mermaid
flowchart LR
    In([Signed in or verified]) --> Stage{How far through onboarding?}
    Stage -->|Email verified| Pw[Password]
    Stage -->|Password set| Det[Your details]
    Stage -->|Waiting for phone code| Ph[Phone code]
    Stage -->|Finished| Org{Organizations?}
    Org -->|None| Create[Create organization]
    Org -->|One| Home[Home]
    Org -->|Several| Choose[Choose organization] --> Home
    Create --> Home
```

### Related / Out of scope

- **Related** — [User Onboarding]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}), [Forgot Password]({{ site.baseurl }}{% link epics/02-forgot-password.md %}), [Sign In]({{ site.baseurl }}{% link epics/03-sign-in.md %}), [Organization Onboarding]({{ site.baseurl }}{% link epics/04-organization-onboarding.md %}), [Customer Book]({{ site.baseurl }}{% link epics/05-customer-book.md %}), [Catalogue]({{ site.baseurl }}{% link epics/06-catalogue.md %}), [Organization Management]({{ site.baseurl }}{% link epics/08-organization-management.md %}) and [User Management]({{ site.baseurl }}{% link epics/09-user-management.md %}). The website uses their steps exactly as those epics describe them. It adds no product behaviour and changes none.
- **Related** — [AI Response Performance]({{ site.baseurl }}{% link epics/07-ai-response-performance.md %}). That is where the quality of the AI's reading is checked. This website never uses the real AI.
- **Out of scope** — The two health checks and the WhatsApp message webhook. They are called by machines, not people.
- **Out of scope** — Saving the results of an AI extraction from the extraction screen.
- **Out of scope** — Adding several customers, or several catalogue items, in one request. The product can do it, but the website adds one customer or one item at a time (user decision, issue 680).
- **Out of scope** — Any shared or deployed environment. The website runs only on a tester's own machine.
- **Out of scope** — Automated tests of the website. It is proven by following each step's checklist by hand.
- **Not built yet** — Adding people to an organization. It does not exist in the product ([Organization Management]({{ site.baseurl }}{% link epics/08-organization-management.md %})), so the website does not offer it.

### Requirements across the epic

#### Functional

1. The website covers the product requests in the epics linked above: 43 ordinary requests plus 4 uploads (organization logo, item image, reading customers from a file, reading catalogue items from a file). The only ordinary requests it leaves out are the two that add several customers or several items at once.
2. It looks and behaves like a basic version of the real app, with screens a person moves through. It is plain, with nothing beyond what makes it usable.
3. The website checks nothing itself. It sends exactly what was typed and shows the product's answer. When the product refuses a form, each failing field's message is shown beside that field, placed by the field path the product returns ([Error responses]({{ site.baseurl }}{% link error-responses.md %}#validation-errors)). The one exception is text the browser cannot send in a request header, such as a file name or a file-reading message with non-Latin characters: the website shows its own notice and sends nothing.
4. Every action shows a readable result, and under it a closed **Show request / response** section that opens with one click. It shows the method, the address, the request headers sent, the body sent, the status code, the response headers returned and the body returned. Passwords and codes in a body are shown as typed. Every token, wherever it sits in a body, is hidden, and so is the whole value of the sign-in header (the email and password at sign in, and the token on every other request).
5. A thin session bar is always shown at the top. It shows the email used to sign in or sign up, the selected organization and the person's role there. It has four buttons: **Refresh token**, **Clear session**, **Switch organization** and **Edit organization ID**.
6. The session (the sign-in tokens and the selected organization) is kept for the browser tab only and sent with every request that needs it. It is renewed only when the tester presses **Refresh token**. Nothing renews it automatically, so an expired session shows its refusal like any other.
7. After signing in, verifying the sign-up email, or finishing an onboarding step, the website opens the next screen by itself, as in the diagram above. Unfinished onboarding opens the next missing step. Finished onboarding with no organization opens **Create organization**. Otherwise it opens **Home**.
8. Organization choice works like this:
   - With one organization, it is selected automatically.
   - With several, **Choose organization** lists them by name and role.
   - A newly created organization becomes the selected one.
   - **Edit organization ID** lets the tester type any ID, including a wrong one.
9. A menu always lists every screen, so a tester can open a screen out of order and see the product refuse it.
10. Codes: the local stack runs in test mode. The fixed code `123QWE` is accepted wherever the product asks for a code: the sign-up email, the onboarding phone, forgot password, a phone change and archiving the account. Emailed codes still arrive in the local test mailbox (MailHog), and every screen waiting for an emailed code links to it. No text messages are sent.
11. Every upload screen lets the tester pick any file from their computer, or one of the ready-made samples. The samples are copies of the product's own test files:
    - **Upload logo** and **Upload image**: the valid JPEG and WEBP files only. There is no valid PNG sample; a PNG is picked from the computer.
    - **Read customers from a file** and **Read items from a file**: one per accepted file type, plus a ZIP file, a type that is not accepted.
    - **Upload logo** and **Upload image** also offer the broken PNG images, which the product should refuse.
12. Reading a file with the AI always uses prepared fake answers, never the real AI. An extraction succeeds with a prepared answer that does not reflect what is in the file. There is no way to make it fail.
13. After an action that ends or changes the session, the website updates what it holds by itself:
    - **Sign out** and **Archive account** clear the session and open **Sign in**.
    - **Change password** keeps the new session the product returns, so the tester stays signed in.
    - **Leave** and **Archive organization** remove that organization from the list. The next screen follows requirement 8: **Choose organization**, or **Create organization** if none are left.
    - **Hand over ownership** shows the tester's role as Admin.
    - **Edit organization** that sent a new name shows that name in the session bar at once, once it succeeds.

    The tester's own role changes on screen only through the actions above, or by signing in again.
14. Every "is this free" check (slug, customer name, item name, SKU and label) runs only when the tester presses its **Check** button next to the field. One press sends one check and shows whether the value is free or taken.

#### Non-functional

1. The website runs only on a tester's machine, next to the local stack. It is never deployed.
2. The fixed code `123QWE` works only because the local stack runs in test mode. That mode must never be on anywhere else.
3. Tokens, and the value of the sign-in header, are never shown on screen, including in the request / response section.

### User flow

The website is not one journey. Its screens are grouped into eight areas, and the menu reaches them all:

1. [Sign up and onboarding](#1-sign-up-and-onboarding)
2. [Sign in](#2-sign-in)
3. [Forgot password](#3-forgot-password)
4. [Choose or create an organization](#4-choose-or-create-an-organization)
5. [Organization](#5-organization)
6. [Customers](#6-customers)
7. [Catalogue](#7-catalogue)
8. [My account](#8-my-account)

### Prerequisites

- The local stack is running in test mode, with the AI pointed at the prepared fake answers. How to start it is in the engineering docs.
- [User Onboarding]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}#prerequisites) explains the onboard stages that decide where requirement 7 sends someone.
- [Organization Onboarding]({{ site.baseurl }}{% link epics/04-organization-onboarding.md %}#prerequisites) explains the roles (Owner, Admin, User) that decide which actions the product allows.

Each step below lists its screens, then its **Business Scenarios**, which double as the manual checklist: do the scenario, and check that the website shows what the right-hand column says.

### 1. Sign up and onboarding

**Who can reach this step: anyone.** The product itself decides which screens accept the person.

- **Sign up**: an email address ([User Onboarding step 1]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}#1-user-signs-up)). Opens **Email code**.
- **Email code**: the code from the mailbox, or `123QWE` ([step 2]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}#2-user-verifies-email)). Starts the session and moves on by requirement 7.
- **Password** ([step 3]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}#3-user-provides-password)). Opens **Your details**.
- **Your details**: full name and phone number ([step 4]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}#4-user-provides-details)). Opens **Phone code**.
- **Phone code**: when opened, looks up the waiting code, its time left and its resend timer, because the code check needs that code ([step 5]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}#5-user-verifies-phone-number) requirement 3). Takes `123QWE` and moves on by requirement 7. **Send a new code** goes back to **Your details**.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. A new email signs up end to end with `123QWE` at both codes | - Each screen opens the next by itself - Ends on **Create organization** - The session bar shows the email |
| 2. The emailed code is copied from the mailbox instead | - Accepted the same way |
| 3. A wrong code is entered | - The product's refusal is shown - The screen stays open |
| 4. A malformed email or phone number is sent | - The product's message is shown beside that field |
| 5. A new code is asked for before the resend timer runs out | - The product's answer is shown as it comes back |
| 6. **Password** is opened from the menu with no session | - The product's refusal is shown |

#### Requirements

1. These screens use the steps of [User Onboarding]({{ site.baseurl }}{% link epics/01-user-onboarding.md %}) unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of the linked User Onboarding steps; the website adds no fields.

**Outcome**

- After **Email code**, the person is signed in on this tab, and the session bar shows them.

#### Http Error Responses

As in the linked User Onboarding steps. The website shows each one as requirements 3 and 4 describe.

### 2. Sign in

**Who can reach this step: anyone.**

- **Sign in**: email and password ([Sign In]({{ site.baseurl }}{% link epics/03-sign-in.md %}#1-user-signs-in)). Starts the session and moves on by requirements 7 and 8.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. Someone who stopped after setting a password signs in | - Opens **Your details** |
| 2. Someone with finished onboarding and one organization signs in | - That organization is selected - Opens **Home** |
| 3. Someone with several organizations signs in | - Opens **Choose organization** |
| 4. Someone with finished onboarding and no organization signs in | - Opens **Create organization** |
| 5. A wrong password is entered | - The product's refusal is shown - No session is stored |

#### Requirements

1. This screen uses [Sign In]({{ site.baseurl }}{% link epics/03-sign-in.md %}) unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of Sign In; the website adds no fields.

**Outcome**

- The person is signed in on this tab, and the session bar shows them and the selected organization.

#### Http Error Responses

As in [Sign In]({{ site.baseurl }}{% link epics/03-sign-in.md %}#http-error-responses), shown as requirements 3 and 4 describe.

### 3. Forgot password

**Who can reach this step: anyone.**

- **Forgot password**: an email address ([Forgot Password step 1]({{ site.baseurl }}{% link epics/02-forgot-password.md %}#1-user-requests-a-reset-code-by-email)). Opens **Reset code**.
- **Reset code**: the code from the mailbox, or `123QWE` ([step 2]({{ site.baseurl }}{% link epics/02-forgot-password.md %}#2-user-verifies-the-reset-code)). Opens **New password**.
- **New password** ([step 3]({{ site.baseurl }}{% link epics/02-forgot-password.md %}#3-user-sets-a-new-password)). Opens **Sign in**.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. A tester resets the password with `123QWE` | - Ends on **Sign in** - The new password works there |
| 2. A wrong code is entered | - The product's refusal is shown - The screen stays open |

#### Requirements

1. These screens use [Forgot Password]({{ site.baseurl }}{% link epics/02-forgot-password.md %}) unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of the linked Forgot Password steps; the website adds no fields.

**Outcome**

- The password is changed. The tester signs in again on **Sign in**.

#### Http Error Responses

As in the linked Forgot Password steps, shown as requirements 3 and 4 describe.

### 4. Choose or create an organization

**Who can reach this step: anyone signed in.** The product refuses people who have not finished onboarding.

- **Choose organization**: the organizations from the sign-in answer, by name and role. Picking one selects it and opens **Home**.
- **Create organization** ([Organization Onboarding step 1]({{ site.baseurl }}{% link epics/04-organization-onboarding.md %}#1-user-creates-an-organization)), with **Check slug** ([Organization Management step 3]({{ site.baseurl }}{% link epics/08-organization-management.md %}#3-user-checks-whether-a-slug-is-free)). The new organization becomes selected, then **Home** opens.
- **Home**: the menu of every screen.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. A tester creates an organization | - It becomes the selected organization, with role Owner - Opens **Home** |
| 2. A slug that is already taken is checked, then used | - The check reports it taken - The create is refused, and the product's answer is shown |
| 3. A tester switches organization from the session bar | - Later requests act on the newly chosen one |

#### Requirements

1. These screens use the linked steps unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of the linked steps; the website adds no fields.

**Outcome**

- An organization is selected, and every organization screen acts on it.

#### Http Error Responses

As in the linked steps, shown as requirements 3 and 4 describe.

### 5. Organization

**Who can reach this step: anyone signed in with an organization selected.** The product decides which roles may do what.

- **Organization**: its details and users ([Organization Management step 1]({{ site.baseurl }}{% link epics/08-organization-management.md %}#1-user-opens-the-organization)).
- **Edit organization**: details, users' roles and removing users ([step 2]({{ site.baseurl }}{% link epics/08-organization-management.md %}#2-user-updates-the-organization)), with **Check slug** ([step 4]({{ site.baseurl }}{% link epics/08-organization-management.md %}#4-user-checks-a-new-slug-for-their-organization)).
- **Upload logo** ([Organization Onboarding step 2]({{ site.baseurl }}{% link epics/04-organization-onboarding.md %}#2-user-uploads-a-logo)).
- **Hand over ownership**, **Leave** and **Archive organization** ([steps 5 to 7]({{ site.baseurl }}{% link epics/08-organization-management.md %}#5-owner-hands-over-ownership)). The session then updates as requirement 13 describes.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. A tester uploads the sample logo | - Accepted - The organization shows the logo |
| 2. A tester uploads the broken sample image | - The product's refusal is shown |
| 3. **Edit organization ID** is set to a made-up ID, then **Organization** is opened | - The product's refusal is shown |
| 4. The organization ID is cleared, then **Organization** is opened | - The product's refusal is shown |
| 5. The owner archives their only organization | - It disappears from the session bar - **Create organization** opens |

#### Requirements

1. These screens use the linked steps unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of the linked steps; the website adds no fields.

**Outcome**

- As in the linked steps.

#### Http Error Responses

As in the linked steps, shown as requirements 3 and 4 describe.

### 6. Customers

**Who can reach this step: anyone signed in with an organization selected.**

- **Customers**: every customer ([Customer Book step 2]({{ site.baseurl }}{% link epics/05-customer-book.md %}#2-user-browses-the-customer-book)), and **Show only chosen** for a picked set.
- **Add person** and **Add business** with its contacts ([step 1]({{ site.baseurl }}{% link epics/05-customer-book.md %}#1-user-adds-a-customer)), with **Check name** ([step 7]({{ site.baseurl }}{% link epics/05-customer-book.md %}#7-user-checks-whether-a-customer-name-is-free)).
- **Customer**: one person or business ([step 3]({{ site.baseurl }}{% link epics/05-customer-book.md %}#3-user-opens-a-customer)), with **Edit**, **Contacts** and **Archive** ([steps 4 to 6]({{ site.baseurl }}{% link epics/05-customer-book.md %}#4-user-updates-a-customer)).
- **Read customers from a file** ([step 8]({{ site.baseurl }}{% link epics/05-customer-book.md %}#8-user-extracts-customers-from-an-image-or-file)): a file or a sample, and an optional message. It shows the suggested customers only.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. A tester adds a person, then a business with two contacts | - Both appear in **Customers** |
| 2. A name already in use is checked, then used | - The check reports it taken - The add is refused, and the product's answer is shown |
| 3. A business is added with a contact whose email is malformed | - Nothing is stored - The product's message is shown beside that contact's email |
| 4. A sample file of each accepted type is read | - Each shows the prepared suggestions |
| 5. The ZIP sample, a type that is not accepted, is read | - The product's refusal is shown |

#### Requirements

1. These screens use [Customer Book]({{ site.baseurl }}{% link epics/05-customer-book.md %}) unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of the linked Customer Book steps; the website adds no fields.

**Outcome**

- As in the linked steps. Reading a file stores nothing.

#### Http Error Responses

As in the linked Customer Book steps, shown as requirements 3 and 4 describe.

### 7. Catalogue

**Who can reach this step: anyone signed in with an organization selected.**

- **Items**: every item ([Catalogue step 3]({{ site.baseurl }}{% link epics/06-catalogue.md %}#3-user-browses-the-catalogue)), and **Show only chosen** for a picked set ([step 8]({{ site.baseurl }}{% link epics/06-catalogue.md %}#8-user-looks-up-chosen-items)).
- **Add item** with its variants ([step 1]({{ site.baseurl }}{% link epics/06-catalogue.md %}#1-user-adds-an-item)), with **Check name, SKU or label** ([step 9]({{ site.baseurl }}{% link epics/06-catalogue.md %}#9-user-checks-a-name-or-sku-is-free)).
- **Item**: one item ([step 4]({{ site.baseurl }}{% link epics/06-catalogue.md %}#4-user-opens-an-item)), with **Edit**, **Upload image**, **Archive item** and **Archive variant** ([steps 5]({{ site.baseurl }}{% link epics/06-catalogue.md %}#5-user-updates-an-item), [2]({{ site.baseurl }}{% link epics/06-catalogue.md %}#2-user-uploads-an-items-image), [6]({{ site.baseurl }}{% link epics/06-catalogue.md %}#6-user-archives-an-item) and [7]({{ site.baseurl }}{% link epics/06-catalogue.md %}#7-user-archives-a-variant)).
- **Read items from a file** ([step 10]({{ site.baseurl }}{% link epics/06-catalogue.md %}#10-user-extracts-catalogue-items-from-an-image-or-file)): a file or a sample, and an optional message. It shows the suggested items only.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. A tester adds an item with two variants, then uploads the sample image | - The item appears in **Items** with its image |
| 2. The broken sample image is uploaded | - The product's refusal is shown |
| 3. The only remaining variant of an item is archived | - The product's refusal is shown |
| 4. A sample file of each accepted type is read | - Each shows the prepared suggestions |

#### Requirements

1. These screens use [Catalogue]({{ site.baseurl }}{% link epics/06-catalogue.md %}) unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of the linked Catalogue steps; the website adds no fields.

**Outcome**

- As in the linked steps. Reading a file stores nothing.

#### Http Error Responses

As in the linked Catalogue steps, shown as requirements 3 and 4 describe.

### 8. My account

**Who can reach this step: anyone signed in.** The product refuses people who have not finished onboarding.

- **Profile** ([User Management step 1]({{ site.baseurl }}{% link epics/09-user-management.md %}#1-user-opens-their-profile)), with **Change name** ([step 2]({{ site.baseurl }}{% link epics/09-user-management.md %}#2-user-changes-their-full-name)).
- **Change phone number**, then its code, `123QWE` ([steps 3 and 4]({{ site.baseurl }}{% link epics/09-user-management.md %}#3-user-asks-to-change-their-phone-number)).
- **Archive account**, then its code from the mailbox or `123QWE` ([steps 5 and 6]({{ site.baseurl }}{% link epics/09-user-management.md %}#5-user-asks-to-archive-their-account)).
- **Sign out** ([step 7]({{ site.baseurl }}{% link epics/09-user-management.md %}#7-user-signs-out)) and **Change password** ([step 8]({{ site.baseurl }}{% link epics/09-user-management.md %}#8-user-changes-their-password)).
- **Refresh token** in the session bar renews the session. It has no product epic of its own.

After signing out, archiving the account or changing the password, the session updates as requirement 13 describes.

#### Business Scenarios

| **Scenarios** | **Requirements** |
| --- | --- |
| 1. A tester changes the phone number with `123QWE` | - **Profile** shows the new number |
| 2. A wrong current password is given to **Change password** | - The product's refusal is shown |
| 3. **Refresh token** is pressed | - The session is renewed - The request / response section shows the renewal, with the tokens hidden |
| 4. A tester changes the password with the right current password | - Still signed in - **Profile** opens without signing in again |
| 5. A tester signs out | - The session bar is empty - **Sign in** opens |

#### Requirements

1. These screens use [User Management]({{ site.baseurl }}{% link epics/09-user-management.md %}) unchanged.

#### Request / Response / Outcome

Requests and responses are exactly those of the linked User Management steps; the website adds no fields.

**Outcome**

- As in the linked steps.

#### Http Error Responses

As in the linked User Management steps, shown as requirements 3 and 4 describe.

{% include abbreviations.md %}

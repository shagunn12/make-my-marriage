# Product Requirements Document (PRD)

**Make My Marriage — V1**

**Product type:** Couple wedding website and planning platform

**Target market:** Indian weddings

**Primary users:** Bride and groom (Admins), with family Managers

**Secondary users:** Invited guests and remote wedding viewers

**Status:** Initial V1 requirements draft

## 1. Product Overview

### 1.1 Product Vision

Make My Marriage is a simple, wedding-themed platform where different couples can each create a private workspace to plan and manage an Indian wedding with their families.

The platform serves many couples, but each couple manages one wedding website. An account may have at most one active Admin wedding; it cannot create additional wedding workspaces. A person may still be invited as a Manager to help another couple.

The platform brings together event planning, guest lists, invitations, event-wise RSVPs, vendor discovery, photo sharing, livestreaming and actual expense tracking.

The website must be easy to understand and use, including for older family members who may not be comfortable with complex websites or technology.

### 1.2 Problem Statement

Managing an Indian wedding involves multiple functions, different guest lists, family members with different responsibilities, vendor coordination, expenses and a large volume of photographs.

These activities are often spread across messaging applications, spreadsheets, phone calls and separate websites.

Make My Marriage aims to centralize these activities in one place while keeping the experience straightforward and accessible.

### 1.3 Product Goals

1. Give each couple one private workspace for planning and managing their wedding.
2. Allow the bride and groom to share management responsibilities.
3. Enable family Managers to coordinate wedding activities.
4. Maintain event-specific invitations and attendance information.
5. Simplify guest RSVP without requiring guest accounts.
6. Allow wedding guests to contribute photographs securely.
7. Enable remote family members to watch the main wedding ceremony.
8. Help the family discover nearby wedding vendors.
9. Track actual spending, payments and outstanding amounts.
10. Deliver a simple, attractive, mobile-friendly wedding experience.

## 2. User Roles and Permissions

**The platform has three user categories.**

### 2.1 Admins

The bride and groom are the two Admins of the wedding workspace. They share access to the workspace and its wedding-management features.

Admins have full control over the wedding and are the only users who can add or remove Managers.

**They can:**

- Create, edit and manage wedding events.
- Add or remove Managers.
- Manage guest records and event assignments.
- Send invitations and reminders.
- View and manage RSVP responses.
- View guest counts and event attendance.
- Access, organize and delete gallery photographs.
- Configure the wedding livestream information.
- View and manage all expense records.
- Configure wedding details and settings.

Neither Admin role can be replaced or removed by a Manager.

### 2.2 Managers

Managers are family members or trusted people helping the couple coordinate the wedding.

**They can:**

- Create and edit events.
- Manage guest records and event assignments.
- Send invitations and reminders.
- View guest names, event assignments and RSVP statuses.
- View event-wise attendance totals.
- Access and delete photographs in the gallery.
- Configure wedding livestream information.
- Manage vendor information and expense records.
- Update wedding details within the permissions granted by the Admins.

**They cannot:**

- Add or remove Manager access.
- Change, remove, or replace either Admin account.

Only Admins can add or remove Managers. Managers cannot change Admin or Manager access. Both roles can manage wedding data, subject to this role boundary.

### 2.3 Guests

**Guests do not need to create an account.**

**They can:**

- Open their invitation using a personalized email link.
- View their assigned wedding functions and details.
- Submit and update their RSVP responses.
- Confirm the number of additional attendees within their permitted limit.
- Access the shared photo gallery through its link or QR code.
- Upload photographs.
- View photographs in the gallery.
- Access the unlisted YouTube livestream when provided with its link.

**They cannot:**

- View the private wedding guest-management dashboard.
- View the full guest list.
- Delete photographs.
- Access expense records or administrative settings.
- Manage events or access management settings.

## 3. Functional Requirements

### 3.1 Wedding Workspace and Dashboard

The application shall provide a central dashboard for the wedding management team.

**The dashboard should display:**

- Upcoming wedding functions.
- Event dates, times and venues.
- Total invitations and RSVP progress.
- Confirmed attendance counts for each function.
- Outstanding guest responses.
- Total expenses paid.
- Total pending payments.
- Quick links to guest management, events, gallery and vendors.

The dashboard should prioritize essential information and avoid unnecessary complexity.

#### 3.1.1 Shared wedding tasks

The Admin workspace shall provide a shared checklist for tasks the couple needs to complete while planning the wedding.

- Admins can add, edit, complete, reopen, and remove tasks.
- A task has a short title and an optional due date.
- The couple sees the same wedding task list; every read and mutation must use the server-validated wedding membership.
- The V1 task list is Admin-only. Manager access and assignment are deferred until Manager task permissions are defined.
- The dashboard shall show a short list of open tasks and link to the full list.

### 3.2 Event Management

The application shall allow Admins and Managers to create and manage individual wedding functions.

**Examples include:**

- Haldi.
- Mehendi.
- Mata Ki Chowki.
- Sangeet.
- Wedding ceremony.
- Bidaai.
- Reception.

**Each event should support:**

- Event name.
- Date and start time.
- Venue and address.
- Optional event description.
- Additional instructions.
- Assigned guests.
- Event-wise invitation status.
- Event-wise RSVP status.
- Event-wise confirmed attendance count.
- An event-specific photo gallery entry point.
- Optional livestream information when applicable.

Admins and Managers can create, edit and remove events.

Changes to event details should be reflected in the relevant guest invitation pages. When significant details change, the management team should be able to notify affected guests.

### 3.3 Guest List Management

A dedicated guest-management section shall be available only to Admins and Managers.

**The system shall allow them to:**

- Add guests.
- Edit guest details.
- Remove guest records.
- Assign guests to individual events.
- Invite a guest to all functions or only selected functions.
- Track invitations and responses.
- View guest names and RSVP statuses.
- View confirmed attendance for individual functions.
- View aggregate attendance totals for each event.

**Suggested guest information:**

- Guest name.
- Email address.
- Assigned events.
- Invitation delivery status.
- RSVP status for each event.
- Number of additional attendees confirmed.

The guest list shall not be accessible to ordinary guests.

### 3.4 Invitations and RSVP

**Invitation delivery**

Admins and Managers shall be able to send invitations through email.

Each invitation shall contain a personalized link that allows the guest to view their assigned functions without creating an account.

**The invitation page should display:**

- Wedding information.
- Only the events assigned to that guest.
- Event dates, times and venues.
- Relevant instructions.
- An RSVP action for each invited function.

Guests should not need to install an application or register for an account.

**Event-wise RSVP**

RSVP is a required feature.

A guest shall respond separately to every function they are invited to.

**For each event, the guest shall be able to:**

- Confirm attendance.
- Decline attendance.
- Update their response if necessary.
- Indicate the number of additional attendees.

The system shall track RSVP status independently for each event.

**Suggested statuses:**

- Awaiting response.
- Attending.
- Not attending.

The management dashboard shall distinguish invited guests from confirmed attendees and display attendance totals based on RSVP responses.

**Additional attendees**

Each invited guest may bring up to four additional people across the entire wedding.

The limit applies to the wedding as a whole, not independently to every function.

**The system shall:**

- Allow a guest to indicate the number of additional attendees.
- Enforce the wedding-wide limit of four additional attendees.
- Avoid requiring names for additional attendees.
- Display the resulting attendance totals for each event.
- Prevent a guest from exceeding the permitted companion limit through repeated RSVPs or edits.

Important implementation constraint: Because companion names are not collected, the system cannot identify individual companions across multiple functions. The RSVP design must therefore distinguish attendance counts per event from the number of unique individuals attending the wedding. This limitation should be handled explicitly in the implementation.

### 3.5 Invitation Reminders

The application shall support both automatic and manual reminders.

**Automatic reminders**

- Remind guests who have not responded to invitations.
- Send configurable reminders before assigned functions.
- Avoid sending unnecessary reminders for functions a guest has declined.

**Manual reminders**

- Allow Admins and Managers to send reminders when needed.
- Allow reminders to be directed to relevant guests and events.

The reminder schedule and email templates shall be configurable.

The system shall avoid sending duplicate reminders unnecessarily and maintain basic delivery status information where available.

### 3.6 Vendor Discovery

Vendor discovery shall be available on a separate page.

Its purpose is to help Admins and Managers find and contact nearby wedding-service providers.

**Vendor categories shall include:**

- Photographers.
- Videographers.
- Caterers.
- Other relevant wedding-service providers.

**The system should display available information such as:**

- Vendor name.
- Category.
- Location and approximate proximity to the wedding venue.
- Contact information.
- Website or portfolio link, where available.
- Portfolio photographs, where available.
- Pricing, where available.
- Ratings, where available.

Vendor discovery shall use the wedding venue's location as its geographic reference.

V1 shall focus on discovery and contacting vendors.

The following are outside the V1 scope:

- Online vendor bookings.
- Vendor payments.
- Vendor management dashboards.
- Saved favorites or shortlisted vendors.
- Vendor comparison workflows.

### 3.7 QR-Based Photo Gallery

The application shall provide a shared wedding photo gallery where guests can upload photographs.

**QR code generation**

The system shall generate a separate QR code for each wedding function.

Scanning a QR code shall open the corresponding event's photo-upload page.

The gallery should also provide a way to access photographs from other functions through the main gallery.

**Photo uploading**

**Anyone who has the gallery link can:**

- View available photographs.
- Upload photographs.
- Access the gallery without creating an account.

Uploaded photographs shall appear immediately after a successful upload. Manager approval is not required.

**Photo permissions**

Guests shall not have permission to delete photographs.

This restriction applies to:

- Photographs they uploaded themselves.
- Photographs uploaded by other guests.

Only Admins and Managers shall have permission to delete photographs.

The application shall not expose administrative deletion controls on guest-facing pages.

**Security and organization**

**The system should:**

- Associate uploads with the relevant event.
- Validate file types and file sizes.
- Reject unsupported or potentially dangerous uploads.
- Use secure file storage and protected administrative operations.
- Restrict deletion operations to authorized management accounts.
- Handle failed uploads and duplicate submissions gracefully.

Privacy consideration: The gallery link grants both viewing and uploading access. Anyone who receives a forwarded link may also be able to access the gallery. The website must communicate this access model clearly.

### 3.8 YouTube Livestream

The application shall support a livestream of the main wedding ceremony only.

The livestream shall be hosted on YouTube.

**Requirements:**

- The wedding team can add the YouTube livestream link to the wedding workspace.
- Guests can open the livestream directly from the website.
- The livestream shall use an unlisted YouTube broadcast.
- The livestream shall be accessible without creating a Make My Marriage account.
- The livestream section shall display relevant timing and viewing instructions.

The application shall not provide its own video-streaming infrastructure in V1.

Unlisted YouTube streams are accessible to anyone who obtains the link. Unlisted status does not provide strict attendee authentication or prevent link sharing.

### 3.9 Expense Management

The application shall track actual wedding expenses rather than provide budget planning.

**Admins and Managers shall be able to:**

- Add an expense.
- Edit an expense.
- Delete an expense.
- Assign an expense category.
- Record the vendor or recipient.
- Record the expense date.
- Record the total amount payable.
- Record the amount paid.
- Record the outstanding amount.
- Add a description or optional notes.
- Optionally attach a receipt or invoice.

**Suggested expense categories:**

- Venue.
- Catering.
- Photography and videography.
- Decorations.
- Clothing and jewellery.
- Travel and accommodation.
- Entertainment.
- Gifts.
- Other.

**Payment tracking**

**Each expense shall distinguish:**

- Total payable.
- Amount paid.
- Amount pending.

Example:

A catering vendor charges ₹1,00,000. The family has paid ₹30,000.

- Total payable: ₹1,00,000.
- Amount paid: ₹30,000.
- Amount pending: ₹70,000.

The system shall calculate the pending amount as the difference between the total payable and amount paid.

The dashboard shall display aggregate actual expenditure and outstanding payments.

There shall be no budget-setting or budget-versus-actual feature in V1.

## 4. Website Design and User Experience

### 4.1 Visual Theme

The website shall have a simple, elegant wedding-themed appearance.

The design should feel festive and polished without becoming visually cluttered.

**Suggested design direction:**

- Warm, refined colours.
- Subtle Indian wedding-inspired decorative elements.
- Clear typography.
- Large, readable buttons.
- Simple icons with text labels.
- Consistent spacing and layout.

### 4.2 Accessibility and Ease of Use

The website shall be suitable for users with varying levels of technical familiarity.

**Requirements:**

- Clear navigation.
- Minimal steps for common tasks.
- Readable text and sufficient contrast.
- Buttons with clear labels.
- Forms with straightforward validation.
- Helpful confirmation and error messages.
- Responsive layouts for mobile phones, tablets and desktops.
- Guest-facing pages that do not require registration.

The guest invitation, RSVP and photo-upload flows should work well on mobile devices.

## 5. Security and Privacy Requirements

Security is a core product requirement, particularly because the application contains personal information, invitations, photographs and financial records.

### 5.1 Authentication and Authorization

- Admins and Managers must authenticate before accessing administrative features.
- Guest invitation links must use unpredictable, secure tokens.
- Access to each administrative operation must be checked on the server.
- Guests must not be able to access the management dashboard.
- Only Admins can add or remove Manager access.
- Guests must not be able to delete photos or modify expenses.
- Sensitive information must not be exposed through publicly accessible API endpoints.

**V1 account recovery scope:** Self-service “Forgot password” and password reset are intentionally excluded from V1. Email verification, secure password storage, sign-in protections, and session security remain in scope. Account recovery for a user who forgets their password will require a separate post-V1 product decision.

### 5.2 Guest Data

- The guest list must remain private to Admins and Managers.
- Guest invitation links should expose only the relevant guest's invitation information.
- RSVP updates must be validated against the invitation token and permitted events.
- Invitation links should be revocable or replaceable if compromised.
- Guest data must not be exposed through predictable identifiers alone.

### 5.3 Photo Security

- Uploaded files must be validated.
- Upload size and rate limits should be enforced.
- File storage should prevent unauthorized administrative operations.
- Deletion must require an authenticated Admin or Manager.
- Upload and deletion actions should be logged for administrative accountability.

Because the gallery is accessible to anyone with its link, it should be treated as a shared-link gallery rather than a fully private, identity-verified gallery.

### 5.4 Expense Security

- Expense records must be accessible only to authenticated Admins and Managers.
- Financial changes should be recorded in an audit history where practical.
- The application must validate amounts and prevent invalid payment calculations.

## 6. Primary User Flows

### Flow A: Create a wedding workspace

1. A person creates an account and signs in.
2. If they have not joined a wedding, they can create a wedding by entering the bride and groom names, date and venue.
3. An account that already has an active Admin wedding is sent to that wedding and cannot create another one. The server creates the workspace and grants the creator Admin membership; role assignment is never accepted from the browser.
4. The creator invites their partner to join as the other Admin.
5. The couple plans their functions and invites family helpers as Managers.
6. Each couple's wedding records remain private to users with active membership in that wedding.

### Flow B: Invite guests and collect RSVPs

1. An Admin or Manager adds a guest.
2. They select the functions the guest is invited to.
3. The system generates a personalized invitation link.
4. The invitation is sent by email.
5. The guest opens the link without registering.
6. The guest responds separately for each invited function.
7. The guest indicates the number of additional attendees within the wedding-wide limit.
8. The system updates RSVP statuses and event attendance totals.
9. Automated or manual reminders are sent when needed.

### Flow C: Collect wedding photographs

1. The management team makes the event QR codes available.
2. A guest scans the QR code.
3. The event-specific gallery opens.
4. The guest uploads photographs.
5. The photographs become visible immediately.
6. The guest can view gallery photographs but cannot delete them.
7. Admins and Managers can remove unwanted photographs.

### Flow D: Manage wedding expenses

1. An Admin or Manager records an expense.
2. They enter the total payable and amount already paid.
3. The system calculates the outstanding amount.
4. The expense is included in the relevant category and dashboard totals.
5. The management team can review total spending and pending payments.

### Flow E: Watch the wedding remotely

1. The management team adds the unlisted YouTube livestream link.
2. The link is made available to the intended viewers.
3. A remote guest opens the livestream link.
4. The guest watches the main wedding ceremony on YouTube.

### Flow F: Discover vendors

1. An Admin or Manager opens the separate vendor-discovery page.
2. The website uses the wedding venue's location.
3. Relevant nearby vendors are displayed by category.
4. The user reviews available details.
5. The user contacts the vendor outside the platform.

## 7. Non-Functional Requirements

**Performance**

- Common pages should load promptly on ordinary mobile connections.
- Guest RSVP actions should update reliably.
- Photo uploads should provide progress or clear success/failure feedback.
- Large photo galleries should support pagination or incremental loading.

**Reliability**

- RSVP submissions should not create duplicate responses.
- Expense calculations must remain consistent.
- Failed email or upload operations should provide clear feedback.
- Important records should be backed up appropriately.

**Compatibility**

- The website should support modern desktop and mobile browsers.
- The interface should remain usable on smaller screens.
- Guest-facing flows should not require installing an application.

**Maintainability**

- Roles and permissions should be centrally defined.
- Event-wise data should be consistently structured.
- The application should support secure handling of uploaded files.
- Email delivery and YouTube streaming should be integrated through appropriate external services.

## 8. V1 Scope and Exclusions

**Included in V1**

- Multiple independent wedding workspaces, one per couple.
- Bride and groom are Admins of their own wedding workspace.
- Family Managers who can manage wedding data but cannot change Admin or Manager access.
- Event management.
- Guest-list management.
- Event-specific invitations.
- Email invitations.
- Event-wise RSVP.
- A wedding-wide limit of four additional attendees per invited guest.
- Automatic and manual reminders.
- Private management dashboard.
- Separate vendor-discovery page.
- Event-specific photo QR codes.
- Shared photo viewing and uploading.
- Immediate photo visibility.
- Restricted photo deletion.
- Unlisted YouTube livestream for the main wedding ceremony.
- Actual expense and pending-payment tracking.
- Simple, wedding-themed responsive design.

**Excluded from V1**

- Guest accounts.
- WhatsApp invitation integration.
- Online vendor bookings and payments.
- Vendor favorites and shortlisting.
- Built-in livestream hosting.
- Livestreaming every wedding function.
- Photo approval workflows.
- Guest photo deletion.
- Budget planning and budget-versus-actual tracking.
- Collection of companion names.
- Online payment processing.

## 9. Acceptance Criteria

**The V1 release shall be considered functionally complete when the following conditions are satisfied.**

**Roles and access**

- The bride and groom each have Admin access to the shared wedding workspace.
- Admins and Managers can manage wedding activities.
- Only Admins can add or remove Managers.
- Managers cannot change Admin or Manager access.
- Guests cannot access administrative pages.

**Events and guests**

- Admins and Managers can create events and assign guests.
- Guests can be invited to all or selected functions.
- Admins and Managers can see guest names, event assignments, RSVP statuses and attendance totals.
- Guests cannot view the full guest list.

**RSVP**

- Guests can RSVP without creating an account.
- Each invited function has an independent RSVP status.
- Guests can confirm or decline attendance.
- Additional attendees are limited to four per invited guest across the wedding.
- Attendance totals update correctly when a guest changes their response.

**Invitations and reminders**

- Email invitations contain a working personalized link.
- Automatic and manual reminders are supported.
- Guests do not receive reminders for functions they have declined.
- Invitation links can be invalidated or replaced if necessary.

**Gallery**

- Each function has its own QR code.
- Guests can upload and view photographs through the gallery link.
- Uploaded photographs become visible without approval.
- Guests cannot delete photographs.
- Only authenticated Admins and Managers can delete photographs.

**Livestream**

- The website supports a YouTube link for the main wedding ceremony.
- Guests can open the stream without a Make My Marriage account.
- The livestream is unlisted on YouTube.

**Vendors**

- Vendor discovery is available on a separate page.
- Search results are based on the wedding venue's location.
- Users can view available vendor details and contact information.

**Expenses**

- Admins and Managers can record total payable and amount paid.
- The system calculates the pending amount correctly.
- Dashboard totals reflect recorded expenses.
- No budget-setting feature is present.

**User experience**

- The website works on desktop and mobile browsers.
- Guest-facing flows are straightforward and do not require registration.
- Common tasks have clear navigation and understandable feedback.

## 10. Important Product Decisions and Constraints

The following points must remain visible during implementation.

1. Wedding-wide companion limit: Since companion names are not collected, the system cannot establish the identities of unique companions across events. The RSVP model must not confuse per-event attendance counts with unique wedding attendees.
2. Shared gallery link: Anyone who obtains the gallery link can view and upload photographs. The application cannot guarantee that only invited guests will use the link.
3. Unlisted livestream: YouTube unlisted status is link-based access, not strict authentication. Viewers may share the link.
4. Email reliability: Invitation and reminder delivery depends on the chosen email service and its delivery constraints.
5. Manager permissions: Managers cannot add or remove Managers or change either Admin account.
6. Expense reporting: Paid and pending amounts must be distinguished from the total amount payable, and the dashboard must not imply that a budget exists.

## 11. V1 Success Measures

**The following measures can be used to evaluate whether the product is useful:**

- Admins and Managers can complete common wedding-management tasks without assistance.
- Guests can open invitations and submit RSVPs without creating accounts.
- RSVP records and attendance counts remain consistent across functions.
- The management team can identify outstanding guest responses.
- Guests can upload and view photos with minimal friction.
- Unauthorized photo deletion and administrative access are prevented.
- The management team can identify actual spending and pending payments.
- Users can find nearby vendors and contact them.
- The website remains usable for older family members and on mobile devices.

## 12. Final Product Definition

Make My Marriage V1 serves many couples, with one private wedding website and workspace per couple. Each couple manages its own event planning, guest invitations, event-wise RSVP, family collaboration, vendor discovery, shared QR-based photography, YouTube livestreaming and actual expense tracking. A couple’s Admin account cannot create additional weddings; Managers may help other couples when invited.

**The defining principles are:**

- Simple for guests.
- Flexible for family Managers.
- Full wedding control for the bride and groom.
- Private administrative information.
- Clear event-wise attendance.
- Immediate photo sharing with restricted deletion.
- Actual financial tracking without budget planning.

The V1 should prioritize a reliable, secure and easy-to-use experience over adding unnecessary features.

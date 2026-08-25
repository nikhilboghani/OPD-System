# Phase 2: Clinic Onboarding, User Management and Authentication

We are continuing the existing **Proctology OPD Management System**.

Phase 1 production-grade frontend/backend foundation is already implemented.

Do NOT rewrite the existing architecture unnecessarily.

Before making changes:

1. inspect the existing project structure
2. reuse current backend/frontend patterns
3. preserve current error handling, logging, API response format and HTTP abstraction
4. follow the existing production-grade architecture
5. keep the implementation simple, maintainable and production-ready

This phase should implement only:

* System Admin authentication
* Clinic creation
* Branch creation as part of clinic onboarding
* Clinic user creation
* Username/password authentication
* Clinic Admin user management
* Password change
* Forgot/reset password workflow
* User activation/deactivation
* Basic role-based access
* Authenticated user/session handling

Do NOT implement Patients, Appointments, OPD, Examination, Prescription, Billing, Reports or Offline Sync yet.

---

# 1. Core Onboarding Flow

The required flow is:

```text
System Admin Login
        ↓
Admin Panel
        ↓
Create Clinic
        ↓
Enter Clinic Details
        +
Add One or More Branches
        ↓
Clinic Created
        ↓
Create First Clinic User
        ↓
Assign Role
        ↓
System Generates Username
        ↓
Default Password = lastname@123
        ↓
Clinic User Login
        ↓
Clinic Dashboard
        ↓
If Role = ADMIN
        ↓
Can Create / Manage Other Users
```

There must be no public registration.

All users are created by an authorized admin.

---

# 2. User Roles

Support:

```text
SUPER_ADMIN
ADMIN
DOCTOR
RECEPTIONIST
```

Use a centralized enum/type.

Do not hardcode role names throughout the codebase.

Role meaning:

### SUPER_ADMIN

System-level administrator.

Can:

* access system admin panel
* create clinics
* manage clinics
* create the first clinic user/admin
* manage system-level users if required

### ADMIN

Clinic administrator.

Can:

* access their own clinic
* manage clinic users
* create users
* edit users
* activate/deactivate users
* reset passwords
* manage clinic/branch settings later

### DOCTOR

Clinic operational user.

No user-management access.

### RECEPTIONIST

Clinic operational user.

No user-management access.

Do not build a complex permission engine yet.

Use clean role guards.

---

# 3. Clinic Model

Create a Clinic model.

Keep it practical.

Suggested fields:

```text
id

name
phone
email optional
registrationNumber optional
address optional
logo optional

isActive

createdAt
updatedAt
createdBy
```

Use UUID/application identifiers if the existing architecture already follows that convention.

Use timestamps.

Do not physically delete clinics in normal workflows.

Use activation/deactivation.

---

# 4. Branch Model

A clinic can have multiple branches.

Branch should be a separate collection/model.

Suggested fields:

```text
id
clinicId

name
phone optional
address

isActive

createdAt
updatedAt
```

Relationship:

```text
Clinic
   ↓
Branches
```

A branch always belongs to exactly one clinic.

---

# 5. Clinic Creation

System Admin should be able to create a clinic from the Admin Panel.

The clinic creation form should contain:

```text
Clinic Details

Clinic Name *
Phone *
Email
Registration Number
Address
```

And in the same onboarding flow:

```text
Branches

Branch 1
  Branch Name *
  Address *
  Phone

[ + Add Branch ]
```

Allow one or more branches.

The frontend should allow adding/removing branch form sections before submission.

The backend should create the clinic and its branches safely.

Prefer a service-level workflow that prevents partially-created onboarding data where possible.

If clinic creation succeeds but branch creation fails, handle it predictably instead of silently leaving broken state.

Keep implementation appropriate for MongoDB and the existing architecture.

---

# 6. User Model

Create the User model.

Suggested fields:

```text
id

clinicId optional for SUPER_ADMIN
firstName
lastName

username
passwordHash

role

mobile optional
email optional

isActive

lastLoginAt optional

passwordResetVersion or equivalent if useful
sessionVersion/tokenVersion if required

createdBy

createdAt
updatedAt
```

Important:

A clinic user belongs only to a clinic.

Do NOT add:

```text
branchId
branchIds
```

to the User model.

The relationship must be:

```text
User
  ↓
Clinic
```

not:

```text
User
  ↓
Branch
```

A clinic user is allowed to operate across any branch belonging to their clinic.

Branch-specific context will be handled later in operational modules.

---

# 7. Username Generation

Admin must not be required to manually type the username.

Generate it automatically.

Base format:

```text
firstname.lastname
```

Example:

```text
First Name: Rahul
Last Name: Patel

Username:
rahul.patel
```

Normalize:

* lowercase
* trim spaces
* remove unsupported characters
* handle duplicate names

Username must be unique.

If the base username already exists, append a short numeric suffix.

Examples:

```text
rahul.patel
rahul.patel482
rahul.patel731
```

Do not use predictable sequential suffixes if a simple random suffix works cleanly.

Create the username-generation logic in one reusable backend service/helper.

Do not duplicate this logic between System Admin and Clinic Admin user creation.

---

# 8. Default Password

When a user is created, set the default password to:

```text
lastname@123
```

Example:

```text
First Name: Rahul
Last Name: Patel

Default Password:
patel@123
```

Rules:

* convert the lastname into a predictable normalized form
* trim whitespace
* use lowercase unless the existing naming policy requires otherwise
* append exactly `@123`

Example:

```text
Patel
→ patel@123
```

Do NOT generate a temporary/random password.

The default password is always based on:

```text
lastname@123
```

Hash it securely before storing it.

Never store plain-text passwords.

Use a secure password hashing library such as bcrypt or argon2.

Use the option that fits the existing stack cleanly.

---

# 9. User Creation by System Admin

After creating a clinic, System Admin should be able to create the first clinic user.

Form:

```text
First Name *
Last Name *

Mobile
Email

Role *
```

Allowed clinic roles:

```text
ADMIN
DOCTOR
RECEPTIONIST
```

The clinic should come from the selected clinic in the Admin Panel.

Do not require entering clinic ID manually.

The backend should receive/resolve the clinic through a safe route/context and verify it exists and is active.

After creation, return:

```text
Name
Username
Role
Clinic
```

Do not return `passwordHash`.

The UI may display:

```text
Default Password: lastname@123
```

based on the configured rule.

---

# 10. User Creation by Clinic Admin

After a clinic `ADMIN` logs in, they should also be able to create users for their own clinic.

Flow:

```text
Clinic Admin
    ↓
Users
    ↓
Add User
    ↓
First Name
Last Name
Mobile
Email
Role
    ↓
Create
```

Do NOT show:

```text
Clinic
Branch
```

fields.

Backend must derive:

```text
clinicId
```

from the authenticated admin.

The client must not be trusted to provide another clinic's ID.

For example:

```text
authenticatedUser.clinicId
```

must determine the new user's clinic.

Clinic Admin may create:

```text
ADMIN
DOCTOR
RECEPTIONIST
```

Do not allow Clinic Admin to create `SUPER_ADMIN`.

Reuse the exact same username/default-password creation logic used by System Admin.

---

# 11. Login

Create one login flow for authenticated clinic/system users.

Login form:

```text
Username
Password

[ Login ]

Forgot Password?
```

Do not ask for:

* clinic ID
* branch
* role
* email

Authentication should use:

```text
username + password
```

Backend flow:

```text
Find User
    ↓
User Exists?
    ↓
isActive?
    ↓
If clinic user → Clinic Active?
    ↓
Verify Password
    ↓
Create Authenticated Session
```

Use secure access/refresh token authentication appropriate for the existing architecture.

---

# 12. Authentication Strategy

Implement a secure production-grade token strategy without unnecessary complexity.

Use:

```text
short-lived access token
+
refresh token
```

Keep token claims minimal.

Possible claims:

```text
sub/userId
role
clinicId
sessionVersion/tokenVersion if used
```

Do not store sensitive user details in JWT payloads.

Refresh tokens should be handled securely.

Prefer secure HTTP-only cookie handling for refresh tokens if compatible with the current frontend/backend deployment architecture.

Protect cookies appropriately:

```text
httpOnly
secure in production
sameSite configured correctly
```

Do not store long-lived refresh tokens in localStorage.

---

# 13. Login Response / Current User

The frontend needs authenticated user context.

Provide a `me` endpoint such as:

```text
GET /api/v1/auth/me
```

Return safe user information:

```text
id
firstName
lastName
username
role
clinicId
clinic summary if appropriate
```

Do not return:

* passwordHash
* refresh tokens
* internal security fields

---

# 14. Frontend Auth Architecture

Follow the existing practical clean/hexagonal-inspired frontend architecture.

Suggested future auth feature structure:

```text
features/
└── auth/
    ├── domain/
    ├── application/
    ├── infrastructure/
    └── presentation/
```

But keep it practical.

Do not create unnecessary classes/interfaces.

At minimum separate:

```text
auth business/session types
auth API/infrastructure
auth hooks/state
login/change-password UI
```

React components must not call Axios directly.

Expected flow:

```text
LoginPage
    ↓
Auth Hook/Application Function
    ↓
Auth Repository/API
    ↓
HTTP Client
    ↓
Backend
```

---

# 15. Auth State

Use Zustand for authenticated global state.

Store only safe client-side session state such as:

```text
currentUser
isAuthenticated
isInitializing
```

Do not store:

```text
password
passwordHash
refreshToken
```

in Zustand.

If access tokens are kept in memory, manage them carefully through the auth infrastructure.

Do not persist sensitive authentication information unnecessarily.

---

# 16. Auth Initialization

On application startup:

```text
App Starts
   ↓
Check Existing Session
   ↓
Call refresh/me as appropriate
   ↓
Restore Current User
   ↓
Render Protected Application
```

Avoid flashing protected content before authentication state is resolved.

Provide:

```text
loading/initializing state
```

while checking authentication.

---

# 17. Protected Routes

Create route protection.

Examples:

```text
/admin/*
```

for `SUPER_ADMIN`.

```text
/app/*
```

for clinic users.

Also support role-specific guards.

Frontend route guards are for UX.

Backend authorization must remain the real security boundary.

Never rely only on hidden menus/buttons for access control.

---

# 18. System Admin Panel

Create a minimal System Admin layout.

Only include what is needed in this phase.

Navigation:

```text
Dashboard
Clinics
Users / Clinic Users if useful
Logout
```

Do not build unrelated system analytics.

Clinic list should support:

```text
View
Create
Edit basic details
Activate
Deactivate
```

Clinic details should show associated branches.

---

# 19. Clinic Management

System Admin should be able to:

```text
Create Clinic
View Clinic
Edit Clinic
Activate Clinic
Deactivate Clinic
```

Do not hard delete clinics through normal UI.

When a clinic is inactive:

```text
clinic users must not be able to login/use authenticated clinic APIs
```

---

# 20. Branch Management

For this phase:

* branches are created during clinic onboarding
* System Admin can view them
* Clinic Admin may be allowed to view/manage them if needed for onboarding completeness

Keep branch management basic:

```text
Add
Edit
Activate
Deactivate
```

Do not assign users to branches.

---

# 21. Clinic User Management

Clinic Admin user page:

```text
Users

Name
Username
Role
Status
Actions
```

Actions:

```text
Edit
Reset Password
Activate/Deactivate
```

Support searching by:

```text
name
username
```

Keep pagination simple if the existing project already provides a pattern.

Do not over-build filtering.

---

# 22. Edit User

Allow authorized Admin to edit:

```text
First Name
Last Name
Mobile
Email
Role
Status
```

Do not automatically regenerate the username when the name changes.

Username should remain stable after account creation unless a dedicated username-change feature is added later.

Do not expose password fields in the normal edit form.

---

# 23. Activate / Deactivate User

Use:

```text
isActive
```

Do not physically delete user accounts.

If:

```text
isActive = false
```

the user must not be able to authenticate.

If an authenticated user is deactivated:

* invalidate/revoke their active session where supported
* future refresh/login attempts must fail

Keep historical references intact.

---

# 24. Change Password

Logged-in users should be able to change their password.

Form:

```text
Current Password
New Password
Confirm New Password
```

Backend must:

1. verify current password
2. validate new password
3. hash new password
4. update it securely
5. invalidate other sessions if appropriate

Do not accept a password change based only on the current authenticated session without verifying the current password.

---

# 25. Password Policy

For user-selected passwords, keep the policy simple.

At minimum:

```text
8 characters
```

Require sensible basic complexity such as:

```text
at least one letter
at least one number
```

Do not introduce an overly restrictive enterprise password policy.

The generated default password:

```text
lastname@123
```

is an exception to this user-selected password validation if necessary.

---

# 26. Forgot Password

The login page must provide:

```text
Forgot Password?
```

Keep the workflow simple for this clinic system.

Do not require email-based reset in this phase unless an existing email infrastructure already exists.

Recommended flow:

```text
User clicks Forgot Password
        ↓
Show instructions to contact Clinic Admin
        ↓
Clinic Admin resets password
```

For a `SUPER_ADMIN`, reset can be handled by the appropriate system-level admin workflow.

Do not build OTP/email delivery yet.

---

# 27. Admin Password Reset

Clinic Admin can reset the password of another user in their clinic.

System Admin can reset clinic users when authorized.

When Admin selects:

```text
Reset Password
```

the backend should reset it back to the default rule:

```text
lastname@123
```

Example:

```text
Rahul Patel
→ patel@123
```

Do NOT generate a random/temporary password.

After reset:

* hash the new default password
* invalidate existing sessions for that user
* log the security-sensitive action
* never expose the passwordHash

The UI may tell the Admin:

```text
Password reset to default password format:
lastname@123
```

or show the resolved password when appropriate.

---

# 28. Username Recovery

Since login uses username, provide a practical recovery workflow.

Clinic Admin should be able to see a user's username in User Management.

If the user forgets the username, they can contact the Clinic Admin.

Do not build a separate automated username-recovery system in this phase.

---

# 29. Logout

Implement logout.

Logout should:

* invalidate/revoke the relevant refresh session
* clear authentication cookies/state
* reset frontend authenticated state
* redirect to login

Do not only clear frontend state while leaving the backend refresh session valid.

---

# 30. Clinic Isolation

This is critical.

Every clinic user must be scoped to:

```text
authenticatedUser.clinicId
```

Clinic users must never access data from another clinic.

Do NOT trust frontend-supplied:

```text
clinicId
```

for clinic-scoped operations.

For example, when Clinic Admin creates another user:

```text
newUser.clinicId = authenticatedAdmin.clinicId
```

The backend must enforce this.

System Admin is the only role allowed to operate across clinics.

---

# 31. Branch Relationship

Users are NOT branch-specific.

Do NOT implement:

```text
user.branchId
user.branchIds
```

The model is:

```text
Clinic
 ├── Branches
 └── Users
```

Later the active branch will be used for operational records.

For now, authentication should identify only:

```text
user
role
clinic
```

Do not force branch selection during this phase unless needed only for displaying available clinic branches.

---

# 32. Backend Authorization

Create reusable authentication/authorization middleware.

Examples conceptually:

```text
authenticate
requireRole(...)
```

Avoid authorization logic repeated in controllers.

Examples:

```text
SUPER_ADMIN only
→ Create Clinic

SUPER_ADMIN / ADMIN
→ User management where permitted

ADMIN
→ Create users in own clinic
```

Always enforce authorization on backend routes.

---

# 33. Validation

Use Zod validation for:

```text
login
create clinic
create branch
create user
edit user
change password
reset password
```

Normalize appropriate fields.

Examples:

```text
trim names
normalize username
normalize email
```

Return standardized validation errors using the existing error architecture.

---

# 34. Security Requirements

Implement:

* secure password hashing
* safe token handling
* authentication middleware
* role authorization
* clinic isolation
* session invalidation
* secure cookies if cookies are used
* generic login failure messages
* sensitive field redaction from logs

Do not log:

```text
password
passwordHash
accessToken
refreshToken
authorization header
cookies
```

Use a generic invalid-login response such as:

```text
Invalid username or password
```

Do not reveal whether the username exists.

---

# 35. Login Protection

Add reasonable protection against brute-force login attempts.

Keep it simple.

Use an appropriate rate limit on authentication-sensitive routes such as:

```text
/login
/refresh
```

Do not introduce Redis solely for this phase.

An in-process limiter is acceptable for the current single-instance foundation if clearly isolated so it can be replaced later.

Do not over-engineer distributed rate limiting yet.

---

# 36. Audit-Relevant Actions

Do not implement the full Audit Log module yet unless already planned in the foundation.

However, ensure security-sensitive actions are at least logged safely:

```text
clinic created
user created
user deactivated
user activated
password reset
password changed
login success
repeated login failure if useful
logout
```

Do not include passwords/tokens in logs.

---

# 37. Frontend Screens Required

Create only the screens needed for this phase:

### System Admin

```text
Admin Login
Admin Dashboard shell
Clinic List
Create Clinic
Clinic Details/Edit
Create Clinic User
```

### Clinic Side

```text
Clinic Login
Clinic Dashboard shell
Users List for ADMIN
Create User
Edit User
Change Password
Forgot Password information
```

Do not build Patient/Appointment modules.

---

# 38. Tailwind UI

Use Tailwind CSS only.

Keep UI:

* clean
* responsive
* simple
* professional
* optimized for clinic staff

Create reusable form components only where they reduce real duplication.

Do not create a huge design system.

Do not introduce another UI framework.

---

# 39. Responsive Requirements

Authentication and Admin/Clinic user management should work well on:

```text
mobile
tablet
laptop
desktop
```

Forms should remain usable on small screens.

Tables should use responsive handling rather than breaking the layout.

---

# 40. Testing

Add backend tests for critical flows.

At minimum cover:

```text
successful login
invalid login
inactive user login
inactive clinic user login

SUPER_ADMIN creates clinic
clinic creation with branches

SUPER_ADMIN creates clinic user

ADMIN creates user in own clinic

ADMIN cannot create user in another clinic

DOCTOR cannot create users

generated username uniqueness

default password follows lastname@123

password is stored hashed

password change

admin password reset returns password to lastname@123

deactivated user cannot login

logout / refresh invalidation

auth/me

protected route without authentication

protected route with wrong role
```

Keep tests focused on important behavior.

---

# 41. Frontend Verification

Verify:

```text
System Admin login works

Clinic creation works

Multiple branches can be added during clinic creation

Clinic user creation works

Username is generated automatically

Default password follows lastname@123

Clinic user can login

Clinic Admin can create another user

Doctor/Receptionist cannot access user management

Change password works

Forgot Password guidance works

Admin Reset Password works

Deactivate user prevents login

Logout works

Protected routing works
```

---

# 42. Production Verification

Run:

```text
npm run lint
npm run typecheck
npm run test
npm run build
```

All must pass.

Do not disable rules or tests to make the build succeed.

Fix root causes.

---

# 43. Important Rules

1. Do not over-engineer.
2. Preserve the Phase 1 architecture.
3. Users belong to clinics, not branches.
4. There must be no public signup.
5. Username is generated automatically.
6. Default password is always `lastname@123`.
7. Do not generate random/temporary passwords.
8. Passwords must always be stored hashed.
9. System Admin can create clinics and clinic users.
10. Clinic ADMIN can create/manage users only inside their own clinic.
11. Clinic ADMIN cannot create SUPER_ADMIN.
12. Do not trust clinicId supplied by clinic users.
13. Use authenticated clinic context.
14. Do not physically delete normal user accounts.
15. Do not physically delete clinics through normal workflows.
16. Backend authorization is mandatory.
17. Frontend route hiding is not security.
18. Do not expose passwords or tokens in logs.
19. Keep frontend and backend production-grade but understandable.
20. Do not introduce a complex permissions system yet.

---

# 44. Do NOT Implement Yet

Do not implement:

```text
Patients
Appointments
OPD Visits
Examinations
Prescriptions
Billing
Payments
Reports
Full Settings
PWA
Offline Mode
IndexedDB
Sync Engine
WebSockets
Notifications
WhatsApp
Email OTP
SMS OTP
Public Registration
Advanced Permission Matrix
```

---

# 45. Final Output

After implementation provide:

## Final Changed Structure

Show only relevant new/changed files.

## Authentication Flow

Briefly explain:

```text
System Admin login
Clinic creation
Branch onboarding
User creation
Username generation
Default password handling
Clinic login
Role authorization
Password reset
Logout
```

## API Endpoints

List implemented endpoints.

## Security

Briefly explain:

```text
password hashing
token/session strategy
authorization
clinic isolation
session invalidation
```

## Verification

List the commands actually executed and whether they passed.

---

# 46. STOP CONDITION

After Clinic Onboarding + User Management + Authentication is completely implemented and verified:

**STOP.**

Do NOT start Patient Management.

Do NOT start Appointment Management.

Do NOT implement branch-specific operational workflows.

I will review this phase first and provide the next module separately.

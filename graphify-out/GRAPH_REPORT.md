# Graph Report - /media/linux/LINUX MINT/interview-experience-hub  (2026-05-11)

## Corpus Check
- Corpus is ~11,601 words - fits in a single context window. You may not need a graph.

## Summary
- 188 nodes · 237 edges · 24 communities (17 shown, 7 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Frontend UI Kit + Pages|Frontend UI Kit + Pages]]
- [[_COMMUNITY_Backend Bookings Module|Backend Bookings Module]]
- [[_COMMUNITY_Backend Auth Module|Backend Auth Module]]
- [[_COMMUNITY_Semantic Frontend Cluster|Semantic Frontend Cluster]]
- [[_COMMUNITY_Server Infrastructure|Server Infrastructure]]
- [[_COMMUNITY_Seed Data|Seed Data]]
- [[_COMMUNITY_Auth + Bookings Business Logic|Auth + Bookings Business Logic]]
- [[_COMMUNITY_AI Routes Module|AI Routes Module]]
- [[_COMMUNITY_Server Routing API|Server Routing API]]
- [[_COMMUNITY_Auth State Module|Auth State Module]]
- [[_COMMUNITY_React App Entry|React App Entry]]
- [[_COMMUNITY_Animation Components|Animation Components]]
- [[_COMMUNITY_Logout Route|Logout Route]]
- [[_COMMUNITY_Interviewer Profile Route|Interviewer Profile Route]]
- [[_COMMUNITY_Project Documentation|Project Documentation]]
- [[_COMMUNITY_Demo Script|Demo Script]]
- [[_COMMUNITY_Vite README|Vite README]]
- [[_COMMUNITY_ESLint Config Semantic|ESLint Config Semantic]]
- [[_COMMUNITY_Vite Config Semantic|Vite Config Semantic]]

## God Nodes (most connected - your core abstractions)
1. `getApiErrorMessage()` - 10 edges
2. `API Client Utility` - 9 edges
3. `RippleButton Component` - 7 edges
4. `DashboardStudent Page` - 7 edges
5. `Booking Page` - 6 edges
6. `DashboardInterviewer Page` - 6 edges
7. `setAuthState()` - 5 edges
8. `markAuthenticated()` - 5 edges
9. `LiquidGlassPanel Component` - 5 edges
10. `Login Page` - 5 edges

## Surprising Connections (you probably didn't know these)
- `Seed Function` --semantically_similar_to--> `Register Route`  [INFERRED] [semantically similar]
  backend/seed.js → backend/routes/auth.js
- `Footer Component` --conceptually_related_to--> `Booking Page`  [INFERRED]
  frontend/src/components/Footer.jsx → frontend/src/pages/Booking.jsx
- `Header Component` --conceptually_related_to--> `Login Page`  [INFERRED]
  frontend/src/components/Header.jsx → frontend/src/pages/Login.jsx
- `Header Component` --conceptually_related_to--> `Register Page`  [INFERRED]
  frontend/src/components/Header.jsx → frontend/src/pages/Register.jsx
- `SpringMotion Component` --conceptually_related_to--> `JellyScroll Component`  [INFERRED]
  frontend/src/components/SpringMotion.jsx → frontend/src/components/JellyScroll.jsx

## Hyperedges (group relationships)
- **Interview Booking Lifecycle** — bookings_create, bookings_statusupdate, bookings_feedback, bookings_enforceexpiry [INFERRED 0.95]
- **Authentication Flow** — auth_register, auth_login, auth_logout, auth_requireauth, authstate_authstate, apiclient_responseinterceptor [INFERRED 0.95]
- **Role-Based Access Control** — auth_requireauth, bookings_requireauth, auth_interviewerprofile, bookings_statusupdate, bookings_feedback [EXTRACTED 0.85]
- **Interview Workflow** — booking, dashboardstudent, dashboardinterviewer, interviewrequestcard, approvalcontrols [EXTRACTED 1.00]
- **Animation Components** — springmotion, jellyscroll, ripplebutton [EXTRACTED 1.00]
- **UI Component Kit** — liquidglasspanel, ripplebutton, starrating, notificationitem [EXTRACTED 1.00]

## Communities (24 total, 7 thin omitted)

### Community 0 - "Frontend UI Kit + Pages"
Cohesion: 0.09
Nodes (7): api, getApiErrorMessage(), AUTH_STATES, getAuthState(), markAuthenticated(), markUnauthenticated(), setAuthState()

### Community 1 - "Backend Bookings Module"
Cohesion: 0.06
Nodes (31): ALLOWED_IMAGE_MIME_TYPES, ALLOWED_RESUME_MIME_TYPES, allowedStatuses, bookings, bookingsFile, createdAt, enforceExpiry(), express (+23 more)

### Community 2 - "Backend Auth Module"
Cohesion: 0.1
Nodes (16): bcrypt, express, index, interviewerProofUpload, interviewers, jsonfile, latest, multer (+8 more)

### Community 3 - "Semantic Frontend Cluster"
Cohesion: 0.23
Nodes (19): AIPractice Page, API Client Utility, ApprovalControls Component, Auth State Utility, Booking Page, DashboardInterviewer Page, DashboardStudent Page, Footer Component (+11 more)

### Community 4 - "Server Infrastructure"
Cohesion: 0.2
Nodes (9): app, cors, dataDir, dotenv, express, fs, path, session (+1 more)

### Community 5 - "Seed Data"
Cohesion: 0.22
Nodes (7): bcrypt, bookingsFile, dataDir, fs, path, uploadsDir, usersFile

### Community 6 - "Auth + Bookings Business Logic"
Cohesion: 0.28
Nodes (9): Login Route, Register Route, RequireAuth Middleware, Create Booking Route, Enforce Expiry Function, Submit Feedback Route, RequireAuth Middleware, Update Booking Status Route (+1 more)

### Community 7 - "AI Routes Module"
Cohesion: 0.25
Nodes (7): express, fallbackQuestions, keys, OpenAI, parsed, questions, router

### Community 8 - "Server Routing API"
Cohesion: 0.33
Nodes (6): OpenAI Client, AI Practice Questions Route, Auth Routes Module, Bookings Routes Module, Express App, Express Server

### Community 10 - "Auth State Module"
Cohesion: 0.5
Nodes (4): Axios API Client, Response Interceptor, Auth State Module, ieh:auth-changed Custom Event

### Community 11 - "React App Entry"
Cohesion: 0.67
Nodes (3): React App Component, React Router, React Entry Point

### Community 12 - "Animation Components"
Cohesion: 0.67
Nodes (3): Home Page, JellyScroll Component, SpringMotion Component

## Knowledge Gaps
- **88 isolated node(s):** `fs`, `path`, `bcrypt`, `usersFile`, `bookingsFile` (+83 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Are the 2 inferred relationships involving `DashboardStudent Page` (e.g. with `Booking Page` and `DashboardInterviewer Page`) actually correct?**
  _`DashboardStudent Page` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `Booking Page` (e.g. with `Footer Component` and `DashboardStudent Page`) actually correct?**
  _`Booking Page` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `fs`, `path`, `bcrypt` to the rest of the system?**
  _88 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Frontend UI Kit + Pages` be split into smaller, more focused modules?**
  _Cohesion score 0.09 - nodes in this community are weakly interconnected._
- **Should `Backend Bookings Module` be split into smaller, more focused modules?**
  _Cohesion score 0.06 - nodes in this community are weakly interconnected._
- **Should `Backend Auth Module` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
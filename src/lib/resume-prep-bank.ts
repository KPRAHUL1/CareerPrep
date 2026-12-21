export type ResumePrepSectionId =
  | 'experience'
  | 'projects'
  | 'react'
  | 'nextjs'
  | 'node-payments'
  | 'databases'
  | 'devops-cdn'
  | 'system-design';

export type ResumePrepDifficulty = 'Core' | 'Deep Dive' | 'Trap';

export interface ResumePrepSectionMeta {
  id: ResumePrepSectionId;
  label: string;
  shortLabel: string;
  subtitle: string;
  resumeSkills: string;
}

export interface ResumePrepBankItem {
  key: string;
  sectionId: ResumePrepSectionId;
  topic: string;
  difficulty: ResumePrepDifficulty;
  resumeRef: string;
  question: string;
  likelyFollowUp: string;
  modelAnswer: string;
  kind?: 'qa' | 'lab';
  stage?: number;
}

export const RESUME_FILES = [
  {
    id: 'swe',
    label: 'Software Engineer Resume',
    path: '/assets/aistudio/Software_Engineer_Rahul_Resume_77e3e63c.pdf',
    phone: '+91 77084 68392',
  },
  {
    id: 'sde',
    label: 'SDE Dev Resume',
    path: '/assets/aistudio/SDE_Dev_Rahul_ba4a516e.pdf',
    phone: '+91 7904596032',
  },
] as const;

export const RESUME_PREP_SECTIONS: ResumePrepSectionMeta[] = [
  {
    id: 'experience',
    label: 'Experience & Metrics',
    shortLabel: 'Experience',
    subtitle: 'Defend every metric, role decision, and real story from Fluxor, RexKnar, and TamilLoft.',
    resumeSkills: 'Fluxor · RexKnar · TamilLoft',
  },
  {
    id: 'projects',
    label: 'Projects Deep Dive',
    shortLabel: 'Projects',
    subtitle: 'Architecture and trade-offs for Ention Laptop E-Commerce and Order Management Microservices.',
    resumeSkills: 'Ention E-Commerce · Microservices',
  },
  {
    id: 'react',
    label: 'React, Redux, TS & 3D',
    shortLabel: 'React & UI',
    subtitle: 'Practical rendering, state management, TypeScript safety, Tailwind, and React Three Fiber 60 FPS.',
    resumeSkills: 'React · Redux · TypeScript · Tailwind · Three.js',
  },
  {
    id: 'nextjs',
    label: 'Next.js, SEO & Sanity',
    shortLabel: 'Next.js',
    subtitle: 'Rendering modes, Server Components, Sanity headless CMS webhooks, locale routing, and Vercel.',
    resumeSkills: 'Next.js · Sanity CMS · SEO/OG · Vercel',
  },
  {
    id: 'node-payments',
    label: 'Node.js, NestJS, APIs & Payments',
    shortLabel: 'Node & Backend',
    subtitle: 'Event loop, Express, NestJS, JWT/RBAC, Streams, Socket.IO, queues, and Razorpay/Stripe webhooks.',
    resumeSkills: 'Node.js · Express · NestJS · Socket.IO · Payments',
  },
  {
    id: 'databases',
    label: 'PostgreSQL, Prisma & MongoDB',
    shortLabel: 'Databases',
    subtitle: 'Indexes, transactions, N+1 prevention, cursor pagination, MongoDB schema design, and aggregations.',
    resumeSkills: 'PostgreSQL · Prisma ORM · MongoDB · Mongoose',
  },
  {
    id: 'devops-cdn',
    label: 'Docker, K8s, AWS & CDN',
    shortLabel: 'DevOps & CDN',
    subtitle: 'Docker Compose stacks, mini-microservices, Kubernetes, CI/CD pipelines, and BunnyCDN performance.',
    resumeSkills: 'Docker · Kubernetes · Nginx · AWS · BunnyCDN',
  },
  {
    id: 'system-design',
    label: 'System Design & Core CS',
    shortLabel: 'System Design',
    subtitle: 'Designs directly tied to your resume: live bus GPS tracking, e-commerce orders, and DSA basics.',
    resumeSkills: 'System Design · DSA · OOP · Agile',
  },
];

export const RESUME_PREP_BANK: ResumePrepBankItem[] = [
  // ===================== EXPERIENCE & METRICS =====================
  {
    key: 'exp:fluxor-ownership',
    sectionId: 'experience',
    topic: 'Fluxor SWE',
    difficulty: 'Core',
    resumeRef: 'Fluxor · "4 production apps... 1,000+ users"',
    question:
      'Walk me through one of the 4 production apps you owned end-to-end at Fluxor — from database schema to Vercel deployment.',
    likelyFollowUp: 'What was the hardest bug or schema change you had to ship without breaking existing users?',
    modelAnswer:
      'Pick **Ention Laptop E-Commerce** or one flagship app and explain in 90 seconds:\n- **Problem:** Customers needed fast laptop browsing, comparisons, order tracking, and warranty lookup, while non-technical staff needed instant content updates.\n- **Data layer:** Designed normalized PostgreSQL tables via **Prisma** (users, products, variants/series, orders, warranties) with proper foreign keys and indexes on lookup fields like slug, SKU, and orderId.\n- **API & UI:** Built typed REST/Next.js endpoints with validation, paired with responsive **Next.js + TypeScript + Tailwind** pages and **Sanity CMS**.\n- **Deployment & impact:** Deployed to Vercel with environment separation, BunnyCDN for media, and monitored Lighthouse/error metrics for **1,000+ users**.\n\nKeep one concrete migration story ready (e.g., adding nullable column -> backfill -> mark required so live users never saw 500s).',
  },
  {
    key: 'exp:fluxor-sanity-metric',
    sectionId: 'experience',
    topic: 'Fluxor SWE',
    difficulty: 'Core',
    resumeRef: 'Fluxor · "cut update time from 1–2 days to under 10 minutes"',
    question:
      'How exactly did integrating Sanity CMS cut content update time from 1–2 days to under 10 minutes?',
    likelyFollowUp: 'How did you make sure updated content showed up immediately on the live Next.js site without rebuilding everything?',
    modelAnswer:
      '- **Before:** Banner, spec, and pricing updates were hardcoded in code — content team raised a ticket, dev edited JSX, opened PR, tested, and redeployed (1–2 days queue).\n- **After:** Modeled Sanity document schemas (laptop models, series, promos, FAQs) with required field validations and image hotspot/alt rules.\n- **Instant publish:** Content team edits inside Sanity Studio and clicks Publish; a **Sanity webhook** hits a secured Next.js revalidation endpoint (`revalidateTag` / `revalidatePath`) verifying an HMAC secret, refreshing only the changed page in seconds.\n- **Guardrail:** Validated CMS payloads with TypeScript/schema checks and graceful fallbacks so an incomplete draft cannot crash the storefront.',
  },
  {
    key: 'exp:fluxor-bunnycdn-metric',
    sectionId: 'experience',
    topic: 'Fluxor SWE',
    difficulty: 'Deep Dive',
    resumeRef: 'Fluxor · "BunnyCDN... image load -65%, Lighthouse 62 to 91"',
    question:
      'You raised Lighthouse from 62 to 91 and cut image load time by 65%. How did you measure it and what actually moved the score?',
    likelyFollowUp: 'Which Core Web Vital improved the most, and could moving to a CDN alone raise Lighthouse by 29 points?',
    modelAnswer:
      'Be honest and specific — interviewers catch fake numbers instantly!\n- **Measurement:** Ran Lighthouse (Mobile preset, throttled 4G) before and after across key pages (Home + Product Listing), averaging multiple runs to avoid noise, and checked real Network tab TTFB + image transfer size.\n- **What moved the score:**\n  1. **LCP (biggest gain):** Offloaded raw PNG/JPG assets to **BunnyCDN** with edge caching, WebP/AVIF auto-optimization, and responsive resizing (`srcset`/sizes).\n  2. **Preloading & priority:** Marked hero banner as high-priority/eager (`priority` in Next Image) while lazy-loading below-the-fold images.\n  3. **CLS & JS:** Added explicit width/height/aspect ratios to prevent layout shifts, and trimmed render-blocking scripts.\n- **Key point:** CDN lowered **TTFB + payload size** (the -65% image load), while preloading + lazy loading + sizing fixed the **62 → 91** Lighthouse score.',
  },
  {
    key: 'exp:fluxor-3d-60fps',
    sectionId: 'experience',
    topic: 'Fluxor Intern',
    difficulty: 'Deep Dive',
    resumeRef: 'Fluxor Intern · "3D wardrobe configurator... 60 FPS"',
    question:
      'How did you keep the React Three Fiber 3D wardrobe configurator running smoothly at 60 FPS when switching colors and materials?',
    likelyFollowUp: 'What happens if the user switches textures 20 times in a row — how do you avoid memory leaks?',
    modelAnswer:
      '- **Never recreate geometries/materials in render:** Memoized meshes and materials (`useMemo`) and mutated material properties (`material.color.set(...)`) instead of triggering full React tree remounts or recreating WebGL objects.\n- **Isolated state:** Stored active finish/color selections cleanly so only the target door/panel component updated.\n- **Asset optimization:** Used compressed **GLB/Draco** meshes, power-of-two compressed textures, and capped `dpr={[1, 2]}` so high-DPI laptops didn’t melt the GPU.\n- **Memory cleanup:** Disposed manually created textures/geometries on unmount or texture swap inside `useEffect` cleanup (WebGL resources are not automatically garbage-collected like JS objects!).\n- **60 FPS verification:** Checked frame budget (~16.6 ms/frame) using DevTools Performance + renderer stats (`calls`, `triangles`).',
  },
  {
    key: 'exp:rexknar-load-time',
    sectionId: 'experience',
    topic: 'RexKnar',
    difficulty: 'Core',
    resumeRef: 'RexKnar · "page load time by 40% via lazy loading, compression, code splitting"',
    question:
      'At RexKnar you improved page load time by 40%. What is the difference between lazy loading and code splitting, and where did you use each?',
    likelyFollowUp: 'Can aggressive code splitting ever hurt performance?',
    modelAnswer:
      '- **Code splitting** splits your JavaScript bundle into smaller chunks (e.g., `React.lazy` + `Suspense` per route, or dynamic `import()` for heavy modals/chart libraries) so the initial JS download and parse time drop.\n- **Lazy loading** defers loading **media or components** until the user scrolls near them (`loading="lazy"` or `IntersectionObserver`).\n- **Image compression** shrinks bytes transferred (WebP/AVIF, right-sizing thumbnails vs hero images).\n- **Trade-off:** Splitting *too* aggressively into tiny chunks creates extra HTTP waterfalls and flash-of-loading-spinner on fast clicks; split at **route boundaries and heavy optional UI**, not tiny buttons.',
  },
  {
    key: 'exp:tamilloft-gps',
    sectionId: 'experience',
    topic: 'TamilLoft',
    difficulty: 'Deep Dive',
    resumeRef: 'TamilLoft · "live GPS tracking... 2 colleges, 15 buses, Socket.IO & Google Maps"',
    question:
      'Explain how your TamilLoft live bus tracking system worked end-to-end with Socket.IO and Google Maps API.',
    likelyFollowUp: 'What happened when a bus driver lost 4G signal inside a tunnel or campus dead zone?',
    modelAnswer:
      '- **Data flow:** Driver device sent GPS coordinates (`busId`, `lat`, `lng`, `speed`, `timestamp`) periodically (e.g., every 3–5s) to the backend.\n- **Rooms for isolation:** Used **Socket.IO rooms** per college/route (`route:<id>`) so students on Bus A only received Bus A updates instead of broadcasting all 15 buses to every client.\n- **Map updates:** Updated existing Google Maps marker position + bearing smoothly rather than destroying/recreating markers every tick (keeps UI smooth and avoids flicker/API cost spikes).\n- **Offline/reconnect handling:** Marked buses as "Last seen X ago" when heartbeats stopped, queued/ignored out-of-order old timestamps, and re-joined rooms automatically on Socket.IO reconnect.',
  },
  {
    key: 'exp:tamilloft-bugs-prs',
    sectionId: 'experience',
    topic: 'TamilLoft',
    difficulty: 'Core',
    resumeRef: 'TamilLoft · "reviewed PRs, fixed 30+ production bugs"',
    question:
      'Tell me about a tough production bug you fixed at TamilLoft and what you look for during code reviews.',
    likelyFollowUp: 'How did you make sure the same bug never came back?',
    modelAnswer:
      'Use a crisp **STAR** story:\n- **Situation:** Example — duplicate attendance entries or stale bus markers showing wrong route status after flaky mobile network reconnects.\n- **Task & Action:** Reproduced with network throttling, inspected timestamps/Socket.IO listener cleanup (`socket.off`), added idempotency/unique constraint (`busId + studentId + date`), and verified on staging.\n- **Result:** Eliminated duplicate rows and stabilized live tracking.\n- **In PR reviews I check:** correctness & edge cases (nulls, empty lists, race conditions), API validation & auth, cleanup of listeners/timers, SQL query efficiency, and readable naming.',
  },
  {
    key: 'exp:why-switch-short-tenures',
    sectionId: 'experience',
    topic: 'Behavioral',
    difficulty: 'Trap',
    resumeRef: 'Timeline · TamilLoft (2024–25), RexKnar (2025), Fluxor (2025–Now)',
    question:
      'Your resume shows multiple roles between 2024 and 2026 while graduating in 2025. Why the transitions and what are you looking for next?',
    likelyFollowUp: 'What kind of team or engineering challenge do you want to stay with for the next 2–3 years?',
    modelAnswer:
      'Frame it confidently as **clear upward progression**:\n- **TamilLoft (Jun 2024 – Feb 2025):** Real-world student/early-career developer role building the college GPS bus system.\n- **RexKnar (Feb – Sep 2025):** Client-facing web developer internship shipping 2 full-stack apps during final semester.\n- **Fluxor Intern → Full-time SWE (Sep 2025 – Present):** Earned a full-time conversion in 3 months by taking the 3D configurator to production, then owned 4 production apps end-to-end.\n- **Now:** Ready to commit long-term to a product team solving deeper scale, reliability, and architecture challenges.',
  },

  // ===================== PROJECTS DEEP DIVE =====================
  {
    key: 'proj:ention-architecture',
    sectionId: 'projects',
    topic: 'Ention E-Commerce',
    difficulty: 'Core',
    resumeRef: 'Ention · "series browsing, model comparison, order tracking, warranty"',
    question:
      'How did you structure the data model and UI for laptop model comparison and order/warranty tracking on Ention?',
    likelyFollowUp: 'Why did you keep product content in Sanity CMS while keeping orders and warranty data in PostgreSQL?',
    modelAnswer:
      '- **Hybrid data boundary:**\n  - **Sanity CMS:** Marketing copy, hero banners, laptop specs/images, series metadata (Workbook, Swapbook) — optimized for frequent editorial edits + CDN caching.\n  - **PostgreSQL (via Prisma):** Transactional data (users, orders, order items, status history, warranty serial numbers) — needs ACID integrity and strict relations.\n- **Model comparison:** Normalized spec keys (CPU, RAM, storage, display, battery, weight) so comparing 2–3 laptops aligns cleanly side-by-side in URL query params (shareable links like `?compare=workbook-14,swapbook-pro`).\n- **Order & warranty:** Tracked order states explicitly (`PENDING → PAID → SHIPPED → DELIVERED`) and linked warranty records to unique device serial numbers.',
  },
  {
    key: 'proj:ention-locale-seo',
    sectionId: 'projects',
    topic: 'Ention E-Commerce',
    difficulty: 'Core',
    resumeRef: 'Ention · "locale-based routing, SEO metadata, Open Graph, cookie-consent"',
    question:
      'How did you implement locale-based routing, SEO metadata, and Open Graph tags in Next.js?',
    likelyFollowUp: 'Why do cookie-consent banners matter technically before firing analytics scripts?',
    modelAnswer:
      '- **Locale routing:** Used dynamic route prefix (`/[locale]/...`) or middleware to detect/redirect preferred locale (`Accept-Language` / cookie), with a canonical fallback and `hreflang` alternates so search engines don’t flag duplicate content.\n- **Dynamic SEO / OG tags:** Generated per-product metadata via `generateMetadata()` in App Router (title, description, canonical URL, `openGraph.images`, Twitter card) pulling directly from Sanity CMS product data.\n- **Cookie consent:** Blocked non-essential analytics/marketing scripts until the user accepted consent, storing preference in a cookie/localStorage and keeping strictly necessary cookies (session/cart) active.',
  },
  {
    key: 'proj:micro-db-per-service',
    sectionId: 'projects',
    topic: 'Microservices',
    difficulty: 'Deep Dive',
    resumeRef: 'Order Microservices · "users, products, orders, payments... each with its own PostgreSQL DB"',
    question:
      'In your Order Management Microservices project, why does each service have its own PostgreSQL database instead of sharing one DB?',
    likelyFollowUp: 'If Orders needs product price or user email, how do you get it without SQL JOINs across databases?',
    modelAnswer:
      '- **Why separate DBs (database-per-service):**\n  1. **Loose coupling:** Changing the `products` schema cannot silently break `orders` queries.\n  2. **Independent scaling & blast radius:** Heavy read traffic on `products` doesn’t starve `payments` DB connections.\n  3. **Clear ownership:** Only the owning service writes to its database.\n- **How services share data without cross-DB JOINs:**\n  - Synchronous **REST API** call at order time (e.g., `orders` validates price/stock from `products`) and **snapshots** the purchased price/name inside `order_items` so historical orders never change if product price updates later.\n  - Trade-off to mention honestly: **no cross-DB ACID transactions** and higher operational complexity.',
  },
  {
    key: 'proj:micro-distributed-failure',
    sectionId: 'projects',
    topic: 'Microservices',
    difficulty: 'Trap',
    resumeRef: 'Order Microservices · "REST APIs... orders, payments"',
    question:
      'Suppose a user creates an order, inventory is deducted in Products, then Payments fails or times out. How do you handle partial failure?',
    likelyFollowUp: 'What is the Saga pattern vs Outbox pattern in simple terms?',
    modelAnswer:
      'A single SQL rollback won’t work across separate PostgreSQL databases. Use:\n- **Explicit order state machine:** `CREATED → STOCK_RESERVED → PAYMENT_PENDING → CONFIRMED` (or `CANCELLED` / `REFUND_PENDING`).\n- **Saga pattern (compensating actions):** If Payment fails, trigger a compensating step to **release reserved stock** and mark the order `FAILED`.\n- **Idempotency keys:** Send an `Idempotency-Key` header on payment/reserve calls so retrying after a network timeout never double-charges or double-deducts stock.\n- **Outbox pattern (next-step improvement):** Write the order and an event row in the same local DB transaction, then let a worker reliably publish the event so messages are never lost if the broker/service crashes.',
  },
  {
    key: 'proj:micro-api-gateway',
    sectionId: 'projects',
    topic: 'Microservices',
    difficulty: 'Core',
    resumeRef: 'Order Microservices · "API gateway routing requests to the services"',
    question:
      'What responsibilities does your API Gateway handle in the Order Management Microservices setup?',
    likelyFollowUp: 'How does the API Gateway know where each service is running inside Kubernetes?',
    modelAnswer:
      '- **Gateway responsibilities:**\n  - Single public entry point (clients never know internal service URLs/ports).\n  - Path-based routing (`/api/users/*`, `/api/products/*`, `/api/orders/*`, `/api/payments/*`).\n  - Centralized concerns: **JWT auth verification**, **rate limiting**, **CORS**, request logging/correlation ID (`X-Request-Id`), and timeouts.\n- **Inside Kubernetes:** Routes to each service’s **ClusterIP Service DNS name** (e.g., `http://orders-svc:4002`), and K8s handles pod discovery and load balancing automatically across replicas.',
  },
  {
    key: 'proj:micro-monolith-vs-micro',
    sectionId: 'projects',
    topic: 'Microservices',
    difficulty: 'Trap',
    resumeRef: 'Order Microservices · "independent services"',
    question:
      'Honestly, for a small team of 2–3 developers, would you start with microservices or a modular monolith?',
    likelyFollowUp: 'When would you actually split a service out?',
    modelAnswer:
      'Senior engineers LOVE hearing pragmatic answers:\n- **Default for a small team:** Start with a **modular monolith** (separate folders/modules for `users`, `products`, `orders`, `payments` with clear interfaces and a single PostgreSQL DB). Faster development, real ACID transactions, simpler deploys and debugging.\n- **My microservices project** was deliberately built to learn service boundaries, Dockerization, API gateways, and Kubernetes orchestration.\n- **When I would split out:** Different scaling profile (e.g., heavy catalog reads vs payments), strict compliance/security isolation, independent deployment velocity across multiple teams, or a CPU-heavy worker.',
  },

  // ===================== REACT, REDUX, TS & 3D =====================
  {
    key: 'react:rerender-perf',
    sectionId: 'react',
    topic: 'React.js',
    difficulty: 'Core',
    resumeRef: 'Skills · "React.js"',
    question:
      'What causes a React component to re-render, and how do you debug and fix unnecessary re-renders?',
    likelyFollowUp: 'Does wrapping everything in useMemo and useCallback always make a React app faster?',
    modelAnswer:
      '- **Triggers:** State change (`useState`/`useReducer`), parent re-rendering (even if props look the same), or subscribed Context value changing.\n- **How I debug:** React DevTools **Profiler** (“Highlight updates” + flamegraph) to find *actual* slow renders before optimizing.\n- **Fixes (in order of effectiveness):**\n  1. **Push state down** closer to where it’s used.\n  2. **Compose via `children`** so static subtrees don’t re-render.\n  3. Split large Contexts (separate data from dispatch/UI state).\n  4. Only then use `React.memo`, `useMemo`, `useCallback` for expensive calculations or memoized children.\n- **Myth check:** Blindly memoizing cheap components adds memory + dependency comparison overhead and hurts readability.',
  },
  {
    key: 'react:useeffect-pitfalls',
    sectionId: 'react',
    topic: 'React.js',
    difficulty: 'Deep Dive',
    resumeRef: 'Skills · "React.js"',
    question:
      'What are the most common `useEffect` bugs you’ve seen in real apps (race conditions, stale closures, cleanup)?',
    likelyFollowUp: 'Why does React StrictMode run `useEffect` twice in development?',
    modelAnswer:
      '- **Race condition on fetch:** User searches "mac" then quickly "macbook"; older slower response overwrites newer results. Fix with **`AbortController`** in cleanup or an `ignore` boolean flag.\n- **Missing cleanup:** Forgot `socket.off(...)`, `clearInterval`, or `window.removeEventListener` — leads to duplicate events (super relevant to your TamilLoft Socket.IO app!) and memory leaks.\n- **Stale closure:** Reading state inside an interval/listener without updater function (`setCount(c => c + 1)`) or missing deps.\n- **StrictMode double-invoke:** Intentionally mounts → unmounts → remounts in dev to expose missing cleanup bugs immediately.',
  },
  {
    key: 'react:keys-reconciliation',
    sectionId: 'react',
    topic: 'React.js',
    difficulty: 'Trap',
    resumeRef: 'Skills · "React.js"',
    question:
      'Why is using array index as a React `key` dangerous when filtering or reordering items?',
    likelyFollowUp: 'When *is* array index safe as a key?',
    modelAnswer:
      '- React matches old and new elements by `key` to preserve DOM/component state. If you insert, delete, or sort items using index keys, React shifts state (input values, checkboxes, open accordions) onto the **wrong item**!\n- **Fix:** Always use a stable unique ID (`product.id`, `bus.id`).\n- **Only safe when:** the list is completely static, never filtered/reordered/inserted, and items have no internal state.',
  },
  {
    key: 'react:redux-vs-context',
    sectionId: 'react',
    topic: 'Redux',
    difficulty: 'Core',
    resumeRef: 'Skills · "Redux"',
    question:
      'When would you choose Redux Toolkit over React Context API, and how does Redux Toolkit prevent extra re-renders?',
    likelyFollowUp: 'Should API server data (products, orders) live in Redux or somewhere else?',
    modelAnswer:
      '- **Context API:** Great for low-frequency global values (theme, locale, auth user). Any value change re-renders *every* consumer subscribed to that context.\n- **Redux Toolkit:** Better for complex, frequently updated client state (cart, multi-step configurator, undo/redo, shared filters). Components subscribe with **selectors** (`useSelector`) so they only re-render when *their selected slice* changes.\n- **Server cache:** Today, server-fetched data is cleaner in **React Query/SWR** (built-in caching, deduplication, stale refetching) or Next.js Server Components, keeping Redux focused on pure client state.',
  },
  {
    key: 'react:typescript-practical',
    sectionId: 'react',
    topic: 'TypeScript',
    difficulty: 'Core',
    resumeRef: 'Skills · "TypeScript"',
    question:
      'Explain `unknown` vs `any`, `interface` vs `type`, and discriminated unions with a real example from your apps.',
    likelyFollowUp: 'Does TypeScript validate API responses at runtime?',
    modelAnswer:
      '- **`unknown` vs `any`:** `any` disables type checking completely; `unknown` forces you to narrow/check the type before using it (safe for `catch (err)` and raw API payloads).\n- **`interface` vs `type`:** Use `interface` for extendable object shapes; use `type` for unions, intersections, and tuples.\n- **Discriminated union example:**\n  ```ts\n  type ApiState<T> =\n    | { status: "loading" }\n    | { status: "error"; message: string }\n    | { status: "success"; data: T };\n  ```\n  Prevents impossible states like `isLoading: true` + `error: "fail"`.\n- **Runtime trap:** TypeScript is **erased at compile time** — always validate untrusted API/form inputs at runtime using **Zod**.',
  },
  {
    key: 'react:tailwind-css',
    sectionId: 'react',
    topic: 'Tailwind CSS',
    difficulty: 'Core',
    resumeRef: 'Skills · "Tailwind CSS, Responsive Web Design"',
    question:
      'Why does `className={`bg-${color}-500`}` break in Tailwind CSS production builds?',
    likelyFollowUp: 'How do you keep a Tailwind codebase maintainable instead of huge repetitive class strings?',
    modelAnswer:
      '- **Dynamic class trap:** Tailwind scans source files statically as plain text at build time to tree-shake unused CSS. Constructing class names dynamically with template literals hides the full class name from the scanner, so it gets purged in production!\n- **Fix:** Use a static lookup map (`{ red: "bg-red-500", green: "bg-green-500" }`).\n- **Maintainability:** Extract reusable UI primitives (`Button`, `Modal`, `Card`) with typed variant maps and CSS custom properties for theming.',
  },
  {
    key: 'react:js-event-loop',
    sectionId: 'react',
    topic: 'JavaScript (ES6+)',
    difficulty: 'Deep Dive',
    resumeRef: 'Skills · "JavaScript (ES6+)"',
    question:
      'In JavaScript, what is the execution order of synchronous code, `Promise.then`, and `setTimeout(..., 0)` — and why?',
    likelyFollowUp: 'What happens to a React/Node UI if you run a heavy synchronous loop?',
    modelAnswer:
      'Order: **1. Synchronous call stack → 2. Microtask queue (`Promise.then`, `queueMicrotask`, `await` continuation) → 3. Macrotask queue (`setTimeout`, I/O callbacks)**.\n- After the call stack clears, JS drains **all** queued microtasks before running the next macrotask or painting a browser frame.\n- A heavy synchronous loop blocks the single main thread — in React it drops frames (no 60 FPS!), and in Node.js it freezes every other user’s HTTP request.',
  },
  {
    key: 'react:three-fiber-internals',
    sectionId: 'react',
    topic: 'React Three Fiber',
    difficulty: 'Deep Dive',
    resumeRef: 'Fluxor Intern · "React Three Fiber (Three.js)"',
    question:
      'In React Three Fiber, why should you never call `setState` inside `useFrame`?',
    likelyFollowUp: 'How *do* you animate a mesh smoothly at 60 FPS inside `useFrame`?',
    modelAnswer:
      '- `useFrame` runs on every animation frame (~60 times/sec). Calling `setState` inside it forces React reconciliation 60×/sec, causing garbage-collection pauses and jank.\n- **Correct pattern:** Hold a `useRef<THREE.Mesh>` and mutate Three.js properties directly inside `useFrame((_, delta) => { meshRef.current.rotation.y += delta; })` — multiplying by `delta` keeps animation speed identical on 60Hz and 120Hz displays!',
  },

  // ===================== NEXT.JS, SEO & SANITY =====================
  {
    key: 'next:rendering-strategies',
    sectionId: 'nextjs',
    topic: 'Next.js',
    difficulty: 'Core',
    resumeRef: 'Skills · "Next.js" · Ention E-Commerce',
    question:
      'In an e-commerce app like Ention, which pages should use SSG/ISR, SSR, or CSR — and why?',
    likelyFollowUp: 'What is the trade-off between time-based ISR and on-demand revalidation?',
    modelAnswer:
      '- **SSG / ISR (static + revalidate):** Home page, laptop series pages, product detail specs, warranty info — super fast CDN TTFB + great SEO, updated via **on-demand revalidation** when Sanity CMS publishes.\n- **SSR (dynamic per request):** Personalized cart checkout, server-gated order detail pages, or live inventory/pricing checks where stale cached HTML is unacceptable.\n- **CSR (client interactive):** Comparison toggles, filter drawers, 3D wardrobe configurator, live order tracking polling.\n- **On-demand vs time-based ISR:** Time-based (`revalidate: 60`) serves stale data up to 60s and wastes rebuilds when nothing changed; on-demand (`revalidateTag` via webhook) updates instantly *only* when data actually changes.',
  },
  {
    key: 'next:rsc-vs-client',
    sectionId: 'nextjs',
    topic: 'Next.js',
    difficulty: 'Deep Dive',
    resumeRef: 'Skills · "Next.js"',
    question:
      'What is the real difference between Server Components and Client Components in Next.js App Router — and does `"use client"` disable SSR?',
    likelyFollowUp: 'Can you import a Server Component inside a Client Component?',
    modelAnswer:
      '- **Server Components (default):** Run only on the server, ship **zero JS** to the browser, can safely query DB/Prisma or read secrets directly.\n- **Client Components (`"use client"`):** Still **pre-rendered to HTML on the server** on initial page load (SSR!), *then* hydrated in the browser so hooks (`useState`, `useEffect`) and event handlers work.\n- **Composition rule:** You **cannot** `import` a Server Component directly inside a `"use client"` file, **but** you *can* pass a Server Component as `children` prop into a Client Component wrapper (e.g., `<Modal><ServerDetails /></Modal>`).',
  },
  {
    key: 'next:api-route-vs-action',
    sectionId: 'nextjs',
    topic: 'Next.js',
    difficulty: 'Core',
    resumeRef: 'Fluxor · "Next.js... REST APIs"',
    question:
      'When do you use Next.js Route Handlers (REST APIs) vs Server Actions?',
    likelyFollowUp: 'What security checks do you still need on a Server Action?',
    modelAnswer:
      '- **Route Handlers (`/api/...`):** Best for **webhooks** (Razorpay, Stripe, Sanity CMS), public/mobile app APIs, custom HTTP status codes/headers, streaming responses, and third-party consumers.\n- **Server Actions:** Great for internal UI mutations/forms with seamless revalidation and minimal boilerplate.\n- **Security trap:** Server Actions are still **public HTTP POST endpoints** under the hood — you must **always verify auth, authorization, and Zod input validation** inside every Server Action!',
  },
  {
    key: 'next:caching-pitfalls',
    sectionId: 'nextjs',
    topic: 'Next.js',
    difficulty: 'Trap',
    resumeRef: 'Fluxor · "Next.js... Vercel"',
    question:
      'Why might a user on Next.js briefly see stale product data or accidentally see another user’s cached data?',
    likelyFollowUp: 'How do you prevent private user data from ever being cached publicly?',
    modelAnswer:
      '- **Stale product data:** Forgetting to call `revalidateTag`/`revalidatePath` after a Sanity or DB update, or relying on aggressive full-route/CDN caching.\n- **Private data leak risk:** Caching a response that depends on cookies/auth headers with `Cache-Control: public` or static rendering. For user-specific pages/APIs (orders, account), mark dynamic (`noStore()` / `dynamic = "force-dynamic"`) and send `Cache-Control: private, no-store`.',
  },
  {
    key: 'next:sanity-groq',
    sectionId: 'nextjs',
    topic: 'Sanity CMS',
    difficulty: 'Core',
    resumeRef: 'Fluxor · "Sanity headless CMS"',
    question:
      'How do you avoid over-fetching from Sanity CMS and handle broken/missing images safely?',
    likelyFollowUp: 'How do you secure the Sanity-to-Next.js revalidation webhook?',
    modelAnswer:
      '- **Projections in GROQ:** Query only the fields each page actually renders (e.g., `title, "slug": slug.current, mainImage`) instead of returning entire rich-text documents on listing cards.\n- **Image safety:** Use Sanity’s image URL builder with explicit width/format (`auto("format").fit("max")`), always include fallback placeholders when an editor forgets an image, and map `alt` text.\n- **Webhook security:** Verify Sanity’s HMAC signature header using a server-side secret (`timingSafeEqual`) before calling `revalidateTag` so attackers can’t spam cache invalidations.',
  },
  {
    key: 'next:vercel-env-edge',
    sectionId: 'nextjs',
    topic: 'Vercel',
    difficulty: 'Core',
    resumeRef: 'Fluxor · "deployment on Vercel"',
    question:
      'On Vercel, what happens to your database connections and in-memory state in serverless functions?',
    likelyFollowUp: 'What’s the difference between `NEXT_PUBLIC_` variables and normal env variables?',
    modelAnswer:
      '- **Serverless gotcha:** Functions scale horizontally and can spin up fresh instances per burst — so **in-memory variables/Maps are NOT shared** across instances (use Redis/DB for shared rate limits/sessions), and every cold instance can open its own PostgreSQL connection (use **connection pooling** like PgBouncer / Prisma Accelerate / RDS Proxy!).\n- **Env safety:** `NEXT_PUBLIC_*` gets bundled into client browser JS (visible to everyone!). Secrets like `DATABASE_URL`, `STRIPE_SECRET_KEY`, and `SANITY_WEBHOOK_SECRET` must **never** use `NEXT_PUBLIC_`.',
  },

  // ===================== NODE.JS, APIS & PAYMENTS =====================
  {
    key: 'node:event-loop-blocking',
    sectionId: 'node-payments',
    topic: 'Node.js',
    difficulty: 'Core',
    resumeRef: 'Skills · "Node.js, Express.js"',
    question:
      'Why is Node.js fast for I/O-heavy REST APIs, and what kinds of tasks block it?',
    likelyFollowUp: 'How would you handle CPU-heavy tasks like PDF generation or large image resizing in Node.js?',
    modelAnswer:
      '- Node runs JS on a single main thread with an **event loop** delegating async I/O (DB queries, HTTP calls, disk reads) to OS/libuv worker pool — so thousands of concurrent I/O requests don’t waste threads.\n- **What blocks it:** Heavy synchronous CPU work (`JSON.parse` on huge payloads, nested loops, sync `crypto`/`fs.readFileSync`, catastrophic regex backtracking) freezes *every* concurrent request.\n- **Fix:** Offload CPU-heavy work to **Worker Threads**, a background **job queue** (BullMQ/SQS), or a CDN transform service (like **BunnyCDN** for images!).',
  },
  {
    key: 'node:express-error-middleware',
    sectionId: 'node-payments',
    topic: 'Express.js',
    difficulty: 'Core',
    resumeRef: 'Skills · "Express.js, REST APIs"',
    question:
      'How do you structure Express middleware, input validation, and centralized error handling in production?',
    likelyFollowUp: 'Why does Express error middleware require exactly 4 arguments `(err, req, res, next)`?',
    modelAnswer:
      '- **Layering:** `routes` (HTTP paths) → `controllers` (parse/validate request with Zod, return status) → `services` (business rules) → `repository/Prisma` (DB queries).\n- **Middleware order:** Request ID/logging → CORS/security headers (`helmet`) → body size limit → rate limiter → auth → routes → **404 handler** → **error handler**.\n- **4-arg rule:** Express inspects `fn.length === 4` to recognize error-handling middleware; omit `next` and Express treats it as a normal route handler and never invokes it on errors.\n- **Never leak stack traces** or raw DB errors in production JSON responses.',
  },
  {
    key: 'node:rest-design',
    sectionId: 'node-payments',
    topic: 'REST APIs',
    difficulty: 'Core',
    resumeRef: 'Skills · "REST APIs"',
    question:
      'Explain HTTP status codes and idempotency: `PUT` vs `PATCH` vs `POST`, and `401` vs `403`.',
    likelyFollowUp: 'How do you make a `POST /orders` endpoint safe if a client retries on slow mobile internet?',
    modelAnswer:
      '- **`PUT` vs `PATCH` vs `POST`:** `PUT` replaces the resource (idempotent), `PATCH` updates partial fields, `POST` creates a new resource (not naturally idempotent).\n- **`401` vs `403`:** `401 Unauthorized` = not authenticated (missing/expired token); `403 Forbidden` = authenticated, but lacks permission for this resource.\n- **Safe retries on `POST`:** Client generates a unique `Idempotency-Key` UUID per submit; server stores `(userId, key)` with a unique DB constraint and returns the original created order on retries instead of creating duplicates.',
  },
  {
    key: 'node:razorpay-stripe-webhooks',
    sectionId: 'node-payments',
    topic: 'Payments',
    difficulty: 'Trap',
    resumeRef: 'Skills · "Payment Gateway Integration (Razorpay, Stripe)"',
    question:
      'Never trust the frontend callback for marking an order PAID. Walk through the exact secure Razorpay/Stripe payment flow.',
    likelyFollowUp: 'What if the webhook arrives twice — or arrives before the user’s browser redirects back?',
    modelAnswer:
      'This is one of the **#1 practical interview questions** for anyone listing Razorpay/Stripe!\n1. **Server creates order/intent:** Reads **authoritative price from PostgreSQL** (never trust `amount` sent by browser!), creates Razorpay Order / Stripe PaymentIntent, saves order as `PENDING`.\n2. **Browser opens checkout:** User pays; frontend receives checkout success callback and shows “Confirming payment…”.\n3. **Server-to-server webhook confirms payment:**\n   - Read the **raw request body** (before `express.json()` parses it!).\n   - Verify **HMAC signature** (`X-Razorpay-Signature` / `Stripe-Signature`) using `crypto.timingSafeEqual`.\n   - Check **idempotency** (`event.id` unique table or already `PAID`) so duplicate webhooks are harmless.\n   - Update order to `PAID` inside a DB transaction.\n4. **Frontend polls or checks order status** — works even if user closes the browser tab mid-redirect!',
  },
  {
    key: 'node:socketio-scaling',
    sectionId: 'node-payments',
    topic: 'Socket.IO',
    difficulty: 'Deep Dive',
    resumeRef: 'TamilLoft · "real-time location updates with Socket.IO"',
    question:
      'Your Socket.IO bus tracker works on 1 Node server. What breaks when you deploy 3 servers behind a load balancer, and how do you fix it?',
    likelyFollowUp: 'Why do WebSockets need either sticky sessions or a Redis adapter?',
    modelAnswer:
      '- **What breaks:** A bus driver connects to Server A; a student connects to Server B. When Server A runs `io.to("route:5").emit(...)`, the student on Server B **never receives it** because rooms live in Server A’s RAM!\n- **Fix (two pieces):**\n  1. **Redis Pub/Sub Adapter** (`@socket.io/redis-adapter`) broadcasts events across all Node instances so Server B receives and forwards to its connected sockets.\n  2. **Sticky sessions** (for Socket.IO HTTP long-polling fallback handshake) OR enforce WebSocket transport + proper reverse-proxy `Upgrade` headers.',
  },
  {
    key: 'node:auth-jwt-cookies',
    sectionId: 'node-payments',
    topic: 'Auth & Security',
    difficulty: 'Deep Dive',
    resumeRef: 'Skills · "Node.js, Express.js, REST APIs"',
    question:
      'How do you store auth tokens safely in a browser app — `localStorage` vs `HttpOnly` cookies — and how do access + refresh tokens work?',
    likelyFollowUp: 'What is CSRF and how do `SameSite` cookies protect against it?',
    modelAnswer:
      '- **Avoid `localStorage` for long-lived tokens:** Any XSS script can steal it (`localStorage.getItem`).\n- **Safer pattern:** Short-lived **access token** (15 min) + long-lived rotating **refresh token** (7–30 days) stored inside an **`HttpOnly; Secure; SameSite`** cookie (JS cannot read it!).\n- **CSRF protection:** `SameSite=Lax/Strict` blocks cross-site form/fetch cookies; for cross-origin iframe/API setups using `SameSite=None`, add a custom header (`X-Requested-With`) or CSRF token + strict CORS allowlist (never `*` with `credentials: true`).',
  },

  // ===================== POSTGRESQL, PRISMA & MONGODB =====================
  {
    key: 'db:indexes-explain',
    sectionId: 'databases',
    topic: 'PostgreSQL',
    difficulty: 'Core',
    resumeRef: 'Skills · "PostgreSQL, SQL"',
    question:
      'An orders query on PostgreSQL suddenly gets slow at 1M rows. How do you diagnose it and decide which index to add?',
    likelyFollowUp: 'In a composite index `(user_id, created_at)`, does a query filtering only by `created_at` use it?',
    modelAnswer:
      '- **Diagnose first:** Run **`EXPLAIN ANALYZE`** — look for `Seq Scan` (full table scan), high actual vs estimated rows, and disk sorts.\n- **Choose index carefully:** Add B-Tree indexes on foreign keys, `WHERE` filters, `JOIN` columns, and `ORDER BY` (e.g., `CREATE INDEX idx_orders_user_created ON orders (user_id, created_at DESC)`).\n- **Leftmost-prefix rule:** `(user_id, created_at)` speeds up `WHERE user_id = ?` and `WHERE user_id = ? ORDER BY created_at DESC`, **not** `WHERE created_at > ?` alone.\n- **Write trade-off:** Every index speeds reads but slows `INSERT/UPDATE/DELETE` and uses disk/RAM — don’t index low-cardinality columns like a boolean blindly.',
  },
  {
    key: 'db:n-plus-one',
    sectionId: 'databases',
    topic: 'Prisma ORM',
    difficulty: 'Core',
    resumeRef: 'Skills · "Prisma ORM"',
    question:
      'What is the N+1 query problem in Prisma, and how do you catch and fix it?',
    likelyFollowUp: 'What’s the difference between Prisma `include` and `select`, and why does over-selecting hurt?',
    modelAnswer:
      '- **N+1 problem:** Fetching 50 orders in 1 query, then looping over each order and running `prisma.orderItem.findMany({ where: { orderId } })` → **51 database round trips**!\n- **Fix:** Use Prisma `include` or `select` with nested relations (fetches in 1–2 batched queries using `WHERE orderId IN (...)`), and enable Prisma query logging in dev to spot repeated identical queries.\n- **`select` vs `include`:** `include` returns *every* column (including big JSON/notes blobs + sensitive fields like `passwordHash`!); **`select` fetches only the exact columns needed** — faster and safer.',
  },
  {
    key: 'db:transactions-race',
    sectionId: 'databases',
    topic: 'PostgreSQL',
    difficulty: 'Trap',
    resumeRef: 'Skills · "PostgreSQL" · Ention / Order Microservices',
    question:
      'Two users try to buy the last laptop in stock at the exact same millisecond. How do you guarantee stock never goes negative?',
    likelyFollowUp: 'Why is “SELECT stock -> check > 0 -> UPDATE stock = stock - 1” broken under concurrency?',
    modelAnswer:
      '- **Why read-then-write fails:** Both requests read `stock = 1`, both pass `if (stock > 0)`, and both decrement → stock becomes `-1` (double-sell race condition!).\n- **Clean atomic fix (best for stock):** Conditional update in a single SQL statement inside a transaction:\n  ```sql\n  UPDATE products SET stock = stock - 1\n  WHERE id = $1 AND stock >= 1\n  RETURNING stock;\n  ```\n  If 0 rows returned → out of stock! PostgreSQL row-level locks serialize concurrent updates automatically.\n- **Safety net:** Also add a DB **`CHECK (stock >= 0)`** constraint so buggy code can never corrupt inventory.\n- **Alternative:** `SELECT ... FOR UPDATE` pessimistic locking inside `prisma.$transaction`.',
  },
  {
    key: 'db:prisma-migrations',
    sectionId: 'databases',
    topic: 'Prisma ORM',
    difficulty: 'Core',
    resumeRef: 'Skills · "Prisma ORM" · Fluxor',
    question:
      'What is the difference between `prisma db push`, `prisma migrate dev`, and `prisma migrate deploy`?',
    likelyFollowUp: 'How do you rename a column on a live production table without causing downtime?',
    modelAnswer:
      '- **`db push`:** Prototyping only — syncs schema without migration history (can drop data!). Never use in production.\n- **`migrate dev`:** Local development — generates SQL migration files and applies them.\n- **`migrate deploy`:** CI/CD & production — applies existing committed migrations safely without resetting data.\n- **Zero-downtime rename (Expand–Contract):** 1. Add new column → 2. Dual-write & backfill → 3. Switch reads to new column → 4. Deploy & drop old column later.',
  },
  {
    key: 'db:acid-isolation',
    sectionId: 'databases',
    topic: 'PostgreSQL',
    difficulty: 'Deep Dive',
    resumeRef: 'Skills · "PostgreSQL, SQL"',
    question:
      'What are ACID properties, and what is PostgreSQL’s default transaction isolation level?',
    likelyFollowUp: 'What is the difference between `DELETE`, `TRUNCATE`, and `DROP`?',
    modelAnswer:
      '- **ACID:** **Atomicity** (all or nothing), **Consistency** (constraints always hold), **Isolation** (concurrent transactions don’t corrupt each other), **Durability** (committed data survives crashes via WAL).\n- **PostgreSQL default isolation:** **`READ COMMITTED`** (no dirty reads, but non-repeatable reads/phantom reads can happen if you run two separate SELECTs inside one transaction — use `REPEATABLE READ` or atomic UPDATEs when needed).\n- **`DELETE` vs `TRUNCATE` vs `DROP`:** `DELETE` removes matching rows (logs each row, triggers run, slower); `TRUNCATE` clears all rows fast; `DROP` deletes the entire table definition + data.',
  },
  {
    key: 'db:postgres-vs-mongo',
    sectionId: 'databases',
    topic: 'MongoDB',
    difficulty: 'Core',
    resumeRef: 'Skills · "PostgreSQL, MongoDB"',
    question:
      'You list both PostgreSQL and MongoDB. Why did you pick PostgreSQL for Fluxor and your microservices instead of MongoDB?',
    likelyFollowUp: 'When would you actually choose MongoDB over PostgreSQL?',
    modelAnswer:
      '- **Why PostgreSQL for e-commerce/orders/transport:** Strong relational links (users ↔ orders ↔ items ↔ warranties; colleges ↔ buses ↔ routes ↔ attendance), strict schemas/constraints, complex reporting JOINs, and mature ACID transactions.\n- **When MongoDB fits better:** Rapidly evolving/polymorphic documents (varying catalog attributes, logs/activity feeds, nested read-heavy payloads queried together without cross-entity JOINs).\n- **Bonus point:** PostgreSQL `JSONB` also covers many flexible-field cases without losing relational guarantees!',
  },
  {
    key: 'db:connection-pooling',
    sectionId: 'databases',
    topic: 'PostgreSQL',
    difficulty: 'Deep Dive',
    resumeRef: 'Skills · "PostgreSQL, Prisma, Vercel"',
    question:
      'Why do apps deployed on Vercel or Kubernetes suddenly hit “too many connections” on PostgreSQL?',
    likelyFollowUp: 'How do you fix it cleanly with Prisma?',
    modelAnswer:
      '- PostgreSQL forks a process/backend per connection (~few MB RAM each), typically capped around 100–200 connections.\n- Every serverless cold start or K8s replica creates its own Prisma pool — 50 replicas × 10 connections = **500 connections → DB crashes**.\n- **Fix:** Put a connection pooler (**PgBouncer** / Supabase Pooler / RDS Proxy) between app and Postgres (transaction pooling mode), keep a singleton `PrismaClient` per process (never `new PrismaClient()` inside route handlers!), and pass `DIRECT_URL` only for migrations.',
  },

  // ===================== DOCKER, K8S, AWS & CDN =====================
  {
    key: 'ops:dockerfile-best-practices',
    sectionId: 'devops-cdn',
    topic: 'Docker',
    difficulty: 'Core',
    resumeRef: 'Skills · "Docker" · Order Microservices',
    question:
      'How do you write a small, fast, production-ready Dockerfile for a Node.js / TypeScript microservice?',
    likelyFollowUp: 'Why does the order of `COPY package.json` vs `COPY . .` matter so much?',
    modelAnswer:
      '- **Layer caching:** Copy `package*.json` and run `npm ci` *before* copying source code so editing one `.ts` file reuses the cached `node_modules` layer instead of reinstalling everything!\n- **Multi-stage build:** Stage 1 (`builder`) installs devDeps & compiles TypeScript → Stage 2 (`runner` on `node:20-alpine` or `slim`) copies only `dist/` and production deps (cuts image from ~1GB to ~150MB).\n- **Security & hygiene:** Add `.dockerignore` (exclude `node_modules`, `.env`, `.git`), run as non-root `USER node`, and **never bake secrets into `Dockerfile` `ENV` layers**.',
  },
  {
    key: 'ops:k8s-core-concepts',
    sectionId: 'devops-cdn',
    topic: 'Kubernetes',
    difficulty: 'Core',
    resumeRef: 'Skills · "Kubernetes" · Order Microservices',
    question:
      'Explain Pod, Deployment, Service, ConfigMap, Secret, and Ingress using your Order Management Microservices as the example.',
    likelyFollowUp: 'Why do Pods have ephemeral IPs and how does a Service solve that?',
    modelAnswer:
      '- **Pod:** Smallest deployable unit (runs one container instance, e.g., one `orders` API process). IPs change whenever a pod restarts.\n- **Deployment:** Declares desired replica count (e.g., 3 `orders` pods) and handles rolling updates/self-healing if a pod crashes.\n- **Service:** Stable virtual IP/DNS (`orders-svc`) that load-balances across healthy matching pods.\n- **ConfigMap / Secret:** Non-sensitive config (port, log level) vs sensitive values (`DATABASE_URL`, JWT secret) injected at runtime.\n- **Ingress:** Routes external HTTPS traffic to the right internal Service (API Gateway entrypoint).',
  },
  {
    key: 'ops:k8s-probes-shutdown',
    sectionId: 'devops-cdn',
    topic: 'Kubernetes',
    difficulty: 'Deep Dive',
    resumeRef: 'Skills · "Kubernetes"',
    question:
      'What is the difference between a liveness probe and a readiness probe — and what happens during a rolling deploy without graceful shutdown?',
    likelyFollowUp: 'Should `/healthz` (liveness) query PostgreSQL? Why or why not?',
    modelAnswer:
      '- **Readiness probe (`/readyz`):** “Can this pod accept traffic right now?” If DB is unreachable, K8s removes the pod from the Service load balancer without restarting it.\n- **Liveness probe (`/healthz`):** “Is the process deadlocked?” Failure causes K8s to **kill and restart** the container.\n- **Trap:** Putting a DB check inside **liveness** causes a cascading restart storm across all pods if Postgres blips for 5 seconds!\n- **Graceful shutdown:** Handle `SIGTERM` → stop accepting new requests → finish in-flight HTTP/DB calls → exit cleanly so users don’t see 502 errors during deploys.',
  },
  {
    key: 'ops:cicd-pipeline',
    sectionId: 'devops-cdn',
    topic: 'CI/CD',
    difficulty: 'Core',
    resumeRef: 'Skills · "CI/CD, Git, GitHub"',
    question:
      'Walk through a solid CI/CD pipeline on GitHub Actions from opening a PR to deploying to production.',
    likelyFollowUp: 'How do you handle database migrations or rollback safely in CI/CD?',
    modelAnswer:
      '- **On PR (CI):** Install deps (`npm ci`) → TypeScript check (`tsc --noEmit`) → Lint → Unit/API tests → Build check. Block merge on failure.\n- **On merge to `main` (CD):** Build & tag Docker image with **git commit SHA** (not just `:latest`!) → push to registry → run backwards-compatible DB migration → rolling deploy → hit smoke check.\n- **Rollback:** Redeploy previous SHA tag immediately; avoid destructive migrations in the same deploy as code changes.',
  },
  {
    key: 'ops:aws-bunnycdn',
    sectionId: 'devops-cdn',
    topic: 'AWS & BunnyCDN',
    difficulty: 'Core',
    resumeRef: 'Skills · "AWS, BunnyCDN" · Fluxor',
    question:
      'How does a CDN like BunnyCDN actually speed up images, and how do you handle cache invalidation when a product image changes?',
    likelyFollowUp: 'Why shouldn’t users upload large images directly *through* your Node.js server to cloud storage?',
    modelAnswer:
      '- **How CDN works:** Serves cached assets from edge POPs geographically close to users, reducing round-trip latency + offloading bandwidth from your origin server, plus on-the-fly WebP/AVIF resizing.\n- **Cache invalidation:** Prefer **content-hashed / versioned URLs** (`laptop-hero.v2.webp` or `?v=<hash>`) with long `Cache-Control: public, max-age=31536000, immutable`. If overwriting the same filename, purge the URL via CDN API.\n- **Direct uploads:** Generate a **presigned S3/storage URL** on the backend so browsers upload straight to storage without wasting your Node.js RAM/bandwidth.',
  },

  // ===================== SYSTEM DESIGN & CORE CS =====================
  {
    key: 'sd:bus-tracking-scale',
    sectionId: 'system-design',
    topic: 'System Design',
    difficulty: 'Deep Dive',
    resumeRef: 'TamilLoft · "live GPS tracking... 15 buses" → Scale to 10,000 buses',
    question:
      'Your TamilLoft tracker handles 15 buses cleanly. How would you redesign it to handle 10,000 buses and 200,000 students watching live?',
    likelyFollowUp: 'Would you write every single GPS ping directly into PostgreSQL?',
    modelAnswer:
      'Structured 4-step answer:\n1. **Ingest:** Buses send pings every 3–5s (~2,000–3,300 writes/sec). Put an API Gateway/ingest tier sending pings to **Kafka / Redis Streams** (buffer bursts).\n2. **Hot vs Cold storage:** Do **NOT** hammer PostgreSQL with every raw ping! Keep each bus’s **latest location in Redis** (O(1) read/write, tiny memory), and batch-flush historical breadcrumbs into **TimescaleDB / partitioned PostgreSQL** for route/attendance reports.\n3. **Fan-out:** Stateless WebSocket/Socket.IO cluster backed by **Redis Pub/Sub adapter**, using route-scoped rooms (`route:<id>`) and throttling broadcasts to 1–2s.\n4. **Reliability:** Heartbeat TTL marks offline buses automatically; ignore older out-of-order timestamps.',
  },
  {
    key: 'sd:ecommerce-flash-sale',
    sectionId: 'system-design',
    topic: 'System Design',
    difficulty: 'Deep Dive',
    resumeRef: 'Ention + Order Microservices',
    question:
      'Design a flash-sale checkout for Ention when 50,000 users click “Buy Now” at once for 500 laptops.',
    likelyFollowUp: 'Where is the main bottleneck, and how do you protect PostgreSQL?',
    modelAnswer:
      '- **Read path:** Cache product pages/specs on **CDN / ISR + Redis** — almost zero DB hits for browsing.\n- **Admission control:** Rate-limit per user/IP and optionally pre-check/decrement stock atomically in **Redis Lua script** so 49,500 sold-out requests fail fast in memory instead of crushing Postgres!\n- **Write path:** Accepted buyers receive a short-lived reservation (e.g., 10 min TTL) backed by a **queue**, then confirmed with **atomic PostgreSQL conditional UPDATE (`stock >= 1`) + `Idempotency-Key` + Razorpay/Stripe webhook**.\n- **Recovery:** Expired unpaid reservations release stock automatically via scheduled job/TTL.',
  },
  {
    key: 'sd:rate-limiting',
    sectionId: 'system-design',
    topic: 'System Design',
    difficulty: 'Core',
    resumeRef: 'Skills · "System Design, REST APIs"',
    question:
      'How do you implement API rate limiting on a production Node.js backend with multiple instances?',
    likelyFollowUp: 'What HTTP status code and header do you return when a client exceeds the limit?',
    modelAnswer:
      '- **Algorithms:** **Token Bucket** (allows small bursts smoothly) or **Sliding Window** (accurate rolling cap).\n- **Multi-instance trap:** An in-memory `Map` only limits *per server*. Use **Redis** (atomic `INCR` + `EXPIRE` or Lua script) so all servers share the same counter.\n- **Response:** Return **`429 Too Many Requests`** with a **`Retry-After`** header (seconds to wait). Rate limit stricter on sensitive endpoints (`/login`, `/payments`, webhooks).',
  },
  {
    key: 'sd:oop-solid',
    sectionId: 'system-design',
    topic: 'OOP',
    difficulty: 'Core',
    resumeRef: 'Skills · "Object-Oriented Programming"',
    question:
      'Give a real example from your own codebase of Dependency Inversion / Strategy Pattern (e.g., Razorpay vs Stripe payments).',
    likelyFollowUp: 'Why is composition usually preferred over deep class inheritance?',
    modelAnswer:
      '- **Real example from your resume:** Define a `PaymentProvider` interface (`createOrder`, `verifyWebhook`, `refund`). Implement `RazorpayProvider` and `StripeProvider` separately. Your `OrderService` depends only on `PaymentProvider` — switching or adding a gateway requires **zero edits** to order logic (Open/Closed + Dependency Inversion!).\n- **Composition over inheritance:** Deep inheritance hierarchies become brittle when subclasses share *some* behavior but not all; composing small helper modules keeps code testable and easy to change.',
  },
  {
    key: 'sd:dsa-practical',
    sectionId: 'system-design',
    topic: 'DSA',
    difficulty: 'Core',
    resumeRef: 'Skills · "Data Structures and Algorithms"',
    question:
      'Where have you actually used hash maps, debounce/throttle, or sorting/two-pointers in your web development work?',
    likelyFollowUp: 'What is the time complexity of `array.find()` inside a loop vs building a `Map` first?',
    modelAnswer:
      '- **Hash Map (`Map`/`Set`):** Joining order items to product lookup by `id` in **O(n + m)** instead of nested `array.find()` **O(n × m)**; deduplicating Socket.IO bus IDs and checking active rooms in **O(1)**.\n- **Debounce vs Throttle:** **Debounce** search bar API calls (wait until user stops typing 300ms); **Throttle** GPS/scroll/resize updates (emit at most once every 1–2s).\n- **Queue / Priority:** Processing retry jobs or ordering events by timestamp.\n- **Interview prep tip:** Alongside this resume prep, keep practicing LeetCode Mediums for Arrays/HashMaps, Sliding Window, Two Pointers, Binary Search, Trees/BFS-DFS, and basic DP in your **DSA Sheet**!',
  },

  // ===================== STAGE 1: NODE.JS & EXPRESS PRACTICAL LABS =====================
  {
    key: 'lab:s1-crud-pagination',
    sectionId: 'node-payments',
    topic: 'Express.js · Stage 1',
    difficulty: 'Core',
    kind: 'lab',
    stage: 1,
    resumeRef: 'Backend Lab · Stage 1 (Node.js & Express)',
    question:
      'Build a Task / Product CRUD API with Pagination, Filtering & Sorting (`GET /api/products?category=laptop&minPrice=500&page=1&limit=10&sort=-price`, `POST`, `PATCH`, `DELETE`).',
    likelyFollowUp: 'How do you prevent SQL/NoSQL injection from user-controlled `sort` or `limit` query params?',
    modelAnswer:
      '**What to build:**\n- `GET /api/products?category=laptop&minPrice=500&page=1&limit=10&sort=-price`\n- `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id`\n\n**Key concepts to master:**\n- **`req.query` vs `req.params` vs `req.body`:** Filters/pagination live in `req.query`, resource IDs in `req.params`, create/update payloads in `req.body`.\n- **HTTP status codes:** `200 OK` (GET/PATCH), `201 Created` (POST), `400 Bad Request` (validation error), `404 Not Found` (missing ID).\n- **Centralized 4-arg error middleware:** `(err, req, res, next)` returning consistent JSON `{ error }` without leaking stack traces in production.\n- **Safety tip:** Whitelist allowed `sort` fields (`price`, `createdAt`) and clamp `limit` (e.g., max `100`).',
  },
  {
    key: 'lab:s1-jwt-rbac',
    sectionId: 'node-payments',
    topic: 'Auth & RBAC · Stage 1',
    difficulty: 'Deep Dive',
    kind: 'lab',
    stage: 1,
    resumeRef: 'Backend Lab · Stage 1 (Node.js & Express)',
    question:
      'Build a JWT Authentication & Role-Based Access Control (RBAC) API (`POST /auth/register`, `/auth/login`, `/auth/refresh`, `DELETE /admin/users/:id`).',
    likelyFollowUp: 'What happens if a stolen refresh token is reused after rotation?',
    modelAnswer:
      '**What to build:**\n- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, and admin-only `DELETE /admin/users/:id`.\n\n**Key concepts to master:**\n- **Password hashing:** `bcrypt` (cost factor 10–12) — never store plain passwords or use MD5/SHA256.\n- **Dual-token session:** Short-lived **Access Token (15m)** + rotating **Refresh Token** stored in an **`HttpOnly; Secure; SameSite`** cookie.\n- **Middleware guards:** `verifyToken` authenticates (`401` on invalid/expired token), `requireRole("ADMIN")` authorizes (`403` if wrong role).\n- **Reuse detection:** Store hashed refresh tokens server-side; rotating on every refresh lets you revoke the entire session family if an old token is replayed.',
  },
  {
    key: 'lab:s1-streams-upload',
    sectionId: 'node-payments',
    topic: 'Node Streams · Stage 1',
    difficulty: 'Deep Dive',
    kind: 'lab',
    stage: 1,
    resumeRef: 'Backend Lab · Stage 1 (Node.js & Express)',
    question:
      'Build a File Upload & Stream Processing API (`POST /upload` + streaming CSV export `GET /export/orders`) without crashing RAM.',
    likelyFollowUp: 'What is backpressure in Node.js streams and why does `.pipe()` / `pipeline()` handle it?',
    modelAnswer:
      '**What to build:**\n- `POST /upload` using `multer` (or `fs.createReadStream`) with MIME-type + file-size validation.\n- `GET /export/orders` streaming large CSV rows directly to the HTTP response.\n\n**Key concepts to master:**\n- **Streams & Buffers vs `fs.readFile`:** `fs.readFile` buffers the entire file in RAM — 20 concurrent 200MB exports = **4GB OOM crash**. Streams process small chunks continuously with flat memory.\n- **Backpressure:** Use `stream.pipeline(...)` so Node pauses reading from disk/DB when a slow client network can’t keep up, and properly cleans up open file descriptors on client disconnect.',
  },
  {
    key: 'lab:s1-payment-webhook',
    sectionId: 'node-payments',
    topic: 'Payments Webhook · Stage 1',
    difficulty: 'Trap',
    kind: 'lab',
    stage: 1,
    resumeRef: 'Backend Lab · Stage 1 (Node.js & Express)',
    question:
      'Build a Payment Webhook Receiver API (`POST /webhooks/payment`) simulating Razorpay/Stripe confirmation with HMAC security & idempotency.',
    likelyFollowUp: 'Why must you verify the HMAC against the raw byte buffer instead of `JSON.stringify(req.body)`?',
    modelAnswer:
      '**What to build:**\n- `POST /webhooks/payment` reading the **raw body** before JSON parsing.\n\n**Key concepts to master:**\n- **Signature verification:** Compute HMAC-SHA256 (`crypto.createHmac("sha256", secret).update(rawBody).digest("hex")`) and compare with `crypto.timingSafeEqual` (prevents timing attacks).\n- **Idempotency:** Enforce a unique DB constraint on `eventId`; if the webhook fires twice, skip reprocessing and still return **`200 OK`**.\n- **Respond fast:** Return `200 OK` immediately after recording/enqueueing the event so the payment gateway doesn’t time out and retry.',
  },

  // ===================== STAGE 2: MONGODB & MONGOOSE PRACTICAL LABS =====================
  {
    key: 'lab:s2-mongo-schema',
    sectionId: 'databases',
    topic: 'MongoDB · Stage 2',
    difficulty: 'Core',
    kind: 'lab',
    stage: 2,
    resumeRef: 'Backend Lab · Stage 2 (MongoDB & Mongoose)',
    question:
      'Build MongoDB/Mongoose Schema Design (Embedding vs. Referencing) for `User`, `Product`, `Order`, and `Review`.',
    likelyFollowUp: 'Why is embedding `shippingAddress` inside `Order` actually safer than referencing the user’s address document?',
    modelAnswer:
      '**What to build:**\n- Mongoose models for `User`, `Product`, `Order`, `Review`.\n- **Embed** `shippingAddress` snapshot inside `Order` (historical accuracy if the user moves later).\n- **Reference** `userId` and `productId` using `ObjectId` + `.populate()` for shared/growing entities.\n\n**Key concepts to master:**\n- **When to embed vs reference:** Embed 1-to-few immutable snapshots; reference 1-to-many unbounded lists (avoids hitting MongoDB’s **16MB document limit**).\n- **`.lean()` optimization:** Use `.lean()` on read-only queries to skip Mongoose document hydration and return plain JS objects (**2x–3x faster** JSON responses, much less memory).',
  },
  {
    key: 'lab:s2-mongo-indexing',
    sectionId: 'databases',
    topic: 'MongoDB · Stage 2',
    difficulty: 'Deep Dive',
    kind: 'lab',
    stage: 2,
    resumeRef: 'Backend Lab · Stage 2 (MongoDB & Mongoose)',
    question:
      'MongoDB Indexing & Query Optimization Lab: seed 50,000 orders and optimize `Order.find({ userId, status: "PAID" }).sort({ createdAt: -1 })`.',
    likelyFollowUp: 'Why does the ESR (Equality–Sort–Range) order put `createdAt` before a price range filter?',
    modelAnswer:
      '**What to build:**\n- Seed 50,000 dummy orders and run `.explain("executionStats")` before and after adding a compound index: `{ userId: 1, status: 1, createdAt: -1 }`.\n\n**Key concepts to master:**\n- **`COLLSCAN` vs `IXSCAN`:** Compare `totalDocsExamined` vs `nReturned` and `executionTimeMillis`.\n- **ESR rule (Equality → Sort → Range):** Equality fields (`userId`, `status`) first, Sort field (`createdAt: -1`) next so MongoDB skips an in-memory sort, Range filters (`price: { $gte: 500 }`) last.\n- **Write cost:** Every extra index must be updated on every `INSERT/UPDATE/DELETE`, slowing write-heavy workloads.',
  },
  {
    key: 'lab:s2-mongo-aggregation',
    sectionId: 'databases',
    topic: 'MongoDB · Stage 2',
    difficulty: 'Deep Dive',
    kind: 'lab',
    stage: 2,
    resumeRef: 'Backend Lab · Stage 2 (MongoDB & Mongoose)',
    question:
      'Build a MongoDB Aggregation Pipeline API (`GET /api/analytics/sales`) for revenue per category, top 5 products, and monthly order counts.',
    likelyFollowUp: 'Why should `$match` always be placed as early as possible in an aggregation pipeline?',
    modelAnswer:
      '**What to build:**\n- `GET /api/analytics/sales` computing: total revenue per category, top 5 selling products, and monthly order counts.\n\n**Key concepts to master:**\n- **`$match` first:** Shrinks working document set immediately and can leverage indexes!\n- **`$unwind`:** Flattens the `items` array so each line item can be summed/grouped independently.\n- **`$lookup`:** Joins product/category metadata.\n- **`$group` → `$sort` → `$limit` → `$project`:** Aggregates totals, ranks top 5 products, and shapes clean API output.',
  },

  // ===================== STAGE 3: POSTGRESQL & PRISMA PRACTICAL LABS =====================
  {
    key: 'lab:s3-prisma-schema',
    sectionId: 'databases',
    topic: 'PostgreSQL / Prisma · Stage 3',
    difficulty: 'Core',
    kind: 'lab',
    stage: 3,
    resumeRef: 'Backend Lab · Stage 3 (PostgreSQL & Prisma)',
    question:
      'Build a Relational E-Commerce Schema & Migrations in `schema.prisma` (`User` 1:N `Order`, `Order` M:N `Product` via `OrderItem`, self-referencing `Category`).',
    likelyFollowUp: 'Why should `OrderItem` store `unitPrice` even though `Product` already has a `price` column?',
    modelAnswer:
      '**What to build:**\n- `schema.prisma` defining `User` (1-to-Many `Order`), `Order` (Many-to-Many `Product` via explicit `OrderItem` join model), and `Category` (self-relation `parentId` → `subcategories`). Run `npx prisma migrate dev`.\n\n**Key concepts to master:**\n- Primary/foreign keys, `@@unique` composite constraints, and explicit **`onDelete`** rules (`Cascade` for order items vs `Restrict` for products referenced by historical orders!).\n- Always snapshot `unitPrice` on `OrderItem` so future price changes don’t rewrite past receipts.',
  },
  {
    key: 'lab:s3-acid-checkout',
    sectionId: 'databases',
    topic: 'PostgreSQL / Prisma · Stage 3',
    difficulty: 'Trap',
    kind: 'lab',
    stage: 3,
    resumeRef: 'Backend Lab · Stage 3 (PostgreSQL & Prisma)',
    question:
      'Build Atomic Checkout with ACID Transactions (`POST /api/orders/checkout`) inside `prisma.$transaction` to prevent overselling.',
    likelyFollowUp: 'What happens inside PostgreSQL when two checkout requests touch the exact same product row?',
    modelAnswer:
      '**What to build:**\n- `POST /api/orders/checkout` that verifies stock, decrements inventory, creates the `Order` + `OrderItem`s, and inserts the `Payment` row inside **`prisma.$transaction(async (tx) => { ... })`**.\n\n**Key concepts to master:**\n- **ACID rollback:** If any step throws (e.g., stock hits `0` mid-checkout), PostgreSQL rolls back *every* write atomically.\n- **Row-level locking:** Use conditional atomic update (`WHERE id = $1 AND stock >= qty`) or `SELECT ... FOR UPDATE` (`tx.$queryRaw`) so concurrent checkouts serialize cleanly without overselling.',
  },
  {
    key: 'lab:s3-n1-cursor',
    sectionId: 'databases',
    topic: 'PostgreSQL / Prisma · Stage 3',
    difficulty: 'Core',
    kind: 'lab',
    stage: 3,
    resumeRef: 'Backend Lab · Stage 3 (PostgreSQL & Prisma)',
    question:
      'Fix N+1 Queries & Implement Cursor Pagination (`GET /api/orders?cursor=ord_123&limit=20`) in Prisma.',
    likelyFollowUp: 'Why does `OFFSET 50000` get slow even with an index, while cursor pagination stays fast?',
    modelAnswer:
      '**What to build:**\n- `GET /api/orders?cursor=ord_123&limit=20` returning orders with user and item details without loop queries.\n\n**Key concepts to master:**\n- **Eliminate N+1:** Use Prisma `include` / `select` to fetch relations in batched `WHERE id IN (...)` queries instead of querying inside a `for` loop.\n- **Cursor vs `OFFSET`:** `OFFSET 50000` still scans and discards 50,000 rows; **`cursor` + `take: limit + 1` + `skip: 1`** jumps straight via index (`WHERE id < cursor`) in constant time and avoids duplicate/skipped rows when new orders arrive mid-scroll.',
  },

  // ===================== STAGE 4: NESTJS ENTERPRISE BACKEND =====================
  {
    key: 'lab:s4-nestjs-modular',
    sectionId: 'node-payments',
    topic: 'NestJS · Stage 4',
    difficulty: 'Deep Dive',
    kind: 'lab',
    stage: 4,
    resumeRef: 'Backend Lab · Stage 4 (NestJS · AuthaaS)',
    question:
      'Build a Modular NestJS REST API with DTO Validation (`class-validator` `CreateProductDto`, global `ValidationPipe`, Guards, Interceptors & Filters).',
    likelyFollowUp: 'What is the exact request lifecycle order in NestJS (Middleware → Guard → Interceptor → Pipe → Handler)?',
    modelAnswer:
      '**What to build:**\n- Refactor Products & Auth APIs into NestJS **Modules, Controllers, and Services** with `CreateProductDto` (`@IsString`, `@IsPositive`) and global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`.\n\n**Key concepts to master:**\n- **Dependency Injection (DI):** Services are `@Injectable()` providers wired automatically via constructors — easy to unit-test with mocks.\n- **Lifecycle order:** **Middleware → Guards** (JWT/RBAC) **→ Interceptors (before) → Pipes** (DTO validation/transform) **→ Controller Handler → Interceptors (after) → Exception Filters** (error formatting).',
  },

  // ===================== STAGE 5: REDIS, WEBSOCKETS & QUEUES =====================
  {
    key: 'lab:s5-redis-cache',
    sectionId: 'system-design',
    topic: 'Redis · Stage 5',
    difficulty: 'Core',
    kind: 'lab',
    stage: 5,
    resumeRef: 'Backend Lab · Stage 5 (Redis Cache-Aside)',
    question:
      'Build a Redis Cache-Aside API (`GET /api/products/:id` with 60s `SETEX` TTL + `redis.del` invalidation on `PATCH`).',
    likelyFollowUp: 'What is a cache stampede (thundering herd) when a popular product key expires?',
    modelAnswer:
      '**What to build:**\n- `GET /api/products/:id`: check `redis.get("product:" + id)` → on **cache hit**, return immediately; on **cache miss**, query PostgreSQL, store via `SETEX key 60 json`, and return.\n- `PATCH /api/products/:id`: update PostgreSQL, then **invalidate** with `redis.del(key)`.\n\n**Key concepts to master:**\n- Cache hit/miss ratio, TTL expiration to bound staleness, and **delete-on-write** invalidation (safer than overwriting cache during concurrent edits!).\n- **Stampede mitigation:** Add jittered TTLs, single-flight locking, or stale-while-revalidate for hot keys.',
  },
  {
    key: 'lab:s5-redis-ratelimit',
    sectionId: 'system-design',
    topic: 'Redis · Stage 5',
    difficulty: 'Core',
    kind: 'lab',
    stage: 5,
    resumeRef: 'Backend Lab · Stage 5 (Redis Rate Limiter)',
    question:
      'Build Redis Rate Limiter Middleware protecting `/auth/login` (10 req/min per IP/user returning `429` + `Retry-After`).',
    likelyFollowUp: 'Why is running `INCR` and `EXPIRE` as two separate Redis commands slightly buggy under crashes?',
    modelAnswer:
      '**What to build:**\n- Middleware keyed by `rl:login:${ip}` incrementing the counter with a 60s window; if count `> 10`, return **`429 Too Many Requests`** and set **`Retry-After`** header (TTL seconds left).\n\n**Key concepts to master:**\n- Protects against brute-force logins and traffic spikes across **multiple** Node instances (unlike in-memory Maps!).\n- **Atomicity fix:** If the process crashes between `INCR` and `EXPIRE`, the key could live forever! Execute both together inside a **Redis Lua script** or `MULTI/EXEC` pipeline.',
  },
  {
    key: 'lab:s5-socket-bullmq',
    sectionId: 'node-payments',
    topic: 'Socket.IO & BullMQ · Stage 5',
    difficulty: 'Deep Dive',
    kind: 'lab',
    stage: 5,
    resumeRef: 'Backend Lab · Stage 5 (Real-Time + Queues · TamilLoft)',
    question:
      'Build Real-Time Socket.IO Rooms (`socket.join("bus_101")`) + a Background Job Queue (BullMQ / RabbitMQ) so HTTP responds in `<50ms`.',
    likelyFollowUp: 'How do you handle a failed email/invoice job without losing it or hammering the SMTP server?',
    modelAnswer:
      '**What to build:**\n- Emit live bus/order updates strictly to scoped rooms (`io.to("bus_101").emit(...)`) just like TamilLoft.\n- On order creation, push heavy **email / PDF invoice** jobs to a **BullMQ (Redis) or RabbitMQ** queue worker so the HTTP endpoint returns `202`/`201` in **`<50ms`**.\n\n**Key concepts to master:**\n- **Retries with exponential backoff** (`attempts: 3`, backoff `2s → 4s → 8s`).\n- **Dead-Letter Queue (DLQ):** After max retries, preserve failed jobs for inspection/replay instead of silently dropping them.\n- Make workers **idempotent** so a retried job never sends duplicate invoices.',
  },

  // ===================== STAGE 6: DOCKER & MICROSERVICES =====================
  {
    key: 'lab:s6-docker-compose',
    sectionId: 'devops-cdn',
    topic: 'Docker Compose · Stage 6',
    difficulty: 'Core',
    kind: 'lab',
    stage: 6,
    resumeRef: 'Backend Lab · Stage 6 (Docker & Compose)',
    question:
      'Dockerize Your Full Stack (`Dockerfile` + `docker-compose.yml` running Node/NestJS API + `postgres`, `mongo`, and `redis`).',
    likelyFollowUp: 'Why does `localhost:5432` fail inside your Node container when connecting to PostgreSQL?',
    modelAnswer:
      '**What to build:**\n- Multi-stage **`Dockerfile`** (`builder` compiles TS → slim runtime `node:20-alpine` running as non-root `USER node`).\n- **`docker-compose.yml`** starting `api`, `postgres`, `mongo`, and `redis` together with one command (`docker compose up -d`).\n\n**Key concepts to master:**\n- **Container networking:** Inside Docker, `localhost` points to *the API container itself*! Connect via service DNS names (`postgres:5432`, `mongo:27017`, `redis:6379`).\n- **Named volumes** persist DB data across restarts.\n- **`depends_on` with `healthcheck`** ensures the API waits until Postgres/Redis are truly ready before running migrations.',
  },
  {
    key: 'lab:s6-mini-microservices',
    sectionId: 'devops-cdn',
    topic: 'Nginx & Microservices · Stage 6',
    difficulty: 'Deep Dive',
    kind: 'lab',
    stage: 6,
    resumeRef: 'Backend Lab · Stage 6 (2-Service Mini-Microservice Split)',
    question:
      'Build a 2-Service Mini-Microservice Split: `auth-service` (`:4001`) + `order-service` (`:4002`) behind an Nginx reverse proxy (`:8080`).',
    likelyFollowUp: 'Should `order-service` call `auth-service` on every single request or verify JWTs locally?',
    modelAnswer:
      '**What to build:**\n- `auth-service` (port `4001`) handling login/tokens.\n- `order-service` (port `4002`) handling orders.\n- **Nginx reverse proxy** (port `8080`) routing `/api/auth/*` → `auth-service:4001` and `/api/orders/*` → `order-service:4002`.\n\n**Key concepts to master:**\n- **Local JWT verification (recommended):** Verify signature locally in `order-service` (shared secret or **RS256 public key / JWKS**) so every order call doesn’t add an extra network hop or break if `auth-service` briefly restarts!\n- **Proxy headers:** Forward `X-Forwarded-For`, `X-Forwarded-Proto`, and `X-Request-Id` so rate limiting and tracing work across services.',
  },
];

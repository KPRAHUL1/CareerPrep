import crypto from 'node:crypto';
import type { DatabaseData } from './schemas.ts';

function addDaysIso(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildSeedDatabase(): DatabaseData {
  const now = new Date().toISOString();
  const today = addDaysIso(0);
  const tomorrow = addDaysIso(1);
  const plusTwo = addDaysIso(2);
  const plusFour = addDaysIso(4);
  const plusFive = addDaysIso(5);
  const minusTwo = addDaysIso(-2);
  const minusFour = addDaysIso(-4);

  return {
    tasks: [
      {
        id: crypto.randomUUID(),
        title: 'Solve 2 sliding window medium problems',
        category: 'DSA',
        date: today,
        priority: 'High',
        completed: false,
        notes: 'Focus on shrinking window invariants and tracking frequency maps.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        title: 'Revise React Fiber reconciliation & useEffect cleanup',
        category: 'Jobs',
        date: today,
        priority: 'Medium',
        completed: true,
        notes: 'Review stale closure examples before upcoming technical screen.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        title: 'Outline API rate limiter architecture notes',
        category: 'System Design',
        date: tomorrow,
        priority: 'Medium',
        completed: false,
        notes: 'Compare Token Bucket vs Sliding Window Log trade-offs.',
        createdAt: now,
        updatedAt: now,
      },
    ],
    dsa: [
      {
        id: crypto.randomUUID(),
        title: 'Longest Substring Without Repeating Characters',
        pattern: 'Sliding Window',
        platform: 'LeetCode',
        difficulty: 'Medium',
        status: 'Solved',
        link: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
        timeComplexity: 'O(n)',
        spaceComplexity: 'O(min(n, m))',
        notes: `### Approach
Maintain a sliding window \`[left, right]\` and a hash map storing the last seen index of each character.

\`\`\`ts
function lengthOfLongestSubstring(s: string): number {
  const lastSeen = new Map<string, number>();
  let left = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (lastSeen.has(ch) && lastSeen.get(ch)! >= left) {
      left = lastSeen.get(ch)! + 1;
    }
    lastSeen.set(ch, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}
\`\`\`

### Edge Cases
- Empty string returns \`0\`
- Characters repeated outside the current window must not move \`left\` backward`,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        title: 'LRU Cache',
        pattern: 'Linked List',
        platform: 'LeetCode',
        difficulty: 'Medium',
        status: 'Revisit',
        link: 'https://leetcode.com/problems/lru-cache/',
        timeComplexity: 'O(1)',
        spaceComplexity: 'O(capacity)',
        notes: `### Approach
Combine a hash map for O(1) lookup with a doubly linked list ordered by recency.

### Watch Out For
- Always update sentinel head/tail pointers cleanly when evicting capacity = 1.
- Moving an existing key to MRU requires detaching before inserting.`,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        title: 'Course Schedule II',
        pattern: 'Graphs',
        platform: 'LeetCode',
        difficulty: 'Medium',
        status: 'Attempted',
        link: 'https://leetcode.com/problems/course-schedule-ii/',
        timeComplexity: 'O(V + E)',
        spaceComplexity: 'O(V + E)',
        notes: `### Kahn's Algorithm (BFS Topological Sort)
Build adjacency list and indegree array. Push all nodes with \`indegree === 0\`.
If output length equals \`numCourses\`, return order; otherwise cycle exists.`,
        createdAt: now,
        updatedAt: now,
      },
    ],
    interview: [
      {
        id: crypto.randomUUID(),
        topic: 'JavaScript',
        question: 'How does the JavaScript Event Loop prioritize microtasks over macrotasks?',
        answer: `After the call stack empties, the event loop drains the **entire microtask queue** (\`Promise.then\`, \`queueMicrotask\`, \`MutationObserver\`) before running the next **macrotask** (\`setTimeout\`, \`setInterval\`, I/O).

\`\`\`js
console.log('1');
setTimeout(() => console.log('2'), 0);
Promise.resolve().then(() => console.log('3'));
console.log('4');
// Output: 1, 4, 3, 2
\`\`\`

A chain of microtasks that keeps queueing more microtasks can starve rendering and timers.`,
        confidence: 4,
        tags: 'event-loop, async, promises',
        revisit: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        topic: 'React',
        question: 'When should you avoid useMemo and useCallback?',
        answer: `Avoid wrapping cheap calculations or leaf event handlers where reference equality is not consumed by a memoized child (\`React.memo\`) or dependency array.

- Memoization itself allocates closures, dependency arrays, and comparison checks.
- Measure first with React DevTools Profiler; optimize actual re-render bottlenecks or expensive derived computations.`,
        confidence: 5,
        tags: 'performance, hooks',
        revisit: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        topic: 'System Design',
        question: 'How would you design idempotency for a payment or webhook endpoint?',
        answer: `Require the client to send a unique \`Idempotency-Key\` header per logical operation.

1. Atomically look up or reserve the key in a durable store with a unique constraint.
2. If the key already completed, return the cached HTTP status and body immediately.
3. If the key is currently in progress, return \`409 Conflict\` or wait briefly depending on latency goals.
4. Expire old keys via TTL (e.g. 24–72 hours).`,
        confidence: 3,
        tags: 'apis, distributed-systems, reliability',
        revisit: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    jobs: [
      {
        id: crypto.randomUUID(),
        company: 'Linear Labs',
        role: 'Full-Stack Software Engineer',
        location: 'Bengaluru',
        workMode: 'Hybrid',
        status: 'Interview',
        appliedDate: minusFour,
        followUpDate: plusTwo,
        contactPerson: 'Ananya Rao',
        jobUrl: 'https://example.com/jobs/linear-labs',
        salaryRange: '18–26 LPA',
        notes: 'Technical screen focused on React architecture and REST API scaling.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        company: 'Vercel Cloud Partner',
        role: 'Frontend Engineer',
        location: 'Remote',
        workMode: 'Remote',
        status: 'OA',
        appliedDate: minusTwo,
        followUpDate: minusTwo,
        contactPerson: 'Recruiting Team',
        jobUrl: 'https://example.com/jobs/frontend-remote',
        salaryRange: '$75k–$95k',
        notes: 'Complete take-home dashboard assessment before following up.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        company: 'Stripe Ecosystem',
        role: 'Backend Developer Intern',
        location: 'Hyderabad',
        workMode: 'On-site',
        status: 'Applied',
        appliedDate: today,
        followUpDate: plusFive,
        contactPerson: 'Rohan Mehta',
        jobUrl: 'https://example.com/jobs/backend-intern',
        salaryRange: '60k/mo stipend',
        notes: 'Applied with referral; check portal in 5 days.',
        createdAt: now,
        updatedAt: now,
      },
    ],
    hackathons: [
      {
        id: crypto.randomUUID(),
        name: 'Future AGI Hacks',
        platform: 'Geek Room',
        track: 'AI Agents (Simulate, Evaluate, Guard, Observe, Optimize)',
        teamName: '',
        registrationDeadline: '2027-01-07',
        eventDates: 'Dec 15, 2026 – Jan 16, 2027',
        frontendStack: '',
        backendStack: '',
        databaseInfra: '',
        priority: 'High',
        deploymentStatus: 'Not Started',
        submissionStatus: 'In Progress',
        repoLink: '',
        liveLink: 'https://spaces.geekroom.co.in/dashboard/future-agi-hacks',
        notes:
          'by Geek Room × Future AGI (Online · Global). Tagline: "AI agents hallucinate. Build ones that don\'t." Registration confirmed ("You\'re in"). Registration ends Dec 31, 2026. Current round 1 of 1: Build phase (Dec 15 – Jan 7, 2027). 0 of 1 required form submitted — submit Project submission to be eligible.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: 'Graft Hacks',
        platform: 'Geek Room',
        track: 'Build AI Agents · Polyglot Apps · Zero Glue Code',
        teamName: '',
        registrationDeadline: '2027-01-31',
        eventDates: 'Jan 15, 2027 – Feb 27, 2027',
        frontendStack: '',
        backendStack: '',
        databaseInfra: '',
        priority: 'Medium',
        deploymentStatus: 'Not Started',
        submissionStatus: 'Planning',
        repoLink: '',
        liveLink: 'https://spaces.geekroom.co.in/',
        notes:
          'by Geek Room × Graftcode (Online · Global). Tagline: "Stop wiring code. Start building ideas." Registration confirmed ("You\'re in"). Registration ends Jan 15, 2027. Current round 1 of 1: Build phase (Jan 15 – Jan 31, 2027). 0 of 1 required form submitted.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: 'Sarvam AI Year-End Hackathon',
        platform: 'Other',
        track: 'Sarvam AI Products (Solo or team, max 4)',
        teamName: '',
        registrationDeadline: '2026-12-30',
        eventDates: 'Dec 25 – Dec 30, 2026',
        frontendStack: '',
        backendStack: '',
        databaseInfra: '',
        priority: 'High',
        deploymentStatus: 'Not Started',
        submissionStatus: 'Planning',
        repoLink: '',
        liveLink: 'https://www.sarvam.ai/year-end-hackathon#leaderboard',
        notes:
          '5-day online hackathon by Sarvam AI (Dec 25 – Dec 30, 2026). Open to all, solo or team up to 4. Tagline: "Build. Experiment. Ship." Build using Sarvam AI products for mystery rewards & prizes. Kickoff Dec 25, 2026 (register & join Discord from the hackathon page).',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: 'BuildFast AI Sprint',
        platform: 'Unstop',
        track: 'Developer Productivity',
        teamName: 'NightShift',
        registrationDeadline: plusFour,
        eventDates: 'Jan 12 – Jan 14',
        frontendStack: 'React, Tailwind CSS',
        backendStack: 'Express, TypeScript',
        databaseInfra: 'Telegram Bot Store',
        priority: 'High',
        deploymentStatus: 'In Progress',
        submissionStatus: 'In Progress',
        repoLink: 'https://github.com/example/buildfast-sprint',
        liveLink: '',
        notes: 'Prepare 2-minute demo video and architecture slide.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        name: 'WeMakeDevs Cloud Hack',
        platform: 'WeMakeDevs',
        track: 'Open Innovation',
        teamName: 'Solo Builder',
        registrationDeadline: addDaysIso(11),
        eventDates: 'Jan 24 – Jan 26',
        frontendStack: 'React, Vite',
        backendStack: 'Node.js',
        databaseInfra: 'Serverless JSON',
        priority: 'Medium',
        deploymentStatus: 'Not Started',
        submissionStatus: 'Planning',
        repoLink: '',
        liveLink: '',
        notes: 'Brainstorm a lightweight CI log summarizer.',
        createdAt: now,
        updatedAt: now,
      },
    ],
    roadmap: [],
    customRoadmaps: [],
    resumePrep: [],
    savedSites: [],
    prepSheet: [],
    meta: {
      version: 1,
      lastSyncedAt: now,
      lastMessageId: null,
    },
  };
}

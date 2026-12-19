import { z } from 'zod';

export const TASK_CATEGORIES = [
  'DSA',
  'GATE',
  'Jobs',
  'Hackathon',
  'System Design',
  'Projects',
  'General',
] as const;

export const PRIORITIES = ['High', 'Medium', 'Low'] as const;

export const DSA_PATTERNS = [
  'Arrays',
  'Strings',
  'Hashing',
  'Two Pointers',
  'Sliding Window',
  'Binary Search',
  'Linked List',
  'Stack/Queue',
  'Trees',
  'Graphs',
  'Heap/Greedy',
  'Backtracking',
  'DP',
  'Bit Manipulation',
  'Other',
] as const;

export const DSA_PLATFORMS = ['LeetCode', 'GFG', 'Other'] as const;
export const DSA_DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const;
export const DSA_STATUSES = ['Todo', 'Attempted', 'Solved', 'Revisit'] as const;

export const INTERVIEW_TOPICS = [
  'JavaScript',
  'TypeScript',
  'React',
  'Next.js',
  'Node.js',
  'Express',
  'MongoDB',
  'PostgreSQL',
  'System Design',
  'AI/LLMs',
  'Behavioral',
] as const;

export const WORK_MODES = ['Remote', 'Hybrid', 'On-site'] as const;
export const JOB_STATUSES = [
  'Wishlist',
  'Applied',
  'OA',
  'Interview',
  'Offer',
  'Rejected',
] as const;

export const HACKATHON_PLATFORMS = [
  'Unstop',
  'HackIndia',
  'Fluxor',
  'WeMakeDevs',
  'Other',
] as const;

export const DEPLOYMENT_STATUSES = [
  'Not Started',
  'In Progress',
  'Deployed',
] as const;

export const SUBMISSION_STATUSES = [
  'Planning',
  'In Progress',
  'Submitted',
  'Won / Finalist',
  'Withdrawn',
] as const;

/** Safe URL validator allowing empty string or http/https URLs only. */
export const safeUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must start with http:// or https://' },
  );

export function toSafeHref(url: string | undefined | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const isoDateString = z
  .string()
  .trim()
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: 'Use YYYY-MM-DD date format',
  });

export const taskInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  category: z.enum(TASK_CATEGORIES).default('General'),
  date: isoDateString.default(''),
  priority: z.enum(PRIORITIES).default('Medium'),
  completed: z.boolean().default(false),
  notes: z.string().max(4000).default(''),
});

export const taskPatchSchema = taskInputSchema.partial();

export const taskSchema = taskInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const codingProblemInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  pattern: z.enum(DSA_PATTERNS).default('Arrays'),
  platform: z.enum(DSA_PLATFORMS).default('LeetCode'),
  difficulty: z.enum(DSA_DIFFICULTIES).default('Medium'),
  status: z.enum(DSA_STATUSES).default('Todo'),
  link: safeUrlSchema.default(''),
  timeComplexity: z.string().trim().max(80).default(''),
  spaceComplexity: z.string().trim().max(80).default(''),
  notes: z.string().max(20000).default(''),
});

export const codingProblemPatchSchema = codingProblemInputSchema.partial();

export const codingProblemSchema = codingProblemInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const interviewQuestionInputSchema = z.object({
  topic: z.enum(INTERVIEW_TOPICS).default('JavaScript'),
  question: z.string().trim().min(1, 'Question is required').max(1000),
  answer: z.string().max(25000).default(''),
  confidence: z.coerce.number().int().min(1).max(5).default(3),
  tags: z.string().trim().max(400).default(''),
  revisit: z.boolean().default(false),
});

export const interviewQuestionPatchSchema = interviewQuestionInputSchema.partial();

export const interviewQuestionSchema = interviewQuestionInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const jobApplicationInputSchema = z.object({
  company: z.string().trim().min(1, 'Company is required').max(160),
  role: z.string().trim().min(1, 'Role is required').max(160),
  location: z.string().trim().max(160).default(''),
  workMode: z.enum(WORK_MODES).default('Remote'),
  status: z.enum(JOB_STATUSES).default('Wishlist'),
  appliedDate: isoDateString.default(''),
  followUpDate: isoDateString.default(''),
  contactPerson: z.string().trim().max(160).default(''),
  jobUrl: safeUrlSchema.default(''),
  salaryRange: z.string().trim().max(120).default(''),
  notes: z.string().max(10000).default(''),
});

export const jobApplicationPatchSchema = jobApplicationInputSchema.partial();

export const jobApplicationSchema = jobApplicationInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const hackathonInputSchema = z.object({
  name: z.string().trim().min(1, 'Hackathon name is required').max(200),
  platform: z.enum(HACKATHON_PLATFORMS).default('Unstop'),
  track: z.string().trim().max(160).default(''),
  teamName: z.string().trim().max(160).default(''),
  registrationDeadline: isoDateString.default(''),
  eventDates: z.string().trim().max(120).default(''),
  frontendStack: z.string().trim().max(200).default(''),
  backendStack: z.string().trim().max(200).default(''),
  databaseInfra: z.string().trim().max(200).default(''),
  priority: z.enum(PRIORITIES).default('Medium'),
  deploymentStatus: z.enum(DEPLOYMENT_STATUSES).default('Not Started'),
  submissionStatus: z.enum(SUBMISSION_STATUSES).default('Planning'),
  repoLink: safeUrlSchema.default(''),
  liveLink: safeUrlSchema.default(''),
  notes: z.string().max(10000).default(''),
});

export const hackathonPatchSchema = hackathonInputSchema.partial();

export const hackathonSchema = hackathonInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const databaseSchema = z.object({
  tasks: z.array(taskSchema).default([]),
  dsa: z.array(codingProblemSchema).default([]),
  interview: z.array(interviewQuestionSchema).default([]),
  jobs: z.array(jobApplicationSchema).default([]),
  hackathons: z.array(hackathonSchema).default([]),
  meta: z
    .object({
      version: z.number().int().default(1),
      lastSyncedAt: z.string().nullable().default(null),
      lastMessageId: z.number().int().nullable().default(null),
    })
    .default({
      version: 1,
      lastSyncedAt: null,
      lastMessageId: null,
    }),
});

export type TaskCategory = (typeof TASK_CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type DsaPattern = (typeof DSA_PATTERNS)[number];
export type DsaPlatform = (typeof DSA_PLATFORMS)[number];
export type DsaDifficulty = (typeof DSA_DIFFICULTIES)[number];
export type DsaStatus = (typeof DSA_STATUSES)[number];
export type InterviewTopic = (typeof INTERVIEW_TOPICS)[number];
export type WorkMode = (typeof WORK_MODES)[number];
export type JobStatus = (typeof JOB_STATUSES)[number];
export type HackathonPlatform = (typeof HACKATHON_PLATFORMS)[number];
export type DeploymentStatus = (typeof DEPLOYMENT_STATUSES)[number];
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export type Task = z.infer<typeof taskSchema>;
export type TaskInput = z.infer<typeof taskInputSchema>;
export type CodingProblem = z.infer<typeof codingProblemSchema>;
export type CodingProblemInput = z.infer<typeof codingProblemInputSchema>;
export type InterviewQuestion = z.infer<typeof interviewQuestionSchema>;
export type InterviewQuestionInput = z.infer<typeof interviewQuestionInputSchema>;
export type JobApplication = z.infer<typeof jobApplicationSchema>;
export type JobApplicationInput = z.infer<typeof jobApplicationInputSchema>;
export type Hackathon = z.infer<typeof hackathonSchema>;
export type HackathonInput = z.infer<typeof hackathonInputSchema>;
export type DatabaseData = z.infer<typeof databaseSchema>;

export const ENTITY_KEYS = [
  'tasks',
  'dsa',
  'interview',
  'jobs',
  'hackathons',
] as const;

export type EntityKey = (typeof ENTITY_KEYS)[number];

export interface TelegramStatus {
  configured: boolean;
  connected: boolean;
  chatTitle: string | null;
  hasPinnedDb: boolean;
  lastSyncedAt: string | null;
  counts: Record<EntityKey, number>;
  error: string | null;
  authEnabled: boolean;
}

export function createEmptyDatabase(): DatabaseData {
  return {
    tasks: [],
    dsa: [],
    interview: [],
    jobs: [],
    hackathons: [],
    meta: {
      version: 1,
      lastSyncedAt: null,
      lastMessageId: null,
    },
  };
}

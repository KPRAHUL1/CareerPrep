import { GoogleGenAI } from '@google/genai';
import {
  codingProblemInputSchema,
  DEPLOYMENT_STATUSES,
  DSA_DIFFICULTIES,
  DSA_PATTERNS,
  DSA_PLATFORMS,
  DSA_STATUSES,
  ENTITY_KEYS,
  HACKATHON_PLATFORMS,
  hackathonInputSchema,
  INTERVIEW_TOPICS,
  interviewQuestionInputSchema,
  JOB_STATUSES,
  jobApplicationInputSchema,
  PRIORITIES,
  SUBMISSION_STATUSES,
  TASK_CATEGORIES,
  taskInputSchema,
  WORK_MODES,
  type EntityKey,
} from './schemas.ts';

export type SmartAddTarget = 'auto' | EntityKey;

export interface SmartAddDraftItem {
  entity: EntityKey;
  summary: string;
  data: Record<string, unknown>;
}

export class SmartAddConfigError extends Error {
  public readonly code = 'AI_NOT_CONFIGURED';
  constructor(message: string) {
    super(message);
    this.name = 'SmartAddConfigError';
  }
}

export class SmartAddApiError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 502, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SmartAddApiError';
    this.statusCode = statusCode;
  }
}

const MODEL_ID = 'gemini-helium';
const MAX_DRAFT_ITEMS = 12;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function getGenAIClient(): { client: GoogleGenAI; apiKey: string } {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    throw new SmartAddConfigError(
      'Smart Add is not configured yet. Add GEMINI_API_KEY in Settings → Secrets.',
    );
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedApiKey = apiKey;
  }
  return { client: cachedClient, apiKey };
}

function sanitizeErrorMessage(message: string, secret: string): string {
  if (!secret) return message;
  return message.split(secret).join('[REDACTED]');
}

function buildSmartAddSchema() {
  return {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        description:
          'One or more structured tracker entries extracted from the user note. Extract separate items when multiple tasks, problems, questions, jobs, or hackathons are mentioned.',
        items: {
          type: 'object',
          properties: {
            entity: {
              type: 'string',
              enum: [...ENTITY_KEYS],
              description: 'Target collection for this entry.',
            },
            summary: {
              type: 'string',
              description: 'Concise 4-10 word preview summary of this entry.',
            },
            task: {
              type: 'object',
              description: 'Populate when entity is "tasks".',
              properties: {
                title: { type: 'string' },
                category: { type: 'string', enum: [...TASK_CATEGORIES] },
                date: {
                  type: 'string',
                  description: 'ISO date YYYY-MM-DD or empty string if unspecified.',
                },
                priority: { type: 'string', enum: [...PRIORITIES] },
                completed: { type: 'boolean' },
                notes: { type: 'string' },
              },
              required: ['title', 'category', 'date', 'priority', 'completed', 'notes'],
            },
            dsa: {
              type: 'object',
              description: 'Populate when entity is "dsa".',
              properties: {
                title: { type: 'string' },
                pattern: { type: 'string', enum: [...DSA_PATTERNS] },
                platform: { type: 'string', enum: [...DSA_PLATFORMS] },
                difficulty: { type: 'string', enum: [...DSA_DIFFICULTIES] },
                status: { type: 'string', enum: [...DSA_STATUSES] },
                link: {
                  type: 'string',
                  description: 'Full http/https URL if provided, else empty string.',
                },
                timeComplexity: { type: 'string' },
                spaceComplexity: { type: 'string' },
                notes: {
                  type: 'string',
                  description:
                    'Well-structured Markdown notes covering key approach, edge cases, and code outline when helpful.',
                },
              },
              required: [
                'title',
                'pattern',
                'platform',
                'difficulty',
                'status',
                'link',
                'timeComplexity',
                'spaceComplexity',
                'notes',
              ],
            },
            interview: {
              type: 'object',
              description: 'Populate when entity is "interview".',
              properties: {
                topic: { type: 'string', enum: [...INTERVIEW_TOPICS] },
                question: { type: 'string' },
                answer: {
                  type: 'string',
                  description:
                    'Clear, structured Markdown answer including concise examples or code snippets when useful.',
                },
                confidence: {
                  type: 'integer',
                  description: 'Integer from 1 (low) to 5 (high).',
                },
                tags: {
                  type: 'string',
                  description: 'Comma-separated short tags.',
                },
                revisit: { type: 'boolean' },
              },
              required: ['topic', 'question', 'answer', 'confidence', 'tags', 'revisit'],
            },
            job: {
              type: 'object',
              description: 'Populate when entity is "jobs".',
              properties: {
                company: { type: 'string' },
                role: { type: 'string' },
                location: { type: 'string' },
                workMode: { type: 'string', enum: [...WORK_MODES] },
                status: { type: 'string', enum: [...JOB_STATUSES] },
                appliedDate: { type: 'string', description: 'YYYY-MM-DD or empty string.' },
                followUpDate: { type: 'string', description: 'YYYY-MM-DD or empty string.' },
                contactPerson: { type: 'string' },
                jobUrl: { type: 'string' },
                salaryRange: { type: 'string' },
                notes: { type: 'string' },
              },
              required: [
                'company',
                'role',
                'location',
                'workMode',
                'status',
                'appliedDate',
                'followUpDate',
                'contactPerson',
                'jobUrl',
                'salaryRange',
                'notes',
              ],
            },
            hackathon: {
              type: 'object',
              description: 'Populate when entity is "hackathons".',
              properties: {
                name: { type: 'string' },
                platform: { type: 'string', enum: [...HACKATHON_PLATFORMS] },
                track: { type: 'string' },
                teamName: { type: 'string' },
                registrationDeadline: {
                  type: 'string',
                  description: 'YYYY-MM-DD or empty string.',
                },
                eventDates: { type: 'string' },
                frontendStack: { type: 'string' },
                backendStack: { type: 'string' },
                databaseInfra: { type: 'string' },
                priority: { type: 'string', enum: [...PRIORITIES] },
                deploymentStatus: { type: 'string', enum: [...DEPLOYMENT_STATUSES] },
                submissionStatus: { type: 'string', enum: [...SUBMISSION_STATUSES] },
                repoLink: { type: 'string' },
                liveLink: { type: 'string' },
                notes: { type: 'string' },
              },
              required: [
                'name',
                'platform',
                'track',
                'teamName',
                'registrationDeadline',
                'eventDates',
                'frontendStack',
                'backendStack',
                'databaseInfra',
                'priority',
                'deploymentStatus',
                'submissionStatus',
                'repoLink',
                'liveLink',
                'notes',
              ],
            },
          },
          required: ['entity', 'summary'],
        },
      },
    },
    required: ['items'],
  };
}

function sanitizeSafeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function sanitizeIsoDate(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

function normalizeCandidate(
  rawItem: Record<string, unknown>,
  target: SmartAddTarget,
): SmartAddDraftItem | null {
  const rawEntity = typeof rawItem.entity === 'string' ? rawItem.entity : '';
  const resolvedEntity: EntityKey | null =
    target !== 'auto'
      ? target
      : (ENTITY_KEYS as readonly string[]).includes(rawEntity)
        ? (rawEntity as EntityKey)
        : null;

  if (!resolvedEntity) return null;

  const summary =
    typeof rawItem.summary === 'string' && rawItem.summary.trim()
      ? rawItem.summary.trim().slice(0, 120)
      : '';

  if (resolvedEntity === 'tasks') {
    const src = (rawItem.task ?? {}) as Record<string, unknown>;
    const parsed = taskInputSchema.safeParse({
      ...src,
      date: sanitizeIsoDate(src.date),
      completed: Boolean(src.completed),
      notes: typeof src.notes === 'string' ? src.notes : '',
    });
    if (!parsed.success) return null;
    return {
      entity: 'tasks',
      summary: summary || parsed.data.title,
      data: parsed.data as Record<string, unknown>,
    };
  }

  if (resolvedEntity === 'dsa') {
    const src = (rawItem.dsa ?? {}) as Record<string, unknown>;
    const parsed = codingProblemInputSchema.safeParse({
      ...src,
      link: sanitizeSafeUrl(src.link),
      timeComplexity: typeof src.timeComplexity === 'string' ? src.timeComplexity : '',
      spaceComplexity: typeof src.spaceComplexity === 'string' ? src.spaceComplexity : '',
      notes: typeof src.notes === 'string' ? src.notes : '',
    });
    if (!parsed.success) return null;
    return {
      entity: 'dsa',
      summary: summary || parsed.data.title,
      data: parsed.data as Record<string, unknown>,
    };
  }

  if (resolvedEntity === 'interview') {
    const src = (rawItem.interview ?? {}) as Record<string, unknown>;
    const confNum = Number(src.confidence);
    const parsed = interviewQuestionInputSchema.safeParse({
      ...src,
      confidence: Number.isFinite(confNum) ? Math.min(5, Math.max(1, Math.round(confNum))) : 3,
      tags: typeof src.tags === 'string' ? src.tags : '',
      answer: typeof src.answer === 'string' ? src.answer : '',
      revisit: Boolean(src.revisit),
    });
    if (!parsed.success) return null;
    return {
      entity: 'interview',
      summary: summary || parsed.data.question.slice(0, 80),
      data: parsed.data as Record<string, unknown>,
    };
  }

  if (resolvedEntity === 'jobs') {
    const src = (rawItem.job ?? {}) as Record<string, unknown>;
    const parsed = jobApplicationInputSchema.safeParse({
      ...src,
      appliedDate: sanitizeIsoDate(src.appliedDate),
      followUpDate: sanitizeIsoDate(src.followUpDate),
      jobUrl: sanitizeSafeUrl(src.jobUrl),
      notes: typeof src.notes === 'string' ? src.notes : '',
    });
    if (!parsed.success) return null;
    return {
      entity: 'jobs',
      summary: summary || `${parsed.data.company} — ${parsed.data.role}`,
      data: parsed.data as Record<string, unknown>,
    };
  }

  const src = (rawItem.hackathon ?? {}) as Record<string, unknown>;
  const parsed = hackathonInputSchema.safeParse({
    ...src,
    registrationDeadline: sanitizeIsoDate(src.registrationDeadline),
    repoLink: sanitizeSafeUrl(src.repoLink),
    liveLink: sanitizeSafeUrl(src.liveLink),
    notes: typeof src.notes === 'string' ? src.notes : '',
  });
  if (!parsed.success) return null;
  return {
    entity: 'hackathons',
    summary: summary || parsed.data.name,
    data: parsed.data as Record<string, unknown>,
  };
}

function mapGeminiError(err: unknown, apiKey: string): SmartAddApiError {
  const raw = err instanceof Error ? err.message : 'Unable to analyze input right now.';
  const msg = sanitizeErrorMessage(raw, apiKey);
  const lower = msg.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return new SmartAddApiError(
      'Please check your GEMINI_API_KEY in Settings → Secrets.',
      403,
      { cause: err },
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return new SmartAddApiError(
      'AI quota limit reached. Please wait briefly or check your key tier in Settings → Secrets.',
      429,
      { cause: err },
    );
  }
  return new SmartAddApiError(`Smart Add analysis failed: ${msg}`, 502, { cause: err });
}

export async function analyzeSmartAddInput(params: {
  text: string;
  target: SmartAddTarget;
  todayIso: string;
}): Promise<SmartAddDraftItem[]> {
  const { client, apiKey } = getGenAIClient();
  const targetInstruction =
    params.target === 'auto'
      ? 'Automatically choose the best matching collection ("tasks", "dsa", "interview", "jobs", or "hackathons") for each item mentioned.'
      : `Every extracted item MUST use entity "${params.target}" and populate its matching nested object.`;

  const systemInstruction = [
    'You extract structured career & learning entries for a Personal Career Command Center.',
    `Today's local date is ${params.todayIso}. Convert relative dates (today, tomorrow, next Friday, in 3 days) into YYYY-MM-DD based on that date.`,
    targetInstruction,
    'If the user mentions multiple distinct items (for example several tasks or problems), return a separate item object for each (maximum 12 items).',
    'Never invent fake URLs, salaries, or contact people; leave unknown optional strings empty ("").',
    'For DSA problems: infer accurate pattern, difficulty, timeComplexity, spaceComplexity, and write clean, concise Markdown approach/edge-case notes if not already supplied.',
    'For Interview questions: turn rough notes or bare questions into a crisp question plus a well-structured Markdown answer (with brief code snippet when helpful), sensible tags, and a realistic confidence score (1-5, defaulting to 3 unless stated).',
    'For Tasks: choose the closest category, priority (High/Medium/Low), date, and keep notes practical and concise.',
    'Only output valid JSON matching the requested schema.',
  ].join('\n');

  let rawText = '';
  try {
    const interaction = await client.interactions.create({
      model: MODEL_ID,
      input: params.text,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: buildSmartAddSchema(),
      },
      store: false,
    });
    rawText = (interaction.output_text ?? '').trim();
  } catch (err) {
    throw mapGeminiError(err, apiKey);
  }

  if (!rawText) {
    throw new SmartAddApiError('No structured output was returned. Try adding a bit more detail.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    throw new SmartAddApiError('Could not parse the analyzed entries. Please try again.', 502, {
      cause: err,
    });
  }

  const rawItems = (parsedJson as { items?: unknown }).items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new SmartAddApiError(
      'Could not extract any entries from that note. Include a task, problem, question, job, or hackathon name.',
      422,
    );
  }

  const normalized: SmartAddDraftItem[] = [];
  for (const item of rawItems.slice(0, MAX_DRAFT_ITEMS)) {
    if (!item || typeof item !== 'object') continue;
    const candidate = normalizeCandidate(item as Record<string, unknown>, params.target);
    if (candidate) normalized.push(candidate);
  }

  if (normalized.length === 0) {
    throw new SmartAddApiError(
      'Analyzed output did not match any tracker schema. Try rephrasing your input.',
      422,
    );
  }

  return normalized;
}

import type { PrepSheetEntryInput } from './schemas.ts';

/**
 * Exact rows imported from the user's attached sheet:
 * "Full-Stack MERN & DSA Interview Prep Tracker & Practice Sheet"
 * Covers 14 days (2026-12-08 through 2026-12-21, 67 total entries).
 * Sequential TD-1..TD-14 labels make day blocks easy to scan & rename.
 */
export const INITIAL_PREP_SHEET_ROWS: PrepSheetEntryInput[] = [
  // TD-1 · 2026-12-08 (6 rows)
  {
    dayLabel: 'TD-1',
    date: '2026-12-08',
    category: 'DSA',
    task: 'Arrays problem : Rearrange array elements by sign, Spitral Matrix',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: 'Spiralo Matrix : left -> right, Top -> bottom, right -> left, bottom -> top',
  },
  {
    dayLabel: 'TD-1',
    date: '2026-12-08',
    category: 'Blog Post',
    task: 'Post Article in Linkedin , AWS, Medium, Thread, BlueSky',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: 'Post Artcile in Social Media',
  },
  {
    dayLabel: 'TD-1',
    date: '2026-12-08',
    category: 'React / Next.js',
    task: '',
    priority: 'High',
    status: 'In Progress',
    done: false,
    notes: '',
  },
  {
    dayLabel: 'TD-1',
    date: '2026-12-08',
    category: 'Behavioral / Mock',
    task: '',
    priority: 'High',
    status: 'In Progress',
    done: false,
    notes: '',
  },
  {
    dayLabel: 'TD-1',
    date: '2026-12-08',
    category: 'AI / RAG',
    task: '',
    priority: 'Medium',
    status: 'In Progress',
    done: false,
    notes: '',
  },
  {
    dayLabel: 'TD-1',
    date: '2026-12-08',
    category: 'DSA',
    task: '',
    priority: 'High',
    status: 'To Do',
    done: false,
    notes: '',
  },

  // TD-2 · 2026-12-09 (4 rows)
  {
    dayLabel: 'TD-2',
    date: '2026-12-09',
    category: 'DSA',
    task: "Pascal's Triangle I, Pascal's Triangle II, Pascal's Triangle III",
    priority: 'High',
    status: 'Done',
    done: true,
    notes: 'use the nCr formula',
  },
  {
    dayLabel: 'TD-2',
    date: '2026-12-09',
    category: 'React / Next.js',
    task: '',
    priority: 'High',
    status: 'In Progress',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-2',
    date: '2026-12-09',
    category: 'Blog Post',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-2',
    date: '2026-12-09',
    category: 'Behavioral / Mock',
    task: '',
    priority: 'Medium',
    status: 'To Do',
    done: false,
    notes: '',
  },

  // TD-3 · 2026-12-10 (4 rows)
  {
    dayLabel: 'TD-3',
    date: '2026-12-10',
    category: 'DSA',
    task: 'Roate the matrix 90 deg',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: 'Transpose the matrix and reverse the row',
  },
  {
    dayLabel: 'TD-3',
    date: '2026-12-10',
    category: 'Backend / DB',
    task: 'Task / Product CRUD API with Pagination, Filtering & Sorting',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: "create the Product api's",
  },
  {
    dayLabel: 'TD-3',
    date: '2026-12-10',
    category: 'Blog Post',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-3',
    date: '2026-12-10',
    category: 'Behavioral / Mock',
    task: '',
    priority: 'Medium',
    status: 'In Progress',
    done: false,
    notes: '',
  },

  // TD-4 · 2026-12-11 (4 rows)
  {
    dayLabel: 'TD-4',
    date: '2026-12-11',
    category: 'DSA',
    task: 'Set Matrix Zero',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: 'use the col and row and mark the 0 or 1 fro identify to chnage the elements into 0',
  },
  {
    dayLabel: 'TD-4',
    date: '2026-12-11',
    category: 'Backend / DB',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-4',
    date: '2026-12-11',
    category: 'Blog Post',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-4',
    date: '2026-12-11',
    category: 'Behavioral / Mock',
    task: '',
    priority: 'Medium',
    status: 'In Progress',
    done: false,
    notes: '',
  },

  // TD-5 · 2026-12-12 (4 rows)
  {
    dayLabel: 'TD-5',
    date: '2026-12-12',
    category: 'DSA',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-5',
    date: '2026-12-12',
    category: 'Backend / DB',
    task: '',
    priority: 'High',
    status: 'In Progress',
    done: false,
    notes: '',
  },
  {
    dayLabel: 'TD-5',
    date: '2026-12-12',
    category: 'Blog Post',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-5',
    date: '2026-12-12',
    category: 'Behavioral / Mock',
    task: '',
    priority: 'Medium',
    status: 'In Progress',
    done: false,
    notes: '',
  },

  // TD-6 · 2026-12-13 (4 rows)
  {
    dayLabel: 'TD-6',
    date: '2026-12-13',
    category: 'DSA',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-6',
    date: '2026-12-13',
    category: 'Backend / DB',
    task: '',
    priority: 'High',
    status: 'To Do',
    done: false,
    notes: '',
  },
  {
    dayLabel: 'TD-6',
    date: '2026-12-13',
    category: 'Blog Post',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-6',
    date: '2026-12-13',
    category: 'Behavioral / Mock',
    task: '',
    priority: 'Medium',
    status: 'To Do',
    done: false,
    notes: '',
  },

  // TD-7 · 2026-12-14 (6 rows)
  {
    dayLabel: 'TD-7',
    date: '2026-12-14',
    category: 'DSA',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-7',
    date: '2026-12-14',
    category: 'Backend / DB',
    task: '',
    priority: 'High',
    status: 'In Progress',
    done: false,
    notes: '',
  },
  {
    dayLabel: 'TD-7',
    date: '2026-12-14',
    category: 'Blog Post',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-7',
    date: '2026-12-14',
    category: 'Github',
    task: '',
    priority: 'High',
    status: 'Done',
    done: true,
    notes: '',
  },
  {
    dayLabel: 'TD-7',
    date: '2026-12-14',
    category: 'Interview Prep friday',
    task: '',
    priority: 'High',
    status: 'In Progress',
    done: false,
    notes: '',
  },
  {
    dayLabel: 'TD-7',
    date: '2026-12-14',
    category: 'Behavioral / Mock',
    task: '',
    priority: 'Medium',
    status: 'In Progress',
    done: false,
    notes: '',
  },

  // TD-8 · 2026-12-15 (5 rows)
  ...buildRoutineDay('TD-8', '2026-12-15'),
  // TD-9 · 2026-12-16 (5 rows)
  ...buildRoutineDay('TD-9', '2026-12-16'),
  // TD-10 · 2026-12-17 (5 rows)
  ...buildRoutineDay('TD-10', '2026-12-17'),
  // TD-11 · 2026-12-18 (5 rows)
  ...buildRoutineDay('TD-11', '2026-12-18'),
  // TD-12 · 2026-12-19 (5 rows)
  ...buildRoutineDay('TD-12', '2026-12-19'),
  // TD-13 · 2026-12-20 (5 rows)
  ...buildRoutineDay('TD-13', '2026-12-20'),
  // TD-14 · 2026-12-21 (5 rows)
  ...buildRoutineDay('TD-14', '2026-12-21'),
];

function buildRoutineDay(dayLabel: string, date: string): PrepSheetEntryInput[] {
  return [
    {
      dayLabel,
      date,
      category: 'DSA',
      task: '',
      priority: 'High',
      status: 'Done',
      done: true,
      notes: '',
    },
    {
      dayLabel,
      date,
      category: 'Backend / DB',
      task: '',
      priority: 'High',
      status: 'In Progress',
      done: false,
      notes: '',
    },
    {
      dayLabel,
      date,
      category: 'Github',
      task: '',
      priority: 'High',
      status: 'Done',
      done: true,
      notes: '',
    },
    {
      dayLabel,
      date,
      category: 'Interview Prep friday',
      task: '',
      priority: 'High',
      status: 'In Progress',
      done: false,
      notes: '',
    },
    {
      dayLabel,
      date,
      category: 'Blog Post',
      task: '',
      priority: 'High',
      status: 'Done',
      done: true,
      notes: '',
    },
  ];
}

/** Parse exported Google Sheet CSV into clean PrepSheetEntryInput rows. */
export function parsePrepSheetCsv(csvText: string): PrepSheetEntryInput[] {
  const rows = parseCsvRows(csvText);
  const parsed: PrepSheetEntryInput[] = [];
  let currentDayLabel = 'TD-1';
  let currentDate = '';
  let autoDayNum = 0;

  for (const row of rows) {
    // Support both original Google Sheet columns (col 1=TD, col 2=date, col 3=cat, col 4=task, col 5=priority, col 6=status, col 7=done, col 8=notes)
    // AND our exported clean CSV columns (col 0=TD, col 1=date, col 2=cat, col 3=task, col 4=priority, col 5=status, col 6=done, col 7=notes)
    const c0 = (row[0] ?? '').trim();
    const c1 = (row[1] ?? '').trim();
    const c2 = (row[2] ?? '').trim();

    const isCleanExport =
      c0.toLowerCase() === 'day' ||
      c0.toLowerCase() === 'daylabel' ||
      /^\d{4}-\d{2}-\d{2}$/.test(c1);

    if (isCleanExport && c0.toLowerCase() === 'day') {
      continue;
    }

    if (isCleanExport) {
      const dayLabel = c0 || currentDayLabel;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(c1) ? c1 : currentDate;
      const category = c2;
      if (!category) continue;
      const task = (row[3] ?? '').trim();
      const rawPriority = (row[4] ?? '').trim().toLowerCase();
      const priority =
        rawPriority === 'low' ? 'Low' : rawPriority === 'medium' ? 'Medium' : 'High';
      const rawStatus = (row[5] ?? '').trim().toLowerCase();
      const status =
        rawStatus === 'done'
          ? 'Done'
          : rawStatus === 'in progress'
            ? 'In Progress'
            : 'To Do';
      const rawDone = (row[6] ?? '').trim().toUpperCase();
      const done = rawDone === 'TRUE' || rawDone === 'YES' || rawDone === '1' || (rawDone === '' && status === 'Done');
      const notes = (row[7] ?? '').trim();
      currentDayLabel = dayLabel;
      currentDate = date;
      parsed.push({ dayLabel, date, category, task, priority, status, done, notes });
      continue;
    }

    // Google Sheet layout
    if (c1 && /^TD-/i.test(c1)) {
      autoDayNum += 1;
      currentDayLabel = c1 === 'TD-5' && autoDayNum > 5 ? `TD-${autoDayNum}` : c1;
      if (/^\d{4}-\d{2}-\d{2}$/.test(c2)) {
        currentDate = c2;
      }
      continue;
    }

    const category = (row[3] ?? '').trim();
    if (!category) continue;

    const task = (row[4] ?? '').trim().replace(/,\s*$/, '');
    const rawPriority = (row[5] ?? '').trim().toLowerCase();
    const priority =
      rawPriority === 'low' ? 'Low' : rawPriority === 'medium' ? 'Medium' : 'High';
    const rawStatus = (row[6] ?? '').trim().toLowerCase();
    const status =
      rawStatus === 'done'
        ? 'Done'
        : rawStatus === 'in progress'
          ? 'In Progress'
          : 'To Do';
    const rawDone = (row[7] ?? '').trim().toUpperCase();
    const done = rawDone === 'TRUE' || rawDone === 'YES' || rawDone === '1';
    const notes = (row[8] ?? '').trim();

    parsed.push({
      dayLabel: currentDayLabel,
      date: currentDate,
      category,
      task,
      priority,
      status,
      done,
      notes,
    });
  }

  return parsed;
}

function parseCsvRows(text: string): string[][] {
  const result: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      result.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      result.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    result.push(row);
  }
  return result;
}

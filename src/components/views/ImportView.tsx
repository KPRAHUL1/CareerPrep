import React, { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { Download, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { EntityKey } from '../../lib/schemas.ts';
import {
  btnPrimaryClass,
  btnSecondaryClass,
  selectClass,
  surfaceClass,
} from '../ui/Primitives.tsx';

interface FieldDef {
  key: string;
  label: string;
  required?: boolean;
  type?: 'string' | 'boolean' | 'number';
  sample: string;
}

const ENTITY_CONFIG: Record<
  EntityKey,
  { label: string; description: string; fields: FieldDef[] }
> = {
  tasks: {
    label: 'Tasks',
    description: 'Import daily to-do items with category, date, priority, and completion state.',
    fields: [
      { key: 'title', label: 'Title', required: true, sample: 'Revise OS Deadlocks' },
      { key: 'category', label: 'Category', sample: 'GATE' },
      { key: 'date', label: 'Date (YYYY-MM-DD)', sample: '2026-12-20' },
      { key: 'priority', label: 'Priority', sample: 'High' },
      { key: 'completed', label: 'Completed (true/false)', type: 'boolean', sample: 'false' },
      { key: 'notes', label: 'Notes', sample: 'Banker algorithm examples' },
    ],
  },
  dsa: {
    label: 'DSA Problems',
    description: 'Import coding sheet rows from LeetCode / GFG spreadsheets.',
    fields: [
      { key: 'title', label: 'Title', required: true, sample: 'Valid Parentheses' },
      { key: 'pattern', label: 'Pattern', sample: 'Stack/Queue' },
      { key: 'platform', label: 'Platform', sample: 'LeetCode' },
      { key: 'difficulty', label: 'Difficulty', sample: 'Easy' },
      { key: 'status', label: 'Status', sample: 'Solved' },
      { key: 'link', label: 'Link', sample: 'https://leetcode.com/problems/valid-parentheses/' },
      { key: 'timeComplexity', label: 'Time Complexity', sample: 'O(n)' },
      { key: 'spaceComplexity', label: 'Space Complexity', sample: 'O(n)' },
      { key: 'notes', label: 'Notes', sample: 'Push opening brackets onto stack.' },
    ],
  },
  interview: {
    label: 'Interview Questions',
    description: 'Import Q&A revision sheets with confidence ratings and tags.',
    fields: [
      { key: 'topic', label: 'Topic', sample: 'JavaScript' },
      { key: 'question', label: 'Question', required: true, sample: 'What is a closure?' },
      {
        key: 'answer',
        label: 'Answer',
        sample: 'A function bundled together with its lexical environment.',
      },
      { key: 'confidence', label: 'Confidence (1-5)', type: 'number', sample: '4' },
      { key: 'tags', label: 'Tags', sample: 'scope, fundamentals' },
      { key: 'revisit', label: 'Revisit (true/false)', type: 'boolean', sample: 'false' },
    ],
  },
  jobs: {
    label: 'Job Applications',
    description: 'Import job tracker sheets with company, stage, dates, and salary range.',
    fields: [
      { key: 'company', label: 'Company', required: true, sample: 'Acme Corp' },
      { key: 'role', label: 'Role', required: true, sample: 'Software Engineer' },
      { key: 'location', label: 'Location', sample: 'Remote' },
      { key: 'workMode', label: 'Work Mode', sample: 'Remote' },
      { key: 'status', label: 'Status', sample: 'Applied' },
      { key: 'appliedDate', label: 'Applied Date', sample: '2026-12-18' },
      { key: 'followUpDate', label: 'Follow-up Date', sample: '2026-12-25' },
      { key: 'contactPerson', label: 'Contact Person', sample: 'Hiring Manager' },
      { key: 'jobUrl', label: 'Job URL', sample: 'https://example.com/job' },
      { key: 'salaryRange', label: 'Salary Range', sample: '15–22 LPA' },
      { key: 'notes', label: 'Notes', sample: 'Applied via careers page' },
    ],
  },
  hackathons: {
    label: 'Hackathons',
    description: 'Import hackathon schedules, tech stacks, deadlines, and links.',
    fields: [
      { key: 'name', label: 'Name', required: true, sample: 'Winter Build Sprint' },
      { key: 'platform', label: 'Platform', sample: 'Unstop' },
      { key: 'track', label: 'Track', sample: 'AI Tools' },
      { key: 'teamName', label: 'Team Name', sample: 'Builders' },
      { key: 'registrationDeadline', label: 'Registration Deadline', sample: '2026-12-30' },
      { key: 'eventDates', label: 'Event Dates', sample: 'Jan 10 – Jan 12' },
      { key: 'frontendStack', label: 'Frontend Stack', sample: 'React, Tailwind' },
      { key: 'backendStack', label: 'Backend Stack', sample: 'Node.js, Express' },
      { key: 'databaseInfra', label: 'Database / Infra', sample: 'Telegram JSON' },
      { key: 'priority', label: 'Priority', sample: 'High' },
      { key: 'deploymentStatus', label: 'Deployment Status', sample: 'Not Started' },
      { key: 'submissionStatus', label: 'Submission Status', sample: 'Planning' },
      { key: 'repoLink', label: 'Repo Link', sample: 'https://github.com/example/repo' },
      { key: 'liveLink', label: 'Live Link', sample: '' },
      { key: 'notes', label: 'Notes', sample: 'Focus on crisp demo.' },
    ],
  },
};

interface ImportViewProps {
  connected: boolean;
  onImport: (
    entity: EntityKey,
    rows: Array<Record<string, unknown>>,
  ) => Promise<{ imported: number; skipped: number; errors: Array<{ row: number; message: string }> }>;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function ImportView({ connected, onImport }: ImportViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [entity, setEntity] = useState<EntityKey>('tasks');
  const [fileName, setFileName] = useState<string | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Array<Record<string, string>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    imported: number;
    skipped: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const config = ENTITY_CONFIG[entity];

  function resetUpload() {
    setFileName(null);
    setCsvHeaders([]);
    setCsvRows([]);
    setMapping({});
    setResult(null);
    setParseError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleEntityChange(next: EntityKey) {
    setEntity(next);
    resetUpload();
  }

  function autoMapHeaders(headers: string[], fields: FieldDef[]): Record<string, string> {
    const map: Record<string, string> = {};
    for (const field of fields) {
      const targetNorm = normalizeHeader(field.key);
      const labelNorm = normalizeHeader(field.label);
      const match = headers.find((h) => {
        const hn = normalizeHeader(h);
        return hn === targetNorm || hn === labelNorm || hn.includes(targetNorm);
      });
      if (match) map[field.key] = match;
    }
    return map;
  }

  function handleFile(file: File) {
    setParseError(null);
    setResult(null);
    setFileName(file.name);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (parsed) => {
        if (parsed.errors.length > 0 && parsed.data.length === 0) {
          setParseError(parsed.errors[0]?.message ?? 'Could not parse CSV file.');
          return;
        }
        const headers = parsed.meta.fields ?? [];
        if (headers.length === 0 || parsed.data.length === 0) {
          setParseError('The CSV file has no headers or data rows.');
          return;
        }
        setCsvHeaders(headers);
        setCsvRows(parsed.data);
        setMapping(autoMapHeaders(headers, config.fields));
      },
      error: (err) => {
        setParseError(err.message || 'Failed to read CSV file.');
      },
    });
  }

  function downloadTemplate() {
    const headerRow = config.fields.map((f) => f.key);
    const sampleRow = config.fields.map((f) => f.sample);
    const csv = Papa.unparse([headerRow, sampleRow]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${entity}-template.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const mappedRows = useMemo(() => {
    return csvRows.map((raw) => {
      const out: Record<string, unknown> = {};
      for (const field of config.fields) {
        const sourceCol = mapping[field.key];
        if (!sourceCol) continue;
        const val = (raw[sourceCol] ?? '').trim();
        if (val === '') continue;
        if (field.type === 'boolean') {
          out[field.key] = ['true', '1', 'yes', 'done', 'checked'].includes(val.toLowerCase());
        } else if (field.type === 'number') {
          const num = Number(val);
          if (Number.isFinite(num)) out[field.key] = num;
        } else {
          out[field.key] = val;
        }
      }
      return out;
    });
  }, [csvRows, config.fields, mapping]);

  async function handleImport() {
    if (mappedRows.length === 0) return;
    setImporting(true);
    setResult(null);
    try {
      const res = await onImport(entity, mappedRows);
      setResult(res);
      if (res.imported > 0) {
        setCsvHeaders([]);
        setCsvRows([]);
        setFileName(null);
        setMapping({});
        if (fileRef.current) fileRef.current.value = '';
      }
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Step 1: Choose collection & download template */}
      <section className={`${surfaceClass} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              1. Choose target table
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {config.description}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={entity}
              onChange={(e) => handleEntityChange(e.target.value as EntityKey)}
              className={selectClass}
              aria-label="Target table"
            >
              {(Object.keys(ENTITY_CONFIG) as EntityKey[]).map((key) => (
                <option key={key} value={key}>
                  {ENTITY_CONFIG[key].label}
                </option>
              ))}
            </select>
            <button type="button" onClick={downloadTemplate} className={btnSecondaryClass}>
              <Download className="w-4 h-4" />
              Sample CSV
            </button>
          </div>
        </div>

        {/* Step 2: Upload dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files[0];
            if (dropped) handleFile(dropped);
          }}
          className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0f141c]/50 px-6 py-8 text-center"
        >
          <Upload className="w-5 h-5 mx-auto text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
            {fileName ? `Loaded: ${fileName} (${csvRows.length} rows)` : 'Drop a CSV export here or browse files'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Up to 500 rows per batch. Valid rows are appended directly to db.json on Telegram.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={btnSecondaryClass}
            >
              Choose CSV File
            </button>
            {fileName && (
              <button type="button" onClick={resetUpload} className={btnSecondaryClass}>
                Clear
              </button>
            )}
          </div>
          {parseError && (
            <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">{parseError}</p>
          )}
        </div>
      </section>

      {/* Import result banner */}
      {result && (
        <div
          className={`${surfaceClass} p-4 flex items-start gap-3 ${
            result.imported > 0 ? 'border-emerald-200 dark:border-emerald-900/70' : ''
          }`}
        >
          {result.imported > 0 ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="text-sm">
            <p className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              Imported {result.imported} row{result.imported === 1 ? '' : 's'} into {config.label}
              {result.skipped > 0 ? ` · skipped ${result.skipped}` : ''}
            </p>
            {result.errors.length > 0 && (
              <ul className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                {result.errors.map((err, i) => (
                  <li key={`${err.row}-${i}`}>
                    Row {err.row}: {err.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Column Mapping & Preview */}
      {csvHeaders.length > 0 && (
        <section className={`${surfaceClass} p-5 space-y-5`}>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Map CSV columns
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Columns were matched automatically where possible. Adjust any field below before importing.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {config.fields.map((field) => (
              <label key={field.key} className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {field.label}
                  {field.required && <span className="text-rose-500 ml-0.5">*</span>}
                </span>
                <select
                  value={mapping[field.key] ?? ''}
                  onChange={(e) =>
                    setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className={`${selectClass} w-full mt-1 py-1.5 text-xs`}
                >
                  <option value="">— Ignore —</option>
                  {csvHeaders.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          {/* Preview first 5 mapped rows */}
          <div className="space-y-2">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              Preview (first {Math.min(5, mappedRows.length)} of {mappedRows.length} rows)
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0f141c] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    {config.fields
                      .filter((f) => mapping[f.key])
                      .map((f) => (
                        <th key={f.key} className="py-2 px-3 font-medium whitespace-nowrap">
                          {f.label}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {mappedRows.slice(0, 5).map((row, idx) => (
                    <tr key={idx}>
                      {config.fields
                        .filter((f) => mapping[f.key])
                        .map((f) => (
                          <td
                            key={f.key}
                            className="py-2 px-3 text-slate-700 dark:text-slate-300 max-w-[200px] truncate"
                          >
                            {row[f.key] !== undefined ? String(row[f.key]) : '—'}
                          </td>
                        ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={resetUpload} className={btnSecondaryClass}>
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={!connected || importing}
              className={btnPrimaryClass}
            >
              {importing
                ? 'Uploading to Telegram...'
                : `Import ${mappedRows.length} Row${mappedRows.length === 1 ? '' : 's'}`}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

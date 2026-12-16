import React, { useMemo, useState } from 'react';
import {
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  ArrowRight,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { useClassroom } from '../../context/ClassroomContext';
import {
  CsvFieldMapping,
  CsvValidatedRow,
  TimetableCsvTargetField,
} from '../../types';
import {
  TIMETABLE_CSV_ALL_FIELDS,
  generateSampleTimetableCsv,
  inferCsvColumnMapping,
  parseCsvText,
  validateTimetableCsvRows,
} from '../../services/csvTimetableService';
import { DAYS_OF_WEEK } from '../../config/constants';

interface TimetableCsvImportProps {
  onSuccess?: (message: string) => void;
  onClose?: () => void;
}

export const TimetableCsvImport: React.FC<TimetableCsvImportProps> = ({
  onSuccess,
  onClose,
}) => {
  const { classrooms, timetableEntries, importTimetableEntries, currentRole } = useClassroom();

  const [fileName, setFileName] = useState<string>('');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<CsvFieldMapping | null>(null);
  const [filterTab, setFilterTab] = useState<'ALL' | 'VALID' | 'INVALID' | 'CONFLICT'>('ALL');
  const [isImporting, setIsImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const isAdmin = currentRole === 'Admin';

  const handleDownloadTemplate = () => {
    const csv = generateSampleTimetableCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vacantclass_timetable_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFeedback(null);
    setFileName(file.name);
    const text = await file.text();
    const parsed = parseCsvText(text);

    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      setCsvHeaders([]);
      setRawRows([]);
      setMapping(null);
      setImportFeedback({
        type: 'error',
        message: 'Uploaded CSV file appears empty or missing header/data rows.',
      });
      return;
    }

    setCsvHeaders(parsed.headers);
    setRawRows(parsed.rows);
    setMapping(inferCsvColumnMapping(parsed.headers));
    setFilterTab('ALL');
  };

  const handleMappingChange = (field: TimetableCsvTargetField, csvHeader: string) => {
    if (!mapping) return;
    setMapping({ ...mapping, [field]: csvHeader });
  };

  const validatedRows: CsvValidatedRow[] = useMemo(() => {
    if (!mapping || rawRows.length === 0) return [];
    return validateTimetableCsvRows(rawRows, mapping, classrooms, timetableEntries);
  }, [mapping, rawRows, classrooms, timetableEntries]);

  const counts = useMemo(() => {
    const valid = validatedRows.filter((r) => r.status === 'VALID').length;
    const invalid = validatedRows.filter((r) => r.status === 'INVALID').length;
    const duplicates = validatedRows.filter((r) => r.status === 'DUPLICATE').length;
    const overlaps = validatedRows.filter((r) => r.status === 'OVERLAP').length;
    return { valid, invalid, duplicates, overlaps, total: validatedRows.length };
  }, [validatedRows]);

  const displayedRows = useMemo(() => {
    if (filterTab === 'VALID') return validatedRows.filter((r) => r.status === 'VALID');
    if (filterTab === 'INVALID') return validatedRows.filter((r) => r.status === 'INVALID');
    if (filterTab === 'CONFLICT') {
      return validatedRows.filter((r) => r.status === 'DUPLICATE' || r.status === 'OVERLAP');
    }
    return validatedRows;
  }, [validatedRows, filterTab]);

  const handleConfirmImport = async () => {
    if (!isAdmin) return;
    const validRecords = validatedRows
      .filter((r) => r.status === 'VALID' && r.normalized)
      .map((r) => r.normalized!);

    if (validRecords.length === 0) {
      setImportFeedback({
        type: 'error',
        message: 'No valid rows available to import. Resolve validation errors first.',
      });
      return;
    }

    setIsImporting(true);
    setImportFeedback(null);
    const result = await importTimetableEntries(validRecords);
    setIsImporting(false);

    if (result.success) {
      setImportFeedback({ type: 'success', message: result.message });
      onSuccess?.(result.message);
      setRawRows([]);
      setCsvHeaders([]);
      setMapping(null);
      setFileName('');
    } else {
      setImportFeedback({ type: 'error', message: result.message });
    }
  };

  const getDayLabel = (dow: number) =>
    DAYS_OF_WEEK.find((d) => d.value === dow)?.label || String(dow);

  if (!isAdmin) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900">
        Only authorized Administrators can upload and import official timetable CSV files.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-brand-blue" />
            <h3 className="text-lg font-black text-[#111C35]">
              Official Timetable CSV Import
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload a CSV, configure column mapping, review validation/duplicates/overlaps, and confirm import.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="px-3.5 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Sample CSV Template</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl"
              title="Close CSV Importer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {importFeedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-start gap-2.5 ${
            importFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {importFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
          )}
          <span>{importFeedback.message}</span>
        </div>
      )}

      {/* Step 1: File Upload */}
      <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 bg-slate-50/70 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-xs font-bold text-[#111C35] block">
            Step 1: Select Timetable CSV File
          </span>
          <p className="text-xs text-slate-500">
            {fileName
              ? `Loaded: ${fileName} (${rawRows.length} rows detected)`
              : 'Records are never saved automatically — you will preview and verify all rows first.'}
          </p>
        </div>

        <label className="cursor-pointer px-4 py-2.5 bg-[#111C35] hover:bg-brand-blue text-white text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-2 shadow-xs">
          <Upload className="w-4 h-4" />
          <span>{fileName ? 'Choose Another CSV' : 'Upload CSV File'}</span>
          <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="hidden" />
        </label>
      </div>

      {/* Step 2: Configurable Field Mapping */}
      {mapping && csvHeaders.length > 0 && (
        <div className="space-y-3 bg-slate-50/80 border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#111C35] uppercase tracking-wider flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-brand-blue" />
              Step 2: Configure CSV Column Mapping
            </span>
            <span className="text-[11px] text-slate-500">
              Map your college CSV columns to VacantClass fields
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {TIMETABLE_CSV_ALL_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 block">
                  {field.label} {field.required && <span className="text-rose-600">*</span>}
                </label>
                <select
                  value={mapping[field.key]}
                  onChange={(e) => handleMappingChange(field.key, e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-hidden focus:border-brand-blue"
                >
                  <option value="">-- Not Mapped --</option>
                  {csvHeaders.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 3: Validation Preview & Summary */}
      {validatedRows.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setFilterTab('ALL')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                  filterTab === 'ALL'
                    ? 'bg-[#111C35] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({counts.total})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('VALID')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                  filterTab === 'VALID'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                Valid ({counts.valid})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('INVALID')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                  filterTab === 'INVALID'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                Invalid ({counts.invalid})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('CONFLICT')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-colors ${
                  filterTab === 'CONFLICT'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                Duplicates & Overlaps ({counts.duplicates + counts.overlaps})
              </button>
            </div>

            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={counts.valid === 0 || isImporting}
              className={`px-5 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-all ${
                counts.valid === 0 || isImporting
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              }`}
            >
              <span>
                {isImporting
                  ? 'Saving to Database...'
                  : `Confirm Import (${counts.valid} Valid Rows)`}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Preview Table */}
          <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500 font-bold sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">Row</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Room</th>
                  <th className="py-2.5 px-3">Day & Time</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Faculty & Div</th>
                  <th className="py-2.5 px-3">Validation Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedRows.map((row) => (
                  <tr
                    key={row.rowIndex}
                    className={
                      row.status === 'VALID'
                        ? 'bg-white'
                        : row.status === 'INVALID'
                        ? 'bg-rose-50/50'
                        : 'bg-amber-50/50'
                    }
                  >
                    <td className="py-2.5 px-3 font-mono text-slate-500">#{row.rowIndex}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
                          row.status === 'VALID'
                            ? 'bg-emerald-100 text-emerald-800'
                            : row.status === 'INVALID'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-800">
                      {row.normalized?.classroomNumber ||
                        (mapping?.classroom_number ? row.raw[mapping.classroom_number] : '-')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {row.normalized
                        ? `${getDayLabel(row.normalized.dayOfWeek)} ${row.normalized.startTime}–${row.normalized.endTime}`
                        : `${mapping?.day_of_week ? row.raw[mapping.day_of_week] : ''} ${
                            mapping?.start_time ? row.raw[mapping.start_time] : ''
                          }–${mapping?.end_time ? row.raw[mapping.end_time] : ''}`}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-800">
                        {row.normalized?.subjectCode ||
                          (mapping?.subject_code ? row.raw[mapping.subject_code] : '')}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.normalized?.subjectName ||
                          (mapping?.subject_name ? row.raw[mapping.subject_name] : '')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      <div>
                        {row.normalized?.facultyName ||
                          (mapping?.faculty_name ? row.raw[mapping.faculty_name] : '')}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {row.normalized?.department} {row.normalized?.division ? `• ${row.normalized.division}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      {row.errors.length === 0 ? (
                        <span className="text-emerald-700 font-semibold">Ready for import</span>
                      ) : (
                        <ul className="list-disc list-inside text-rose-700 space-y-0.5">
                          {row.errors.map((err, i) => (
                            <li key={i}>{err}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

import { useMemo, useState } from 'react';
import { Check, Eye, Search, UserCheck, UserX, X } from 'lucide-react';
import type { SkilopiaStore } from '../../hooks/useSkilopiaStore';
import type { ApprovalStatus, UserProfile } from '../../types/lms';
import { calculateStudentProgress, formatArabicDate } from '../../utils/lmsLogic';
import {
  JoinRequestActionModal,
  type StudentStatusConfirmation,
} from '../JoinRequestActionModal';

interface TeacherStudentsTabProps {
  store: SkilopiaStore;
}

export function TeacherStudentsTab({ store }: TeacherStudentsTabProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | ApprovalStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<UserProfile | null>(null);
  const [pendingConfirmation, setPendingConfirmation] =
    useState<StudentStatusConfirmation | null>(null);

  const counts = useMemo(() => {
    return {
      all: store.students.length,
      pending: store.students.filter((s) => s.status === 'pending').length,
      approved: store.students.filter((s) => s.status === 'approved').length,
      rejected: store.students.filter((s) => s.status === 'rejected').length,
    };
  }, [store.students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return store.students.filter((student) => {
      if (filterStatus !== 'all' && student.status !== filterStatus) return false;
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q) ||
        (student.phone ?? '').toLowerCase().includes(q)
      );
    });
  }, [store.students, filterStatus, searchQuery]);

  const handleStatusChange = async (uid: string, status: ApprovalStatus) => {
    setBusyUid(uid);
    try {
      await store.updateStudentStatus(uid, status);
    } finally {
      setBusyUid(null);
    }
  };

  const inspectedData = useMemo(() => {
    if (!selectedStudent) return null;
    const progress = store.allProgress[selectedStudent.uid] ?? null;
    const studentAttempts = store.attempts.filter(
      (a) => a.studentId === selectedStudent.uid
    );
    const summary = calculateStudentProgress(
      store.units,
      store.lessons,
      progress,
      studentAttempts
    );
    return { progress, studentAttempts, summary };
  }, [selectedStudent, store.allProgress, store.attempts, store.units, store.lessons]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">إدارة الطلاب والمتابعة</h1>
          <p className="text-sm text-slate-600 mt-1">
            راجع طلبات التسجيل الجديدة ووافق عليها أو ارفضها، وتابع نسبة إنجاز ودرجات كل طالب.
          </p>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">إجمالي الطلاب</p>
          <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">{counts.all}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">طلبات بانتظار الموافقة</p>
          <p className="text-2xl font-extrabold text-[#D97E00] tabular-nums mt-1">{counts.pending}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">الطلاب المعتمدون</p>
          <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {counts.approved}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">الحسابات المرفوضة</p>
          <p className="text-2xl font-extrabold text-slate-600 tabular-nums mt-1">
            {counts.rejected}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
          {(
            [
              { id: 'all', label: `الكل (${counts.all})` },
              { id: 'pending', label: `بانتظار الموافقة (${counts.pending})` },
              { id: 'approved', label: `معتمد (${counts.approved})` },
              { id: 'rejected', label: `مرفوض (${counts.rejected})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                filterStatus === tab.id
                  ? 'bg-white text-[#1E3A8A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم أو البريد أو الهاتف..."
            aria-label="بحث عن طالب"
            className="w-full pr-10 pl-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0F172A]"
          />
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        {filteredStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            لا يوجد طلاب مطابقون لمعايير البحث الحالية.
          </div>
        ) : (
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600">
              <tr>
                <th className="py-3.5 px-5">الطالب</th>
                <th className="py-3.5 px-5">الحالة</th>
                <th className="py-3.5 px-5">نسبة التقدم</th>
                <th className="py-3.5 px-5">متوسط الاختبارات</th>
                <th className="py-3.5 px-5">تاريخ التسجيل</th>
                <th className="py-3.5 px-5">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((student) => {
                const progress = store.allProgress[student.uid] ?? null;
                const studentAttempts = store.attempts.filter(
                  (a) => a.studentId === student.uid
                );
                const summary = calculateStudentProgress(
                  store.units,
                  store.lessons,
                  progress,
                  studentAttempts
                );

                return (
                  <tr key={student.uid} className="hover:bg-slate-50/60">
                    <td className="py-4 px-5">
                      <div className="font-bold text-[#0F172A]">{student.fullName}</div>
                      <div dir="ltr" className="text-xs text-slate-500 text-right">
                        {student.email}
                      </div>
                      {student.phone && (
                        <div dir="ltr" className="text-xs text-slate-400 text-right">
                          {student.phone}
                        </div>
                      )}
                      {student.joinRequestNote && (
                        <p className="text-xs text-slate-600 mt-1 max-w-xs line-clamp-2">
                          ملاحظة: {student.joinRequestNote}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold ${
                          student.status === 'approved'
                            ? 'text-emerald-700'
                            : student.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-[#D97E00]'
                        }`}
                      >
                        {student.status === 'approved'
                          ? 'معتمد'
                          : student.status === 'rejected'
                            ? 'مرفوض'
                            : 'بانتظار الموافقة'}
                      </span>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap tabular-nums">
                      <div className="font-bold text-[#1E3A8A]">{summary.percentage}%</div>
                      <div className="text-xs text-slate-500">
                        {summary.completedCount} / {summary.totalCount} درس
                      </div>
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap tabular-nums">
                      {summary.averageQuizPercentage !== null ? (
                        <span className="font-bold text-[#0F172A]">
                          {summary.averageQuizPercentage}% ({studentAttempts.length})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap text-xs text-slate-500">
                      {formatArabicDate(student.createdAt)}
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {student.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busyUid === student.uid}
                            onClick={() =>
                              setPendingConfirmation({ student, action: 'approved' })
                            }
                            aria-label={`موافقة على ${student.fullName}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E3A8A] hover:bg-[#162C6B] text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            موافقة
                          </button>
                        )}
                        {student.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busyUid === student.uid}
                            onClick={() =>
                              setPendingConfirmation({ student, action: 'rejected' })
                            }
                            aria-label={`رفض ${student.fullName}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            رفض
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(student)}
                          aria-label={`متابعة تقدم ${student.fullName}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          التفاصيل
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Student Progress Inspection Modal */}
      {selectedStudent && inspectedData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`تقرير تقدم الطالب ${selectedStudent.fullName}`}
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-xl font-extrabold text-[#0F172A]">
                  {selectedStudent.fullName}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedStudent.email}
                  {selectedStudent.gradeLevel ? ` · ${selectedStudent.gradeLevel}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="إغلاق النافذة"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">نسبة الإنجاز</p>
                <p className="text-xl font-extrabold text-[#1E3A8A] tabular-nums mt-1">
                  {inspectedData.summary.percentage}%
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">الدروس المكتملة</p>
                <p className="text-xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {inspectedData.summary.completedCount} / {inspectedData.summary.totalCount}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500">متوسط الدرجات</p>
                <p className="text-xl font-extrabold text-[#D97E00] tabular-nums mt-1">
                  {inspectedData.summary.averageQuizPercentage !== null
                    ? `${inspectedData.summary.averageQuizPercentage}%`
                    : '—'}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#0F172A] mb-2">آخر درس وصل إليه</h3>
              <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                {inspectedData.summary.continueLesson
                  ? inspectedData.summary.continueLesson.title
                  : 'لم يبدأ أي درس بعد'}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#0F172A] mb-2">سجل درجات الاختبارات</h3>
              {inspectedData.studentAttempts.length === 0 ? (
                <p className="text-sm text-slate-500">لا توجد محاولات مسجلة لهذا الطالب.</p>
              ) : (
                <div className="space-y-2">
                  {inspectedData.studentAttempts.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-[#0F172A]">{att.quizTitle}</p>
                        <p className="text-xs text-slate-500">{formatArabicDate(att.createdAt)}</p>
                      </div>
                      <div className="text-left tabular-nums">
                        <span className="font-extrabold text-[#1E3A8A]">{att.percentage}%</span>
                        <span className="text-xs text-slate-500 mr-2">
                          ({att.score}/{att.totalQuestions})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
              {selectedStudent.status !== 'approved' && (
                <button
                  type="button"
                  onClick={() => {
                    void handleStatusChange(selectedStudent.uid, 'approved');
                    setSelectedStudent(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F59000] text-[#0F172A] text-xs font-extrabold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  اعتماد الطالب
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
      {pendingConfirmation && (
        <JoinRequestActionModal
          confirmation={pendingConfirmation}
          store={store}
          onClose={() => setPendingConfirmation(null)}
        />
      )}
    </div>
  );
}

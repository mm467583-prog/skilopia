import { useState } from 'react';
import type { SkilopiaStore } from '../hooks/useSkilopiaStore';
import type { ParsedJoinActionQuery } from '../utils/lmsLogic';
import { JoinRequestActionModal } from './JoinRequestActionModal';
import { TopHeader, type NavItem } from './TopHeader';
import { TeacherCommsTab } from './teacher/TeacherAnnouncementsAndQaTab';
import { TeacherCurriculumTab } from './teacher/TeacherCurriculumTab';
import { TeacherQuizzesTab } from './teacher/TeacherQuizzesTab';
import { TeacherSettingsTab } from './teacher/TeacherSettingsTab';
import { TeacherStudentsTab } from './teacher/TeacherStudentsTab';

type TeacherTab = 'students' | 'curriculum' | 'quizzes' | 'comms' | 'settings';

interface TeacherDashboardProps {
  store: SkilopiaStore;
  pendingJoinAction?: ParsedJoinActionQuery | null;
  onClearPendingJoinAction?: () => void;
}

export function TeacherDashboard({
  store,
  pendingJoinAction,
  onClearPendingJoinAction,
}: TeacherDashboardProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('students');

  const pendingCount = store.students.filter((s) => s.status === 'pending').length;
  const openQuestionsCount = store.questions.filter((q) => q.status === 'open').length;

  const navItems: NavItem[] = [
    { id: 'students', label: 'الطلاب', count: pendingCount },
    { id: 'curriculum', label: 'الوحدات والدروس' },
    { id: 'quizzes', label: 'الاختبارات' },
    { id: 'comms', label: 'الإعلانات والأسئلة', count: openQuestionsCount },
    { id: 'settings', label: 'الإعدادات' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopHeader
        navItems={navItems}
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as TeacherTab)}
        onLogout={() => void store.logout()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'students' && <TeacherStudentsTab store={store} />}
        {activeTab === 'curriculum' && <TeacherCurriculumTab store={store} />}
        {activeTab === 'quizzes' && <TeacherQuizzesTab store={store} />}
        {activeTab === 'comms' && <TeacherCommsTab store={store} />}
        {activeTab === 'settings' && <TeacherSettingsTab store={store} />}
      </main>

      {pendingJoinAction && (
        <JoinRequestActionModal
          query={pendingJoinAction}
          store={store}
          onClose={() => onClearPendingJoinAction?.()}
        />
      )}
    </div>
  );
}

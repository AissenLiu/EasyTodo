import PageShell from '@/components/PageShell';
import PomodoroPanel from '@/components/PomodoroPanel';

export default function PomodoroPage() {
  return (
    <PageShell
      title="专注计时"
      description="使用番茄工作法安排专注与休息，保持稳定节奏。"
    >
      <PomodoroPanel />
    </PageShell>
  );
}

import PageShell from '@/components/PageShell';
import CountdownManager from '@/components/CountdownManager';

export default function CountdownsPage() {
  return (
    <PageShell
      title="倒计时"
      description="管理里程碑和周期节点，持续跟踪下一次到期时间。"
      fill
    >
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <CountdownManager />
      </div>
    </PageShell>
  );
}

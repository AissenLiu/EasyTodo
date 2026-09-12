import PageShell from '@/components/PageShell';
import MemoWorkspace from '@/components/MemoWorkspace';

export default function MemosPage() {
  return (
    <PageShell
      title="备忘录"
      description="记录临时想法、会议纪要和长期备忘，统一集中管理。"
      fill
    >
      <MemoWorkspace />
    </PageShell>
  );
}

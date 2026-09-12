import PageShell from '@/components/PageShell';
import ClipboardHistory from '@/components/ClipboardHistory';

export default function ClipboardPage() {
  return (
    <PageShell
      title="剪切板"
      description="自动记录复制历史，支持搜索、回填复制、删除和清空。"
      fill
    >
      <ClipboardHistory />
    </PageShell>
  );
}

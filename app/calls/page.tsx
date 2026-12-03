import BottomNav from "@/app/components/BottomNav";

export default function CallsPage() {
  return <main className="workspace-page with-bottom-nav">
    <header className="workspace-header"><a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a><a className="workspace-link" href="/profile">Мой профиль</a></header>
    <div className="workspace-content"><section className="workspace-card empty-feature-page"><p className="eyebrow">CENTRO</p><h1>Звонки</h1><p>Здесь появится история звонков. Пока в CENTRO нет активных звонков.</p><span className="coming-soon-badge">Звонки подключим следующим этапом</span></section></div>
    <BottomNav />
  </main>;
}

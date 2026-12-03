import BottomNav from "@/app/components/BottomNav";

export default function ChatsPage() {
  return <main className="workspace-page with-bottom-nav">
    <header className="workspace-header"><a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a><a className="workspace-link" href="/profile">Мой профиль</a></header>
    <div className="workspace-content"><section className="workspace-card empty-feature-page"><p className="eyebrow">CENTRO</p><h1>Чаты</h1><p>Здесь будут ваши личные и групповые беседы.</p><span className="coming-soon-badge">Чаты подключим следующим этапом</span></section></div>
    <BottomNav />
  </main>;
}

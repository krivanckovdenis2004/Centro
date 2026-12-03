"use client";

import { usePathname } from "next/navigation";

const items = [
  { href: "/profile", label: "Профиль", icon: "◉" },
  { href: "/chats", label: "Чаты", icon: "▤" },
  { href: "/calls", label: "Звонки", icon: "◷" },
];

export default function BottomNav() {
  const pathname = usePathname();
  return <nav className="bottom-app-nav" aria-label="Основная навигация">
    {items.map((item) => <a key={item.href} href={item.href} className={"bottom-nav-item" + (pathname === item.href ? " active" : "")}>
      <span aria-hidden="true">{item.icon}</span><small>{item.label}</small>
    </a>)}
    <a className="bottom-call-button" href="/calls?start=1" aria-label="Начать звонок"><span aria-hidden="true">☎</span><small>Позвонить</small></a>
  </nav>;
}

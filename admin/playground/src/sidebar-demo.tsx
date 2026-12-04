import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Home, Inbox, Folder, Users, Settings } from 'lucide-react';
import { Sidebar, SidebarTrigger, type SidebarSection } from './components/ui/sidebar';

const sections: SidebarSection[] = [
  { items: [{ id: 'home', label: 'Home', icon: <Home /> }, { id: 'inbox', label: 'Inbox', icon: <Inbox />, badge: 4 }] },
  { title: 'Workspace', items: [{ id: 'projects', label: 'Projects', icon: <Folder />, children: [{ id: 'projects-active', label: 'Active', badge: 12 }, { id: 'projects-archived', label: 'Archived' }] }, { id: 'team', label: 'Team', icon: <Users /> }, { id: 'settings', label: 'Settings', icon: <Settings /> }] },
];
function Demo() {
  const [active, setActive] = useState('home');
  const [mobileOpen, setMobileOpen] = useState(false);
  return <div className="flex h-[340px] w-full max-w-xl mx-auto overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900">
    <Sidebar sections={sections} activeId={active} onActiveChange={setActive} header={<div className="flex items-center gap-2.5"><div className="grid size-6 shrink-0 place-items-center rounded-md bg-neutral-900 text-xs font-semibold text-white">e</div><span className="text-sm font-medium">easyui</span></div>} mobileOpen={mobileOpen} onMobileOpenChange={setMobileOpen} />
    <div className="flex flex-1 flex-col items-start gap-3 p-4"><SidebarTrigger onClick={() => setMobileOpen(true)} /><p className="text-xs text-neutral-500">Press <kbd className="rounded border border-neutral-200 px-1 text-[10px]">⌘B</kbd> to collapse — or shrink the window for the mobile drawer.</p></div>
  </div>;
}
createRoot(document.getElementById('sidebar-demo')!).render(<Demo />);

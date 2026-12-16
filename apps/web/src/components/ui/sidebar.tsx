import type { ReactNode } from 'react';
import { Modal } from './dialog';

export function Sidebar({
  children,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return (
    <>
      <aside className="sidebar" aria-label="QueueFlow navigation">
        {children}
      </aside>
      <Modal
        variant="drawer"
        open={open}
        onOpenChange={onOpenChange}
        title="Navigation"
        description="Find your way around QueueFlow."
        closeLabel="Close navigation"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="mobile-navigation">{children}</div>
      </Modal>
    </>
  );
}

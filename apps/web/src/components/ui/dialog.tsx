import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  variant = 'dialog',
  closeLabel = 'Close dialog',
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  variant?: 'dialog' | 'drawer' | 'sheet';
  closeLabel?: string;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className={`modal modal-${variant}`} onCloseAutoFocus={onCloseAutoFocus}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description || 'Review the details below.'}</Dialog.Description>
          <Dialog.Close className="modal-close" aria-label={closeLabel}>
            <X size={20} />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

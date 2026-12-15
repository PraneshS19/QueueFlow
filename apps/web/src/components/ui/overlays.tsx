import { useId, type ComponentProps, type ReactNode } from 'react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import * as Tip from '@radix-ui/react-tooltip';
import * as Alert from '@radix-ui/react-alert-dialog';
import { Button } from './button';
import { Modal } from './dialog';
export function DropdownMenu({
  trigger,
  items,
}: {
  trigger: ReactNode;
  items: { label: string; onSelect: () => void; disabled?: boolean }[];
}) {
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>{trigger}</Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className="dropdown-content" sideOffset={8} align="end">
          {items.map((item) => (
            <Dropdown.Item
              key={item.label}
              className="dropdown-item"
              disabled={item.disabled}
              onSelect={item.onSelect}
            >
              {item.label}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tip.Provider delayDuration={200}>
      <Tip.Root>
        <Tip.Trigger asChild>{children}</Tip.Trigger>
        <Tip.Portal>
          <Tip.Content className="tooltip-content" sideOffset={7}>
            {label}
            <Tip.Arrow />
          </Tip.Content>
        </Tip.Portal>
      </Tip.Root>
    </Tip.Provider>
  );
}
export function Popover({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <>
      <Button variant="secondary" popoverTarget={id}>
        {label}
      </Button>
      <div id={id} popover="auto" role="dialog" aria-label={label} className="native-popover">
        {children}
        <Button variant="ghost" popoverTarget={id} popoverTargetAction="hide">
          Close
        </Button>
      </div>
    </>
  );
}
type ModalProps = ComponentProps<typeof Modal>;
export function Drawer(props: ModalProps) {
  return <Modal {...props} variant="drawer" />;
}
export function Sheet(props: ModalProps) {
  return <Modal {...props} variant="sheet" />;
}
export function AlertDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  onConfirm: () => void;
}) {
  return (
    <Alert.Root open={open} onOpenChange={onOpenChange}>
      <Alert.Portal>
        <Alert.Overlay className="modal-overlay" />
        <Alert.Content className="modal">
          <Alert.Title>{title}</Alert.Title>
          <Alert.Description>{description}</Alert.Description>
          <div className="modal-actions">
            <Alert.Cancel asChild>
              <Button variant="secondary">Go back</Button>
            </Alert.Cancel>
            <Alert.Action asChild>
              <Button variant="destructive" onClick={onConfirm}>
                Confirm action
              </Button>
            </Alert.Action>
          </div>
        </Alert.Content>
      </Alert.Portal>
    </Alert.Root>
  );
}

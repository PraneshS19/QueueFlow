import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Modal } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
export function CommandMenu({ items }: { items: { label: string; path: string }[] }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(0);
  const navigate = useNavigate();
  const id = useId();
  const filtered = items.filter((item) => item.label.toLowerCase().includes(search.toLowerCase()));
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const choose = (path: string) => {
    setOpen(false);
    navigate(path);
  };
  return (
    <>
      <Button
        variant="ghost"
        className="command-trigger"
        aria-label="Quick navigation, Ctrl K"
        onClick={() => setOpen(true)}
      >
        <Search size={15} />
        <kbd>Ctrl K</kbd>
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Find your next stop"
        description="Search pages. Use the arrow keys and Enter to navigate."
      >
        <input
          aria-label="Find a page"
          role="combobox"
          aria-expanded={open}
          aria-controls={id}
          aria-activedescendant={filtered[selected] ? `${id}-${selected}` : undefined}
          value={search}
          placeholder="Search QueueFlow…"
          onChange={(event) => {
            setSearch(event.target.value);
            setSelected(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setSelected(
                (value) =>
                  (value + (event.key === 'ArrowDown' ? 1 : -1) + Math.max(1, filtered.length)) %
                  Math.max(1, filtered.length),
              );
            }
            if (event.key === 'Enter' && filtered[selected]) {
              event.preventDefault();
              choose(filtered[selected].path);
            }
          }}
        />
        <div id={id} role="listbox" aria-label="Pages" className="command-options">
          {filtered.map((item, index) => (
            <button
              id={`${id}-${index}`}
              key={item.path}
              role="option"
              aria-selected={selected === index}
              tabIndex={-1}
              onClick={() => choose(item.path)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {!filtered.length && <p>No matching pages. Try another name.</p>}
      </Modal>
    </>
  );
}

import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import { PageHeading, Badge } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import {
  Checkbox,
  Input,
  Select,
  RadioGroup,
  Switch,
  Calendar,
  DateRangePicker,
  Surface,
} from '@/components/ui/forms';
import {
  AlertDialog,
  Drawer,
  Sheet,
  DropdownMenu,
  Tooltip,
  Popover,
} from '@/components/ui/overlays';
import {
  Avatar,
  DataTable,
  Pagination,
  Progress,
  Skeleton,
  Tabs,
  Toast,
} from '@/components/ui/data';
export function DesignSystem() {
  const [tab, setTab] = useState('surfaces');
  const [radio, setRadio] = useState('calm');
  const [checked, setChecked] = useState(false);
  const [date, setDate] = useState('2026-12-15');
  const [range, setRange] = useState({ from: '2026-12-01', to: '2026-12-15' });
  const [overlay, setOverlay] = useState('');
  const [toast, setToast] = useState('');
  const [page, setPage] = useState(1);
  return (
    <>
      <PageHeading
        eyebrow="INTERNAL DEVELOPMENT PREVIEW"
        title="The building blocks of a calmer day."
        description="Interactive component states for visual review. These controls only change this preview."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          {
            id: 'surfaces',
            label: 'Surfaces & actions',
            content: (
              <>
                <div className="management-grid">
                  {(['raised', 'inset', 'flat', 'selected', 'elevated'] as const).map((variant) => (
                    <Surface variant={variant} key={variant}>
                      <h2>{variant}</h2>
                      <p>A clear surface, with depth used carefully.</p>
                    </Surface>
                  ))}
                </div>
                <section className="panel">
                  <h2>Actions & feedback</h2>
                  <div className="preview-actions">
                    {(['default', 'secondary', 'ghost', 'destructive'] as const).map((variant) => (
                      <Button
                        variant={variant}
                        key={variant}
                        onClick={() => setToast(`${variant} action pressed.`)}
                      >
                        {variant}
                      </Button>
                    ))}
                    <Button disabled>Disabled action</Button>
                    <Tooltip label="A little contextual guidance">
                      <Button variant="secondary" size="icon" aria-label="Preview help">
                        <CircleHelp size={18} />
                      </Button>
                    </Tooltip>
                    <Badge tone="live">Available</Badge>
                    <Badge tone="peach">Waiting</Badge>
                    <Badge tone="lavender">Selected</Badge>
                    <Avatar name="Alex Morgan" />
                  </div>
                  <Progress value={60} label="Example queue progress" />
                  <Skeleton />
                </section>
              </>
            ),
          },
          {
            id: 'forms',
            label: 'Forms & selection',
            content: (
              <section className="panel">
                <label htmlFor="preview-name">Service name</label>
                <Input id="preview-name" placeholder="Admissions" />
                <label htmlFor="preview-service">Service</label>
                <Select id="preview-service">
                  <option>Admissions</option>
                  <option>Fee payments</option>
                </Select>
                <Checkbox
                  label="Send a preview confirmation"
                  checked={checked}
                  onChange={(event) => setChecked(event.target.checked)}
                />
                <Switch
                  label="Preview live updates"
                  checked={checked}
                  onChange={(event) => setChecked(event.target.checked)}
                />
                <RadioGroup
                  label="Tone of the experience"
                  value={radio}
                  onChange={setRadio}
                  options={[
                    { value: 'calm', label: 'Calm' },
                    { value: 'focused', label: 'Focused' },
                  ]}
                />
                <Calendar label="Calendar date" value={date} onChange={setDate} />
                <DateRangePicker value={range} onChange={setRange} />
                <p>
                  Selected: {date} · Range {range.from} to {range.to}
                </p>
              </section>
            ),
          },
          {
            id: 'overlays',
            label: 'Overlays & navigation',
            content: (
              <section className="panel">
                <h2>A little context, when you need it.</h2>
                <div className="preview-actions">
                  {['dialog', 'alert', 'drawer', 'sheet'].map((value) => (
                    <Button key={value} variant="secondary" onClick={() => setOverlay(value)}>
                      Open {value}
                    </Button>
                  ))}
                  <DropdownMenu
                    trigger={<Button variant="secondary">Open dropdown</Button>}
                    items={[
                      {
                        label: 'Confirm preview selection',
                        onSelect: () => setToast('Selection confirmed.'),
                      },
                    ]}
                  />
                  <Popover label="Open popover">
                    <h3>Your place is saved.</h3>
                    <p>Context without losing your flow.</p>
                  </Popover>
                </div>
                <p className="small-note">
                  Use the header command menu or Ctrl K to navigate. Mobile sidebar becomes a
                  drawer.
                </p>
              </section>
            ),
          },
          {
            id: 'data',
            label: 'Tables & empty states',
            content: (
              <section className="panel">
                <DataTable
                  label="Preview service records"
                  rows={[
                    { id: 'A', name: 'Admissions', status: 'Available' },
                    { id: 'F', name: 'Fee payments', status: 'Paused' },
                  ]}
                  rowKey={(row) => row.id}
                  columns={[
                    { label: 'Service', render: (row) => row.name },
                    { label: 'Status', render: (row) => <Badge>{row.status}</Badge> },
                  ]}
                />
                <Pagination page={page} pages={3} onChange={setPage} />
              </section>
            ),
          },
        ]}
      />
      <Modal
        open={overlay === 'dialog'}
        onOpenChange={() => setOverlay('')}
        title="A thoughtful dialog"
        description="Keyboard focus stays here until the dialog closes."
      >
        <Button onClick={() => setOverlay('')}>Return to preview</Button>
      </Modal>
      <AlertDialog
        open={overlay === 'alert'}
        onOpenChange={() => setOverlay('')}
        title="Confirm the preview action?"
        description="This example changes no operational records."
        onConfirm={() => setToast('Preview confirmed.')}
      />
      <Drawer
        open={overlay === 'drawer'}
        onOpenChange={() => setOverlay('')}
        title="Navigation drawer"
        description="A focused mobile navigation surface."
      >
        <Button onClick={() => setOverlay('')}>Close drawer</Button>
      </Drawer>
      <Sheet
        open={overlay === 'sheet'}
        onOpenChange={() => setOverlay('')}
        title="Detail sheet"
        description="Supporting details without leaving the page."
      >
        <Button onClick={() => setOverlay('')}>Close sheet</Button>
      </Sheet>
      <Toast open={!!toast} onDismiss={() => setToast('')}>
        {toast}
      </Toast>
    </>
  );
}

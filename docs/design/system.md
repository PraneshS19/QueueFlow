# QueueFlow design system

Refinement standard: secondary labels use at least 12px in the main interface, navigation uses 13px, and mobile form inputs use 16px. Raised surfaces use restrained dual shadows; selected and primary states remain distinct. Long labels wrap, tables scroll within panels, and short desktop sidebars remain scrollable. Ticket progress shows lifecycle stages rather than a percentage. Heatmap labels use primary ink to preserve contrast at higher density. See the [responsive audit](audit/README.md).

The brand mark is an original perforated ticket with a small lime flow stroke. The same SVG is used for favicon and wordmark. Product voice is calm, practical and reassuring.

CSS variables define background, surface, ink, muted, border, primary, lavender, peach, lime and destructive roles. Soft shadows never carry meaning alone. Every interactive element has a label, visible focus and a 44px minimum target. Primary purple is darkened from the suggested palette for white text contrast. Dark ink is used on all pastels. Status always combines words with colour or icons.

Reusable primitives: shadcn-style CVA/Slot Button, Radix Dialog, badges, headings, error/loading/empty feedback. Domain compositions: service selection, ticket, progress, counter control, queue table, chart, QR panel and prediction insight. CSS classes supply raised, inset, flat, selected and destructive variants. Native form controls retain keyboard semantics. Design preview is served only in Vite development mode at /design-system.

Use 12px input, 14px button, 20px card, 28px feature-panel radii. Plus Jakarta Sans is bundled locally and uses tabular numerals on data. A responsive sidebar becomes a modal drawer on small screens. Chart height is fixed within responsive containers to avoid layout collapse.

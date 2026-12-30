import { type Editor, useEditorState } from '@tiptap/react'
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  type LucideIcon,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react'

const MOD = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl+'

export function Toolbar({ editor }: { editor: Editor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: ([1, 2, 3] as const).find((level) => editor.isActive('heading', { level })) ?? 0,
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      strike: editor.isActive('strike'),
      bullets: editor.isActive('bulletList'),
      numbers: editor.isActive('orderedList'),
      quote: editor.isActive('blockquote'),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  })
  const run = () => editor.chain().focus()

  function setStyle(value: string) {
    const level = Number(value)
    if (level === 0) run().setParagraph().run()
    else run().setHeading({ level: level as 1 | 2 | 3 }).run()
  }

  function button(
    label: string,
    Icon: LucideIcon,
    onClick: () => void,
    pressed?: boolean,
    disabled = false,
  ) {
    return (
      <button
        type="button"
        className="tool"
        title={label}
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        // Keeps the text selection when the button is clicked.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
      >
        <Icon size={18} />
      </button>
    )
  }

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {button(`Undo (${MOD}Z)`, Undo2, () => run().undo().run(), undefined, !active.canUndo)}
      {button(`Redo (${MOD}Y)`, Redo2, () => run().redo().run(), undefined, !active.canRedo)}
      <span className="divider" />
      <select
        aria-label="Text style"
        value={active.heading}
        onChange={(event) => setStyle(event.target.value)}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      <span className="divider" />
      {button(`Bold (${MOD}B)`, Bold, () => run().toggleBold().run(), active.bold)}
      {button(`Italic (${MOD}I)`, Italic, () => run().toggleItalic().run(), active.italic)}
      {button(`Underline (${MOD}U)`, Underline, () => run().toggleUnderline().run(), active.underline)}
      {button('Strikethrough', Strikethrough, () => run().toggleStrike().run(), active.strike)}
      <span className="divider" />
      {button('Bulleted list', List, () => run().toggleBulletList().run(), active.bullets)}
      {button('Numbered list', ListOrdered, () => run().toggleOrderedList().run(), active.numbers)}
      {button('Quote', Quote, () => run().toggleBlockquote().run(), active.quote)}
    </div>
  )
}

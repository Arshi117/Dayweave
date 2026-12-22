// DW-010: a click on blank space of the card's back face flips it back to the
// front. "Blank" means no control, popover, hint or expandable list sits
// between the click target and the back face.
export interface PressNode {
  tagName: string
  role?: string | null
  className?: string
  editable?: boolean
}

const CONTROL_TAGS = new Set([
  'A',
  'BUTTON',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'LABEL',
  'SUMMARY',
  'DETAILS',
  'FORM',
  'DIALOG'
])
const CONTROL_ROLES = new Set([
  'button',
  'link',
  'switch',
  'checkbox',
  'radio',
  'radiogroup',
  'dialog',
  'menu',
  'menuitem',
  'listbox',
  'option',
  'textbox',
  'slider',
  'tab',
  'alert',
  'progressbar'
])
const CONTROL_CLASSES = ['focus-more', 'first-use-hint', 'focus-error', 'dimension-grip']

/** `chain` runs from the click target up to, not including, the back face. */
export function isBlankPress(chain: PressNode[], selectionEmpty = true): boolean {
  if (!selectionEmpty) return false // finishing a text selection is not a flip
  return !chain.some(
    node =>
      CONTROL_TAGS.has(node.tagName.toUpperCase()) ||
      node.editable ||
      (node.role != null && CONTROL_ROLES.has(node.role)) ||
      CONTROL_CLASSES.some(name => (' ' + (node.className || '') + ' ').includes(' ' + name + ' '))
  )
}

// Keep departing grid items in place while their siblings move to new positions.
export function freezeLeave(element: Element) {
  const el = element as HTMLElement
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = el
  Object.assign(el.style, { left: `${offsetLeft}px`, top: `${offsetTop}px`, width: `${offsetWidth}px`, height: `${offsetHeight}px` })
}
export function clearLeave(element: Element) {
  const el = element as HTMLElement
  for (const property of ['left', 'top', 'width', 'height']) el.style.removeProperty(property)
}

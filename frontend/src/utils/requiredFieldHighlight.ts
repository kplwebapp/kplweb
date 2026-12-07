/**
 * Site-wide: when a form is submitted with required fields left empty, outline them,
 * keep a usable validation message, and move focus to the first invalid field.
 */
const SHOW_INVALID = 'data-show-invalid'

export function installRequiredFieldHighlight() {
  let focusedThisAttempt = false

  document.addEventListener(
    'invalid',
    (event) => {
      const field = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      const form = field.form
      if (!form) return

      // Keep the browser's validation message text for AT; suppress only the native bubble chrome
      // when we already focus + style the field (still call setCustomValidity('') to clear prior custom).
      event.preventDefault()
      form.setAttribute(SHOW_INVALID, '')

      if (!field.getAttribute('aria-invalid')) field.setAttribute('aria-invalid', 'true')

      const message = field.validationMessage || 'Please complete this field.'
      let hint = form.querySelector<HTMLElement>(`[data-invalid-for="${CSS.escape(field.id || field.name)}"]`)
      if (!hint && (field.id || field.name)) {
        hint = document.createElement('div')
        hint.className = 'field-error kpl-native-invalid'
        hint.setAttribute('data-invalid-for', field.id || field.name)
        hint.id = `${field.id || field.name}-error`
        field.insertAdjacentElement('afterend', hint)
        const describedBy = field.getAttribute('aria-describedby')
        field.setAttribute('aria-describedby', describedBy ? `${describedBy} ${hint.id}` : hint.id)
      }
      if (hint) hint.textContent = message

      if (focusedThisAttempt) return
      focusedThisAttempt = true
      setTimeout(() => {
        focusedThisAttempt = false
      })
      field.scrollIntoView({ block: 'center' })
      field.focus({ preventScroll: true })
    },
    true,
  )

  document.addEventListener(
    'input',
    (event) => {
      const field = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      if (!(field instanceof HTMLElement) || !('validity' in field)) return
      if (field.validity.valid) {
        field.removeAttribute('aria-invalid')
        const key = field.id || field.name
        if (!key) return
        const hint = field.form?.querySelector(`[data-invalid-for="${CSS.escape(key)}"]`)
        hint?.remove()
      }
    },
    true,
  )

  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target as HTMLFormElement
      form.removeAttribute(SHOW_INVALID)
      form.querySelectorAll('.kpl-native-invalid').forEach((node) => node.remove())
    },
    true,
  )
}

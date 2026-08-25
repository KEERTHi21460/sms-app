export function getPasswordStrength(password) {
  if (!password) return { label: '', className: '' }

  let score = 0
  if (password.length >= 8) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  if (score <= 1) return { label: 'Weak password', className: 'password-strength-weak' }
  if (score <= 2) return { label: 'Medium password', className: 'password-strength-medium' }
  return { label: 'Strong password', className: 'password-strength-strong' }
}

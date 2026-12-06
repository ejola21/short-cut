export function canReleaseCli(enabled: boolean, confirmations: string) {
  if (!enabled) return false
  return ['Anthropic', 'OpenAI'].every((company) => confirmations.split(/\r?\n/u).some((row) => {
    const [empty, name, date, status, proof] = row.split('|').map((part) => part.trim())
    if (empty !== '' || name !== company || status !== '확인' || !date || !/^\d{4}-\d{2}-\d{2}$/u.test(date) ||
        !proof || !/^https:\/\/[^\s]+$/u.test(proof)) return false
    const parsed = new Date(date)
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
  }))
}

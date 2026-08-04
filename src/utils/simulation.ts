import type { SimulationFormData } from '../data/simulation'
import { parseCurrency } from './currency'

export function calcMonthlySavings(data: SimulationFormData) {
  return (
    parseCurrency(data.income) -
    parseCurrency(data.expenses) -
    parseCurrency(data.debts)
  )
}

export function calcNeededMonthlySavings(data: SimulationFormData) {
  const goalAmount = parseCurrency(data.goalAmount)
  const deadline = parseInt(data.goalDeadline, 10) || 1
  return goalAmount / deadline
}

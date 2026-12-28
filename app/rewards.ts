// Límites compartidos por la web, los invitados y el servidor.
export const DAILY = 60
export const PER_ROUND = 12
export const STEP = 100
export function rewardDay() {
  return new Date(Date.now()-5*3600000).toISOString().slice(0,10)
}
export function payout(score:number, today=0) {
  return Math.max(0,Math.min(PER_ROUND, DAILY-today, Math.floor(score/STEP)))
}

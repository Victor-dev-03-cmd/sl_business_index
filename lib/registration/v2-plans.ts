export const PLANS = [
  { id: 'Basic', monthly: 0, additional: 0 },
  { id: 'Plus', monthly: 3500, additional: 3 },
  { id: 'Pro', monthly: 12500, additional: null },
] as const;
export type PlanId = typeof PLANS[number]['id'];
export function quote(plan: PlanId, annual: boolean, additional: number) {
  if (!Number.isSafeInteger(additional) || additional < 0) throw new RangeError('Invalid branch count');
  const p = PLANS.find(x => x.id === plan);
  if (!p) throw new RangeError('Invalid plan');
  return { price: p.monthly * (annual ? 12 : 1), locations: additional + 1,
    allowed: p.additional === null || additional <= p.additional,
    recommended: additional === 0 ? 'Basic' : additional <= 3 ? 'Plus' : 'Pro' };
}

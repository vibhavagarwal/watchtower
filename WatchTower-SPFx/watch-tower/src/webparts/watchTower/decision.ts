export interface Decision {
  Id: number;
  Title: string;
  DecisionMonth: string;
}

export function currentDecision(id: number, tentative: string, approvals: Decision[], unlocks: Decision[]): { approved: boolean; month: string; key: string } {
  let approved = false;
  let month = tentative;
  let key = id + '-initial';
  for (let step = 0; step <= approvals.length + unlocks.length; step++) {
    const events = approved ? unlocks : approvals;
    const event = events.find(row => row.Title === key);
    if (!event) return { approved, month, key };
    month = event.DecisionMonth;
    approved = !approved;
    key = id + (approved ? '-approval-' : '-unlock-') + event.Id;
  }
  throw new Error('Invalid approval history');
}

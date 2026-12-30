import { strict as assert } from 'node:assert';
import { currentDecision } from '../watch-tower/src/webparts/watchTower/decision.ts';
const approvals = [{Id:1, Title:'7-initial', DecisionMonth:'2027-01'}];
const resets = [{Id:2, Title:'7-approval-1', DecisionMonth:'2027-03'}];
assert.equal(currentDecision(7,'2027-02',[],[]).approved,false);
assert.equal(currentDecision(7,'2027-04',approvals,[]).month,'2027-01');
assert.equal(currentDecision(8,'2027-04',approvals,[]).approved,false);
assert.deepEqual(currentDecision(7,'',approvals,resets),{approved:false,month:'2027-03',key:'7-unlock-2'});
approvals.push({Id:3,Title:'7-unlock-2',DecisionMonth:'2027-05'});
assert.equal(currentDecision(7,'',approvals,resets).month,'2027-05');


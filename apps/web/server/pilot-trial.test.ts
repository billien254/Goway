import assert from 'node:assert/strict';
import test from 'node:test';
import { eatInstant, parseTrial, trialScope } from './pilot-trial.ts';
const ready = {scope:'personal',status:'ready',started_at:null,expires_at:null,trial_active:false,auto_renews:false,charges:false};
const active = {...ready,status:'active',trial_active:true,started_at:'2027-01-31T06:00:00.123456+00:00',expires_at:'2027-02-28T06:00:00.123456+00:00'};
test('trial display converts the server instant to EAT preserving subsecond precision',()=>{
  assert.equal(eatInstant(active.started_at),'2027-01-31 09:00:00.123456 EAT');
  assert.equal(eatInstant(active.expires_at),'2027-02-28 09:00:00.123456 EAT');
  assert.equal(eatInstant('2026-12-19T23:55:00+03:00'),'2026-12-19 23:55:00 EAT');
  assert.equal(eatInstant('2027-02-30T06:00:00Z'),null);
  assert.equal(eatInstant('2027-02-28T06:00:00'),null);
});
test('trial status rejects mismatched scope, dates, billing claims and malformed provider responses',()=>{
  assert.deepEqual(parseTrial(ready,'personal'),ready);
  assert.deepEqual(parseTrial(active,'personal'),active);
  for(const bad of [null,{}, {...ready,scope:'organization'}, {...ready,charges:true}, {...ready,auto_renews:true},
    {...ready,status:'active'}, {...active,trial_active:false}, {...active,expires_at:null},
    {...active,expires_at:active.started_at}, {...ready,status:'nonsense'}, {...ready,started_at:active.started_at}]) {
    assert.equal(parseTrial(bad,'personal'),null);
  }
  assert.ok(parseTrial({...active,status:'expired',trial_active:false},'personal'));
  assert.ok(parseTrial({...active,status:'ineligible',trial_active:false},'personal'));
  assert.ok(parseTrial({...active,status:'unavailable',trial_active:false},'personal'));
});
test('trial target is exactly personal without organization or a valid organization UUID',()=>{
  const form = new FormData(); form.set('scope','personal');
  assert.deepEqual(trialScope(form),{scope:'personal',organization:null});
  form.set('organizationId','83bc0d09-6f84-40b2-b9aa-104b5fe3a680');
  assert.equal(trialScope(form),null);
  form.set('scope','organization');
  assert.deepEqual(trialScope(form),{scope:'organization',organization:'83bc0d09-6f84-40b2-b9aa-104b5fe3a680'});
  form.append('organizationId','83bc0d09-6f84-40b2-b9aa-104b5fe3a680');
  assert.equal(trialScope(form),null);
  form.set('organizationId','invalid');
  assert.equal(trialScope(form),null);
});

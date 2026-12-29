/* eslint-disable @typescript-eslint/no-require-imports, @next/next/no-assign-module-variable */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { NextRequest } = require('next/server');
const root = path.resolve(__dirname, '../..');
function load(file, mocks, env = {}) {
  const output = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(output, { exports: module.exports, module, require: name => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (['crypto', 'stripe', 'next/server'].includes(name)) return require(name);
    throw new Error(`Unmocked dependency: ${name}`);
  }, process: { env }, URL, URLSearchParams, Date, console, Buffer });
  return module.exports;
}
const env = { STRIPE_CONNECT_SECRET_KEY: 'sk_test_fixture', STRIPE_CONNECT_CLIENT_ID: 'ca_fixture', STRIPE_CONNECT_WEBHOOK_SECRET: 'whsec_fixture', STRIPE_CONNECT_MODE: 'test' };
const user = { tenantId: 'asso-a', userId: 'admin-a' };
const account = { id: 'acct_a', type: 'standard', controller: { losses: { payments: 'stripe' } }, charges_enabled: true, payouts_enabled: true };
function lib(db, stripe = {}, authUser = { id: 'admin-a', tenantId: 'asso-a', role: 'admin', status: 'active' }, tenant = { tenantId: 'asso-a', isReadOnly: false }, extraEnv = {}) {
  return load('lib/stripe-connect.ts', {
    stripe: class { constructor(key) { this.key = key; Object.assign(this, stripe); } },
    '@/lib/db': { prisma: { ...db, user: { findUnique: async () => authUser } } },
    '@/lib/secret-store': { decryptSecret: s => s },
    'next-auth': { getServerSession: async () => ({ user: { id: 'admin-a' } }) },
    '@/lib/auth': { authOptions: {} }, '@/lib/tenant': { requireTenant: async () => tenant },
    '@/lib/public-url': { getPublicBaseUrl: () => 'https://www.trouma-pro.fr' },
  }, { ...env, ...extraEnv });
}
test('only the active administrator of the current association can connect', async () => {
  for (const [role, status, tenantId, readOnly] of [['member','active','asso-a',false], ['admin','suspended','asso-a',false], ['superadmin','active','asso-b',false], ['admin','active','asso-a',true]]) {
    const result = await lib({}, {}, { role, status, tenantId }, { tenantId: 'asso-a', isReadOnly: readOnly }).requirePaymentAdmin();
    assert.equal(result.status, 403);
  }
  assert.equal((await lib({}).requirePaymentAdmin()).tenantId, 'asso-a');
});
test('checkout uses a direct charge on the association account, with no commission', async () => {
  const ctx = await lib({ settings: { findMany: async () => [{ key: 'stripe_enabled', value: 'true' }] }, stripeConnection: { findUnique: async () => ({ accountId: 'acct_a', status: 'connected', livemode: false }) } }, { accounts: { retrieve: async id => { assert.equal(id, 'acct_a'); return account; } } }).stripePaymentContext('asso-a');
  assert.equal(ctx.options.stripeAccount, 'acct_a');
  assert.equal(Object.keys(ctx.options).length, 1);
});
test('revocation, wrong mode, incomplete account and platform loss liability block checkout', async () => {
  for (const [status, live, acct] of [['disconnected',false,account], ['connected',true,account], ['connected',false,{...account,charges_enabled:false}], ['connected',false,{...account,controller:{losses:{payments:'application'}}}]]) {
    await assert.rejects(lib({ settings: { findMany: async () => [{ key: 'stripe_enabled', value: 'true' }, { key: 'stripe_secret_key', value: 'legacy-key' }] }, stripeConnection: { findUnique: async () => ({ accountId:'acct_a',status,livemode:live }) } }, { accounts: { retrieve: async () => acct } }).stripePaymentContext('asso-a'));
  }
});
test('manual integrations continue using their own secret without a Connect account', async () => {
  const ctx = await lib({settings:{findMany:async()=>[{key:'stripe_enabled',value:'true'},{key:'stripe_secret_key',value:'legacy-key'}]},stripeConnection:{findUnique:async()=>null}}).stripePaymentContext('asso-a');
  assert.equal(ctx.stripe.key, 'legacy-key');
  assert.equal(ctx.options.stripeAccount, undefined);
});
function callback({ consumed = 1, cookie = 'nonce', existing = null, tokenMode = false, conflict = false } = {}) {
  let exchanges = 0, writes = 0;
  const db = { stripeOAuthState: { deleteMany: async ({where}) => { assert.equal(where.tenantId,'asso-a'); assert.equal(where.userId,'admin-a'); assert.ok(where.expiresAt.gt instanceof Date || where.expiresAt.gt.toISOString()); return {count:consumed}; } }, settings: { findUnique:async()=>null, upsert:async()=>{} }, stripeConnection: { findUnique:async()=>existing, upsert:async()=>{if(conflict)throw Error('unique account'); writes++;} }, $transaction:async fn=>fn(db) };
  const route = load('app/api/stripe/callback/route.ts', { '@/lib/db':{prisma:db}, '@/lib/secret-store':{decryptSecret:s=>s}, '@/lib/stripe-connect':{requirePaymentAdmin:async()=>user,connectOrigin:()=> 'https://www.trouma-pro.fr',acceptableAccount:()=>true,connectStripe:()=>({oauth:{token:async()=>{exchanges++;return {stripe_user_id:'acct_a',scope:'read_write',livemode:tokenMode};}},accounts:{retrieve:async()=>account}})} }, env);
  const req = new NextRequest('https://www.trouma-pro.fr/api/stripe/callback?state=nonce&code=fixture', {headers:{cookie:`stripe_connect_state=${cookie}`}});
  return { run:()=>route.GET(req), counts:()=>({exchanges,writes}) };
}
test('OAuth rejects wrong browser state and consumed/expired state before token exchange',async()=>{
  for(const args of [{cookie:'wrong'},{consumed:0}]) { const c=callback(args); const res=await c.run();assert.match(res.headers.get('location'),/stripe=invalid/);assert.equal(c.counts().exchanges,0); }
});
test('OAuth refuses account replacement and duplicate associations',async()=>{
  for(const args of [{existing:{accountId:'acct_other'}},{conflict:true}]) {const c=callback(args);assert.match((await c.run()).headers.get('location'),/stripe=error/);assert.equal(c.counts().writes,0);}
});
test('OAuth validates live/test mode and clears the state cookie on success',async()=>{
  const bad=callback({tokenMode:true});assert.match((await bad.run()).headers.get('location'),/stripe=mode/);assert.equal(bad.counts().writes,0);
  const good=callback();const res=await good.run();assert.match(res.headers.get('location'),/stripe=connected/);assert.match(res.headers.get('set-cookie'),/Max-Age=0/);assert.equal(good.counts().writes,1);
});
function events() {
  const saved=[];
  const {recordStripeEvent}=load('lib/stripe-events.ts',{'@/lib/db':{prisma:{gala:{findFirst:async({where})=>where.id==='gala-a'&&where.tenantId==='asso-a'?{id:'gala-a'}:null},lienPaiement:{findFirst:async({where})=>where.id==='link-a'&&where.tenantId==='asso-a'?{id:'link-a'}:null}}},'@/lib/gala-donations':{recordPaidGalaDonation:async v=>saved.push(v)},'@/lib/free-donations':{recordFreeDonation:async v=>saved.push(v)}});
  return { saved, recordStripeEvent };
}
const gift={id:'cs_a',payment_status:'paid',currency:'eur',amount_total:10000,payment_intent:'pi_a',metadata:{galaId:'gala-a',tenantId:'asso-a',montant:'9999'}};
const evt=obj=>({type:'checkout.session.completed',data:{object:obj}});
test('confirmed amount comes from Stripe, not client metadata',async()=>{const e=events();await e.recordStripeEvent(evt(gift),'asso-a');assert.equal(e.saved[0].montant,100);});
test('unpaid or wrong-currency sessions do not create donations',async()=>{const e=events();for(const v of [{...gift,payment_status:'unpaid'},{...gift,currency:'usd'}])await e.recordStripeEvent(evt(v),'asso-a');assert.equal(e.saved.length,0);});
test('both metadata and actual campaign ownership prevent cross-association writes',async()=>{const e=events();await assert.rejects(e.recordStripeEvent(evt(gift),'asso-b'));await assert.rejects(e.recordStripeEvent(evt({...gift,metadata:{galaId:'gala-other'}}),'asso-a'));assert.equal(e.saved.length,0);});
test('recurring invoice uses stable invoice reference and excludes first invoice',async()=>{
 const e=events();const invoice={id:'in_cycle',status:'paid',currency:'eur',amount_paid:2500,billing_reason:'subscription_cycle',parent:{subscription_details:{subscription:'sub_a',metadata:{freeDonation:'true',tenantId:'asso-a',paymentLinkId:'link-a',frequence:'mensuel'}}}};
 await e.recordStripeEvent({type:'invoice.payment_succeeded',data:{object:invoice}},'asso-a');
 assert.equal(e.saved[0].stripeSessionId,'in_cycle');assert.equal(e.saved[0].amount,25);
 await e.recordStripeEvent({type:'invoice.payment_succeeded',data:{object:{...invoice,billing_reason:'subscription_create'}}},'asso-a');assert.equal(e.saved.length,1);
});
test('Connect webhook validates signature and maps account to tenant rather than trusting metadata',async()=>{
 let saved=0;let lookup='';
 function route(valid,live=false) {return load('app/api/webhooks/stripe-connect/route.ts',{'@/lib/db':{prisma:{stripeConnection:{findUnique:async({where})=>{lookup=where.accountId;return {tenantId:'asso-a',livemode:false};}}}},'@/lib/stripe-connect':{connectStripe:()=>({webhooks:{constructEvent:()=>{if(!valid)throw Error('signature');return {...evt(gift),account:'acct_a',livemode:live};}}})},'@/lib/stripe-events':{recordStripeEvent:async(e,t)=>{assert.equal(t,'asso-a');saved++;}}},env);}
 const req=()=>new NextRequest('https://www.trouma-pro.fr/api/webhooks/stripe-connect',{method:'POST',body:'{}',headers:{'stripe-signature':'fixture'}});
 assert.equal((await route(false).POST(req())).status,400);assert.equal(saved,0);
 await route(true,true).POST(req());assert.equal(saved,0);
 await route(true).POST(req());assert.equal(saved,1);assert.equal(lookup,'acct_a');
});
test('connection start rejects cross-origin requests and stores a hashed, expiring nonce',async()=>{
 let stored; const origin='https://www.trouma-pro.fr';
 const {POST}=load('app/api/stripe/connect/route.ts',{'@/lib/db':{prisma:{stripeOAuthState:{upsert:async v=>{stored=v;}}}},'@/lib/stripe-connect':{requirePaymentAdmin:async()=>user,connectConfigured:()=>true,connectOrigin:()=>origin,sameOrigin:req=>req.headers.get('origin')===origin}},env);
 const rejected=await POST(new NextRequest(origin+'/api/stripe/connect',{method:'POST',headers:{origin:'https://evil.example'}}));assert.equal(rejected.status,403);assert.equal(stored,undefined);
 const res=await POST(new NextRequest(origin+'/api/stripe/connect',{method:'POST',headers:{origin}}));const url=new URL((await res.json()).url);
 assert.equal(url.origin,'https://connect.stripe.com');assert.equal(url.searchParams.get('scope'),'read_write');assert.equal(url.searchParams.get('redirect_uri'),origin+'/api/stripe/callback');
 const nonce=url.searchParams.get('state');assert.equal(stored.create.stateHash,require('crypto').createHash('sha256').update(nonce).digest('hex'));assert.equal(stored.create.tenantId,'asso-a');assert.match(res.headers.get('set-cookie'),/HttpOnly/);assert.match(res.headers.get('set-cookie'),/Secure/);assert.match(res.headers.get('set-cookie'),/SameSite=lax/);
});
test("un remboursement conserve son cumul et le reçu du bon espace",async()=>{
 let saved;
 const {recordStripeEvent}=load('lib/stripe-events.ts',{'@/lib/db':{prisma:{
 donLibre:{findFirst:async({where})=>where.tenantId==="demo"&&where.stripePaymentId==="pi_test"?{cerfaId:"c"}:null},
 paymentAlert:{upsert:async({create})=>{saved??=create},updateMany:async({where,data})=>{if(saved.cents<where.cents.lt)Object.assign(saved,data)}}}},
 '@/lib/gala-donations':{},'@/lib/free-donations':{}});
 for(const amount_refunded of [500,1000,500,1000])await recordStripeEvent({type:"charge.refunded",data:{object:{currency:"eur",amount_refunded,id:"ch1",payment_intent:"pi_test"}}},"demo");
 assert.equal(saved.cents,1000);assert.equal(saved.receiptId,"c");assert.equal(saved.tenantId,"demo");
});

test('payment links and galas require an enabled, usable account', () => {
  const values = { stripe_enabled: 'true' };
  const manual = { ...values, stripe_secret_key: 'legacy' };
  const connection = { status: 'connected', livemode: false, chargesEnabled: true, payoutsEnabled: true };
  const { stripeAvailable } = lib({});
  assert.equal(stripeAvailable(values, null), false);
  assert.equal(stripeAvailable(manual, null), true);
  assert.equal(stripeAvailable(values, connection), true);
  assert.equal(stripeAvailable({stripe_enabled:'false'}, connection), false);
  for (const change of [{status:'disconnected'}, {livemode:true}, {chargesEnabled:false}, {payoutsEnabled:false}]) {
    assert.equal(stripeAvailable(manual, {...connection, ...change}), false);
  }
  assert.equal(lib({}, {}, undefined, undefined, { STRIPE_CONNECT_WEBHOOK_SECRET: '' }).stripeAvailable(manual, connection), false);
});

test('one-off and recurring Checkout sessions target the association without platform fees', async () => {
  const link = { id:'link', tenantId:'asso-a', actif:true, donMensuelActif:true, donPonctuelActif:true, titre:'Collecte' };
  const sessions = [];
  const { POST } = load('app/api/don/[slug]/checkout/route.ts', {
    '@/lib/db': { prisma: { lienPaiement: { findUnique: async () => link } } },
    '@/lib/rate-limit': { requestIp:()=>'', checkRateLimit:()=>({allowed:true}) },
    '@/lib/public-url': { getPublicBaseUrl:()=> 'https://www.trouma-pro.fr' },
    '@/lib/stripe-connect': { stripePaymentContext:async id => {
      assert.equal(id,link.tenantId);
      return { options:{stripeAccount:'acct_a'}, stripe:{checkout:{sessions:{create:async (data,options)=>{
        assert.equal(options.stripeAccount,'acct_a');
        sessions.push(data);
        return {url:'https://checkout.stripe.com/example'};
      }}}} };
    } },
  });
  for (const frequence of ['ponctuel','mensuel']) {
    const body = { frequence, montant:12.34, email:'test@example.test', nom:'Test', prenom:'Marie', adresse:'1 rue Test', codePostal:'75001', ville:'Paris', pays:'France' };
    const res = await POST(new NextRequest('https://www.trouma-pro.fr/api/don/demo/checkout',{method:'POST',body:JSON.stringify(body)}),{params:{slug:'demo'}});
    assert.equal(res.status,200);
    const data = sessions.at(-1);
    assert.equal(data.mode,frequence === 'mensuel' ? 'subscription' : 'payment');
    assert.equal(data.metadata.tenantId,link.tenantId);
    assert.equal(data.line_items[0].price_data.unit_amount,1234);
    assert.equal(data.line_items[0].price_data.currency,'eur');
    assert.doesNotMatch(JSON.stringify(data),/application_fee|transfer_data/);
  }
});

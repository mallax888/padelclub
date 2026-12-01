import crypto from 'node:crypto'
const SECRET = 'test-secret-test-secret-test-secret-123456'
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
const sign = c => { const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64(c); return `${h}.${p}.${crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}` }
console.log(`ANON=${sign({ role: 'anon', iss: 'supabase', exp: 2000000000 })}\nSERVICE=${sign({ role: 'service_role', iss: 'supabase', exp: 2000000000 })}`)

flow({
  id: 'distributed-lock-fencing',
  title: 'Distributed lock with a lease and fencing tokens',
  category: 'Databases & replication',
  tags: ['SET NX PX', 'Lease / TTL', 'Safe release (compare-and-delete)', 'GC pause', 'Fencing token', 'Redlock debate'],
  summary: 'Two invoice workers must never write the same file at once. Each takes a lock in Redis with a TTL. Then worker 1 freezes in a long GC pause, its lease runs out, worker 2 takes the lock, and worker 1 wakes up still believing it holds it. Follows Martin Kleppmann\'s example: why a lease alone is not enough, and how a fencing token makes the storage reject the stale write.',
  requirements: {
    functional: ['Only one worker at a time may rewrite invoice-42.pdf.', 'A crashed worker must not hold the lock forever.', 'A worker may only release its own lock.'],
    nonFunctional: ['Correctness must not depend on timing: pauses and network delays can be arbitrarily long.', 'Lock operations take one round trip in the common case.']
  },
  grid: { cols: 4, rows: 3 },
  nodes: [
    { id: 'w1', label: 'Worker 1', sub: 'JVM, may pause', kind: 'worker', icon: 'cpu', x: 1, y: 0, desc: 'Renders invoices. Runs on a JVM, so a stop-the-world garbage collection can freeze it without warning.' },
    { id: 'w2', label: 'Worker 2', sub: 'same job, other host', kind: 'worker', icon: 'cpu', x: 1, y: 2, desc: 'A second copy of the same worker, for availability. It competes for the same lock.' },
    { id: 'lock', label: 'Redis', sub: 'lock:invoice-42 + counter', kind: 'cache', icon: 'lock', x: 0, y: 1, desc: 'Holds the lock key with a TTL (the lease). For fencing, an INCR counter hands out a number that grows every time the lock is granted.' },
    { id: 'store', label: 'Object storage', sub: 'checks tokens', kind: 'storage', icon: 'box', x: 3, y: 1, desc: 'Where invoice-42.pdf lives. With fencing, it remembers the highest token it has accepted for each object and rejects lower ones.' }
  ],
  pseudo: `
# acquire: one atomic command, unique value, expiry
def acquire(name, me):
    ok = redis.set("lock:" + name, me, nx=True, px=30000)
    if not ok: return None
    return redis.incr("fence:" + name)      # fencing token, always grows

# release: delete only if the value is still mine (Lua, atomic)
RELEASE = 'if redis.call("get",KEYS[1]) == ARGV[1] then return redis.call("del",KEYS[1]) else return 0 end'

def write_invoice(name, me):
    token = acquire(name, me)
    if token is None: return
    pdf = render(name)                      # a long GC pause can happen here
    storage.put(name, pdf, fence=token)     # storage rejects token < highest seen
    redis.eval(RELEASE, ["lock:" + name], [me])

# storage side
def put(name, data, fence):
    if fence < highest[name]: raise Rejected
    highest[name] = fence; save(name, data)`,
  steps: [
    {
      from: 'w1', to: 'lock', label: 'SET lock:invoice-42 w1-8f3a NX PX 30000 → OK', pc: ['def acquire', 'redis.set'],
      title: 'Worker 1 takes the lock with a 30-second lease',
      caption: 'One atomic command: set the key only if it does not exist (NX) and make it expire after 30,000 ms (PX). The value is a random string unique to this request.',
      text: ['The expiry is what stops a crashed worker from holding the lock forever. The random value is what later lets worker 1 delete only its own lock, never somebody else\'s.', 'Setting the key and its expiry in two commands (SETNX, then EXPIRE) would be wrong: a crash between them leaves a lock that never expires.'],
      payloadKind: 'Redis command',
      payload: { command: 'SET', key: 'lock:invoice-42', value: 'w1-8f3a', NX: true, PX: 30000, reply: 'OK' },
      failure: ['**SETNX, then EXPIRE in a second command:** if the worker crashes between the two, the key never expires and nobody can ever take the lock again.']
    },
    {
      from: 'w1', to: 'lock', label: 'INCR fence:invoice-42 → 33', pc: ['redis.incr'],
      title: 'Worker 1 gets fencing token 33',
      caption: 'Every time the lock is granted, a counter is incremented. Worker 1 now holds token 33 and will attach it to every write.',
      text: ['The token is the fix this flow is about. A lease says "you may write until 30 s from now"; the token says "you are the 33rd holder", and that ordering stays true however late a message arrives.', 'Here the counter sits in the same Redis for simplicity; Kleppmann suggests ZooKeeper\'s zxid or znode version, which come from a consensus log and survive failover.'],
      payloadKind: 'Redis command',
      payload: { command: 'INCR', key: 'fence:invoice-42', reply: 33 }
    },
    {
      from: 'w1', to: 'w1', label: 'stop-the-world GC: frozen 41 s', pc: ['pdf = render(name)'],
      title: 'Worker 1 freezes in a garbage-collection pause',
      caption: 'While rendering, the JVM stops every thread for a full GC. Worker 1 cannot run any code, including code that would check whether its lease is still valid.',
      text: ['Kleppmann notes stop-the-world pauses have been known to last for minutes, and that HBase once had exactly this bug. Swapping, a paused VM or a slow network can do the same.', 'Checking "is my lock still valid?" before writing does not help: the pause can happen between the check and the write.'],
      payloadKind: 'Event',
      payload: { worker: 'w1', event: 'full GC', paused_ms: 41000, lease_ms: 30000, holds_token: 33 }
    },
    {
      from: 'lock', to: 'lock', label: 't = 30 s: key expires', pc: ['px=30000'],
      title: 'The lease runs out',
      caption: 'Redis deletes lock:invoice-42 when its 30 seconds are up. As far as Redis knows, the lock is free. Worker 1 is still frozen and still thinks it owns it.',
      text: ['Redis is behaving correctly. The problem is that the two sides measure time separately, and one of them was not running.'],
      payloadKind: 'Event',
      payload: { key: 'lock:invoice-42', event: 'expired', at_s: 30 }
    },
    {
      from: 'w2', to: 'lock', label: 'SET … w2-c71e NX PX 30000 → OK; INCR → 34', pc: ['redis.set', 'redis.incr'],
      title: 'Worker 2 takes the lock and gets token 34',
      caption: 'Worker 2 tries the same SET NX, succeeds because the key is gone, and increments the counter: token 34.',
      text: ['There are now two workers that believe they hold the lock. Mutual exclusion is already lost; what remains is to stop the damage.'],
      payloadKind: 'Redis commands',
      payload: { set_reply: 'OK', value: 'w2-c71e', incr_reply: 34 }
    },
    {
      from: 'w2', to: 'store', label: 'PUT invoice-42.pdf fence=34 → 200', pc: ['storage.put', 'def put', 'highest[name] = fence'],
      title: 'Worker 2 writes with token 34',
      caption: 'The storage service sees token 34, higher than anything it has seen for this object, accepts the write and remembers 34.',
      text: ['The storage must take part: it keeps the highest token per object and checks every write against it. Without that, the token is just a number nobody looks at.'],
      payloadKind: 'HTTP request',
      payload: { method: 'PUT', path: '/invoices/invoice-42.pdf', headers: { 'X-Fencing-Token': 34 }, response: '200 OK', highest_seen: 34 }
    },
    {
      from: 'w1', to: 'store', label: 'wakes, PUT fence=33', pc: ['storage.put'],
      title: 'Worker 1 wakes up and sends its stale write',
      caption: 'The GC pause ends. Worker 1 carries on from where it stopped and sends its PDF with token 33, unaware that 41 seconds have passed.',
      text: ['From worker 1\'s point of view nothing happened: it is in the middle of write_invoice, holding what it thinks is a valid lock.'],
      payloadKind: 'HTTP request',
      payload: { method: 'PUT', path: '/invoices/invoice-42.pdf', headers: { 'X-Fencing-Token': 33 } }
    },
    {
      from: 'store', to: 'w1', label: '409 Conflict: token 33 < 34', pc: ['if fence < highest[name]: raise Rejected'],
      title: 'With fencing: the stale write is rejected',
      caption: 'The storage has already accepted token 34 for this object, so a write with 33 must come from an older lock holder. It refuses it. Worker 2\'s file is safe.',
      text: ['This holds however long the pause or the network delay: tokens only grow, so a late message always carries a smaller number.'],
      payloadKind: 'HTTP response',
      payload: { status: 409, error: 'stale fencing token', got: 33, highest_seen: 34 },
      failure: ['**Lease only, no fencing:** the storage accepts anything, so worker 1\'s older PDF overwrites worker 2\'s newer one and the data is silently wrong. The lock service did nothing wrong: a lease alone cannot give mutual exclusion when processes can pause.', '**Tokens from a single Redis without persistence:** after a restart the counter can go back below 34, and the check means nothing. Take tokens from a store that never loses them, such as a consensus system.']
    },
    {
      from: 'w1', to: 'lock', label: 'EVAL release w1-8f3a → 0', pc: ['RELEASE =', 'redis.eval(RELEASE'],
      title: 'Worker 1 tries to release, and deletes nothing',
      caption: 'Worker 1 runs the release script with its value w1-8f3a. The key now holds w2-c71e, so the script returns 0 and worker 2\'s lock stays in place.',
      text: ['A plain DEL here would delete worker 2\'s lock and let a third worker in. The compare-and-delete must run as one atomic step, which is why it is a Lua script (Redis 8.4 adds the DELEX command for the same thing).'],
      payloadKind: 'Redis command',
      payload: { command: 'EVAL', script: 'get == ARGV[1] ? del : 0', key: 'lock:invoice-42', arg: 'w1-8f3a', current_value: 'w2-c71e', reply: 0 },
      failure: ['**Release with a plain DEL:** worker 1 deletes worker 2\'s lock, and a third worker can take it while worker 2 is still writing.']
    }
  ],
  decisions: [
    { q: 'What is the lock for?', options: [
      { name: 'Efficiency (avoid doing the same work twice)', verdict: 'great', why: 'A single Redis with SET NX PX is enough; an occasional double run costs only time. Kleppmann\'s advice for this case.' },
      { name: 'Correctness (two writers would corrupt data)', verdict: 'ok', why: 'Use fencing tokens checked by the storage, with tokens from a consensus system such as ZooKeeper or etcd.' },
      { name: 'Correctness with Redlock and no fencing', verdict: 'bad', why: 'Kleppmann argues Redlock relies on timing assumptions and produces no fencing token, so it cannot stop the stale write. (Redis\'s author disputes parts of this; read both.)' } ] }
  ],
  refs: [
    { label: 'Redis docs: Distributed Locks with Redis (SET NX PX, safe release, Redlock)', url: 'https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/', note: 'the exact acquire command and the release script used here.' },
    { label: 'Martin Kleppmann: How to do distributed locking (2016)', url: 'https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html', note: 'the token 33 / 34 example, GC pauses, fencing.' },
    { label: 'Redis docs: SET command (NX, PX options)', url: 'https://redis.io/docs/latest/commands/set/' }
  ],
  verify: {
    checked: ['Acquire command "SET resource_name my_random_value NX PX 30000" and the Lua release script: Redis distributed locks page. DELEX introduced in Redis 8.4: same page.', 'Token 33 then 34, the rejected write with 33, "stop-the-world GC pauses have sometimes been known to last for several minutes", HBase had this problem, ZooKeeper zxid as a token: Kleppmann 2016.'],
    uncertain: ['The 41-second pause, the worker names and the 409 status are illustrative.', 'Keeping the token counter in the same Redis is a teaching simplification; the post recommends a consensus-backed source.']
  }
});

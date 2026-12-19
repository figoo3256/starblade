// Run with node tests/weapons.cjs. Exercise the shipped game loop without a browser.
const assert=require('node:assert/strict')
const vm=require('node:vm')
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/index.html'),'utf8')
const game=html.split('<script>')[1].split('</script>')[0]
let saved,seed=23,forced
const context={
  assert,console,devicePixelRatio:1,innerWidth:420,innerHeight:760,
  document:{querySelector:()=>({getContext:()=>({setTransform(){}})})},
  requestAnimationFrame(){},
  localStorage:{getItem:()=>saved,setItem:(_,v)=>{saved=v}},
  Math:Object.assign(Object.create(Math),{random:()=>forced??((seed=seed*16807%2147483647)/2147483647)}),
  forceRandom:v=>{forced=v}
}
function checkWeapons(){
  function fresh(id=-1,starter=null){
    bank.selected=id;menu()
    if(starter===null)start()
    else{extremeMenu();startExtreme(starter)}
    assert.equal(mode,'play')
    p.inv=need=spawn=dropCD=crateCD=1e6;crates=[]
  }
  function target(x,y=0,realm=world,k=0){
    add(k,null,realm)
    return Object.assign(en.at(-1),{x,y,h:1e6,max:1e6,cd:100})
  }
  function frames(n){for(let i=0;i<n;i++)tick(1/60)}
  const hasIce=()=>deck().some(a=>a[3]==='frostSeal')
  bank.bought.fill(true)
  for(world=0;world<4;world++){
    fresh()
    assert.equal(hasIce(),world===0)
    for(let id=0;id<8;id++){
      fresh(0,id)
      assert.equal(hasIce(),id===1)
    }
    for(let id=0;id<30;id++){
      fresh(id)
      assert(!hasIce())
      const pool=deck().filter(a=>slot(a[3])!==a[3])
      assert.equal(pool.length,10)
      assert.equal(new Set(titles(id)).size,10)
      assert.equal(new Set(pool.map(a=>badge(a[3])[0])).size,10)
      for(const [i,a] of pool.entries()){
        assert.equal(a[3],'w'+id+'_'+i)
        assert.equal(a[1],catalog[id][1]+'·'+titles(id)[i])
        assert.equal(rank(a[3]),0)
        assert(!picture(a[3]).includes('undefined'))
        const tips=new Set()
        for(let n=1;n<=5;n++){
          let message=tip(a,n)
          assert(message&&!/undefined|NaN/.test(message))
          assert.equal(message,weaponTip(i,n,id))
          tips.add(message)
        }
        assert.equal(tips.size,5,a[1])
      }
      fresh(-1,8+id)
      assert(!hasIce())
      assert.deepEqual(deck().filter(a=>slot(a[3])!==a[3]),pool)
    }
  }
  world=0
  assert.equal(new Set(loadouts.map(set=>set.slice().sort().join('/'))).size,30)
  assert.equal(new Set(loadouts.flat()).size,Object.keys(techniques).length)
  for(let i=0;i<3;i++){
    shelf=i
    const html=weapons()
    assert.equal(html.split('<details>').length-1,10)
    assert.equal(html.split('<p>').length-1,100)
    assert(!html.includes('undefined'))
  }
  console.log('All 30 loadouts have 10 cards each, with five ranks, matching shop and combat previews')
  fresh()
  const frost=deck().find(a=>a[3]==='frostSeal')
  for(let i=0;i<6;i++){mode='pick';choose('frostSeal');assert.equal(rank('frostSeal'),Math.min(i+1,5))}
  assert.equal(new Set([1,2,3,4,5].map(n=>tip(frost,n))).size,5)
  fresh()
  p.star=1e6
  let a=target(76)
  frames(15)
  assert(a.h<a.max&&!a.chilledUntil&&!p.frostHits)
  mode='pick';choose('frostSeal')
  assert.equal(p.frostSeal,1)
  // Use the automatic attack for the first hit, then drive the real projectile collision loop.
  p.snow=0;frames(15)
  assert.equal(p.frostHits,1)
  assert(a.chilledUntil>clock)
  p.snow=1e6
  function ball(m,starter=true){
    fire(m,0,1,1,starter)
    frames(1)
  }
  ball(a,false);assert.equal(p.frostHits,1)
  fire(p,PI,1,1,true);frames(1);assert.equal(p.frostHits,1)
  p.blast=1
  let other=target(96,38)
  for(let i=2;i<=9;i++){
    if(i===9)a.h=1
    ball(a)
    assert.equal(p.frostHits,i)
    assert(!a.frozenUntil)
  }
  assert(a.h<=0&&other.h<other.max)
  ball(other)
  assert.equal(p.frostHits,0)
  assert.equal(other.frozenUntil,clock+.5)
  const pos=other.x
  frames(29);assert.equal(other.x,pos)
  frames(2);assert(other.x<pos)
  p.blast=0;p.frostSeal=5;p.frostHits=9
  let far=target(other.x+141,other.y),close=target(other.x+139,other.y)
  ball(other)
  assert.equal(close.frozenUntil,clock+.5);assert(!far.frozenUntil)
  for(let realm=0;realm<4;realm++){
    fresh(-1,1)
    assert.equal(p.frostHits,0)
    p.frostSeal=1;p.snow=100
    let m=target(170,0,realm)
    frames(1)
    let normal=170-m.x
    assert(normal>0)
    ball(m);const x=m.x;frames(1)
    assert(m.x<x&&x-m.x<normal*.5)
    p.frostHits=9;p.freeze=3
    ball(m);const at=m.x
    frames(29);assert.equal(m.x,at)
    frames(2);assert(m.x<at)
    en=[];p.frostHits=9
    let lord=target(155,0,realm,6)
    ball(lord)
    assert.equal(lord.frozenUntil,clock+.5)
    let cd=lord.cd
    frames(29);assert.equal(lord.cd,cd)
    frames(2);assert(lord.cd<cd)
  }
  console.log('Only direct starter snowballs count, across kills, splash, four enemy realms and bosses')
  // Check each technique in isolation. Confirm triggers, no early/recursive activation,
  // actual combat effects and the eventual cleanup of delayed hits and fields.
  for(let id=0;id<30;id++){
    fresh(id)
    for(let i of techSlots){
      const name=techName(id,i),rule=techRules[i]
      assert(sounds[techniqueSound[name]],name)
      for(let n=1;n<=5;n++){
        en=[];objects=[];fx=[];timers={}
        p.hp=50;p.inv=0;p['w'+i]=n
        let m=target(63)
        target(79,24);target(94,-10)
        p.autoRounds=(rule.rounds||2)-1
        triggerTechniques(m,!!rule.rounds)
        assert(!objects.length&&!fx.length)
        p.autoRounds++
        triggerTechniques(m,!rule.rounds)
        if(rule.cooldown){
          const count=objects.length+fx.length
          triggerTechniques(m,true)
          assert.equal(objects.length+fx.length,count)
        }
        for(let j=0;j<165;j++)advanceObjects(1/60,en)
        assert(en.every(e=>Number.isFinite(e.h+e.x+e.y)),name)
        assert(p.inv>0||p.hp>50||en.some(e=>e.h<e.max)||m.x!==63,name)
        assert(!objects.length,name)
        p['w'+i]=0
      }
    }
  }
  console.log('All five combat slots on 30 weapons activate at ranks 1–5 and clean up')
  function damage(id,range,stars){
    fresh(id)
    if(stars)for(let j=0;j<10;j++)p['w'+j]=stars
    let m=target(range)
    for(let j=0;j<900;j++){
      Object.assign(m,{x:range,y:0,stun:1e6})
      tick(1/60)
    }
    return (m.max-m.h)/15
  }
  const base=damage(-1,65,0),tiers=[0,0,0]
  for(let stars of [0,5])for(let range of [65,120,210])for(let i=0;i<10;i++){
    let [lo,mid,hi]=[i,i+10,i+20].map(id=>damage(id,range,stars))
    assert(lo>0&&lo<mid&&mid<hi,JSON.stringify({i,range,stars,lo,mid,hi}))
    if(!stars&&range===65){
      assert(Math.abs(lo-base)<base*.15)
      ;[lo,mid,hi].forEach((n,t)=>tiers[t]+=n/10)
    }
  }
  console.log('Sustained damage at 65 units, native starter and each tier', [base,...tiers].map(n=>n.toFixed(1)))
}
vm.runInNewContext(game+';\n('+checkWeapons.toString()+')()',context)

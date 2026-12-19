// Run with node tests/extreme.cjs. Exercise the shipped game loop without a browser.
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
function testExtreme(){
  function frames(n){
    for(let i=0;i<n&&mode==='play';i++)tick(1/60)
  }
  function fresh(id){
    menu()
    extremeMenu()
    assert.equal(mode,'loadout')
    startExtreme(id)
    assert.equal(mode,'play')
    assert(extreme&&!challenge)
    startExtreme((id+1)%8) // a queued second tap must not start a different run
    assert.equal(raid.starter,id)
    p.inv=1e5;need=1e6;spawn=dropCD=crateCD=1e6;crates=[]
  }
  function dropsOf(kind){return drops.filter(d=>d.kind===kind).length}
  function fillField(){
    for(let kind of ['magnet','bomb','meat','coin']){
      for(let i=0;i<19;i++)spawnItem({x:2600+i*50,y:0},kind)
    }
  }
  function loadoutIds(){
    return Array.from(ui.innerHTML.matchAll(/startExtreme\((\d+)\)/g),m=>Number(m[1]))
  }
  menu();extremeMenu()
  assert.deepEqual(loadoutIds(),[0,1,2,3,4,5,6,7])
  showGear(true)
  assert.equal(loadoutIds().length,0)
  startExtreme(8)
  assert.equal(mode,'loadout')
  // Buy nonconsecutive catalog entries through the shop, then switch to a different one.
  menu();bank.coins=100000;shop(1);equip(0);equip(17);equip(29)
  const beforeLoadout=JSON.stringify(bank)
  menu();extremeMenu()
  assert.deepEqual(loadoutIds(),[37,8,25])
  showGear(false);assert.equal(loadoutIds().length,8)
  showGear(true);startExtreme(loadoutIds()[2])
  assert.equal(equipped(),17)
  assert.equal(JSON.stringify(bank),beforeLoadout)
  bank.bought.fill(true);bank.selected=26
  menu();extremeMenu()
  const pages=[]
  for(let i=0;i<4;i++){showGear(true,i);pages.push(...loadoutIds())}
  assert.equal(pages.length,30)
  assert.equal(pages[0],34)
  assert.deepEqual(pages.sort((a,b)=>a-b),catalog.map((_,i)=>i+8))
  const expected=['shot0','shot1','ember','blade','vine','flower','disc','rocket']
  for(world=0;world<4;world++){
    for(let id=0;id<8+catalog.length;id++){
      fresh(id)
      assert.equal(bank.selected,26)
      assert.equal(alt(),id>=8)
      const library=deck()
      assert.equal(library.filter(a=>/^w\d+_/.test(a[3])).length,id<8?0:10)
      for(let a of library){
        const k=a[3]
        if(tiedCards.has(k))assert.equal(tiedCards.get(k),id,k)
        if(/^w\d+_/.test(k))assert(k.startsWith('w'+(id-8)+'_'))
        assert(Number.isFinite(rank(k)),k)
      }
      for(let a of [...cards,...forge,...grove,...lab,...sharedCards]){
        assert.equal(library.includes(a),!tiedCards.has(a[3])||tiedCards.get(a[3])===id,a[3])
      }
      add(0)
      Object.assign(en[0],{x:122,y:0,h:1e5,max:1e5,stun:99})
      frames(1)
      const cast=shots.map(s=>'shot'+s.k).concat(objects.map(o=>o.kind||o.k))
      assert.deepEqual(cast.filter(k=>expected.includes(k)),id<8?[expected[id]]:[],weaponName())
      assert.equal(p.autoRounds,id>=8?1:0)
      frames(110)
      assert(en[0].h<1e5,weaponName())
    }
    fresh(world)
    for(let i=0;i<48;i++)spawnMixed()
    assert.equal(new Set(en.map(e=>e.realm+':'+e.k)).size,48)
    frames(12)
    fillField();frames(2)
    for(let kind of ['magnet','bomb','meat'])assert.equal(dropsOf(kind),19)
    assert.equal(coinsLeft,19)
    summon();assert.equal(dropsOf('bomb'),0);assert(!availableDrop('bomb'))
    for(let campaign of [false,true]){
      menu();start(campaign)
      assert(!raid&&!extreme)
      assert.equal(challenge,campaign)
      assert.equal(equipped(),26)
      fillField()
      assert.equal(dropsOf('bomb'),2);assert.equal(dropsOf('meat'),5);assert.equal(dropsOf('magnet'),5)
      assert.equal(coinsLeft,19)
    }
  }
  console.log('One of 38 weapons on each map, matching cards, 48 enemies, mode and drop isolation passed')
  // No random drops, crates or kills. The timed bomb must still appear in view.
  world=0;fresh(0)
  bank.up[3]=5
  forceRandom(.5)
  frames(590);assert.equal(dropsOf('bomb'),0)
  frames(12);assert.equal(dropsOf('bomb'),1)
  const bomb=drops.find(d=>d.kind==='bomb')
  assert(D(p,bomb)>82&&Math.abs(bomb.x-p.x)<W/2-30&&Math.abs(bomb.y-p.y)<H/2-95)
  Object.assign(p,{x:bomb.x,y:bomb.y})
  for(let k of [0,9,12])add(k,{x:p.x+100,y:p.y},0)
  add(0,{x:p.x+W,y:p.y},0)
  frames(1)
  assert.equal(dropsOf('bomb'),0)
  assert.equal(kills,3);assert.equal(en.length,1)
  en=[];frames(5405)
  assert.equal(dropsOf('bomb'),3)
  summon();frames(42);assert.equal(dropsOf('bomb'),0)
  forceRandom(.99)
  dropCD=0;supplies(40);assert.equal(dropsOf('bomb'),0)
  Object.assign(boss,{guard:false,x:165,y:0});hit(boss,1e7)
  frames(65);openChest();claim()
  count=10;frames(1)
  assert.equal(dropsOf('bomb'),1)
  dropCD=0;frames(1);assert.equal(dropsOf('bomb'),2)
  forceRandom()
  bank.up[3]=0
  console.log('Visible wave bombs, pickup, repeat, boss exclusion and next wave passed')
  // Cross-map cards must work together without giving the player hidden starting weapons.
  world=2;fresh(3)
  for(let k of ['g4','l12','vent','deer']){
    xp=need;upgrade();choose(k)
    assert.equal(rank(k),1)
  }
  add(0);Object.assign(en[0],{x:128,y:0,h:1e6,max:1e6,stun:99})
  const seenFX=new Set()
  for(let i=0;i<120;i++){
    frames(1)
    for(let o of objects)seenFX.add(o.kind||o.k)
    assert.equal(shots.filter(s=>s.k<2).length,0)
  }
  for(let k of ['hive','cannon','deer','blade'])assert(seenFX.has(k),k)
  assert(timers.vent>0)
  for(let k of ['ember','disc','flower','rocket','vine'])assert(!seenFX.has(k),k)
  assert.equal(raid.starter,3)
  world=0;fresh(3)
  const seen=new Set()
  for(let i=0;i<20;i++){
    spawn=1e6
    const target=goal()
    for(let j=0;j<target;j++){
      assert.equal(arrival,0)
      spawnMixed()
      const m=en.pop()
      m.guard=false;m.small=true
      hit(m,1e6)
    }
    assert(arrival>0)
    frames(41)
    assert(boss&&!boss.fusion)
    assert.equal(bossHeading(),boss.kind.name+' · 第 '+(i+1)+' 轮')
    assert(extremeCaption().startsWith('第 '+(i+1)+' 轮'))
    assert(realmSets[boss.realm].includes(boss.kind))
    seen.add(boss.kind.name)
    Object.assign(boss,{x:155,y:10,guard:false})
    hit(boss,1e7);frames(65)
    assert.equal(raid.defeated,i+1);assert.equal(mode,'chest')
    openChest();claim()
    assert.equal(mode,'play')
  }
  assert.equal(seen.size,20);assert(raid.fusing&&arrival>1)
  frames(112)
  assert(boss.fusion)
  assert.equal(bossHeading(),fusionName+' · 第 21 轮')
  boss.max=boss.h=1e7;p.inv=1e6
  const attacks=new Set()
  for(let j=0;j<9600&&boss.turn<20;j++){
    frames(1)
    for(let k of boss.pair||[])attacks.add(k)
    assert(Number.isFinite(boss.x+boss.y+p.hp))
  }
  assert.equal(attacks.size,40)
  assert.deepEqual(attacks,new Set(fusionMoves.flat()))
  Object.assign(boss,{x:p.x+155,y:p.y+10,guard:false})
  hit(boss,1e8);assert(raid.purse);frames(65)
  assert.equal(mode,'chest');openChest();claim()
  spawnItem(p,'magnet');frames(120)
  assert(raid.purse);assert.equal(coinsLeft,0)
  const before=bank.coins
  assert.equal(raid.cycle,1)
  Object.assign(p,raid.purse)
  frames(1)
  assert.equal(bank.coins,before+5000)
  assert.equal(JSON.parse(localStorage.getItem(saveKey)).coins,bank.coins)
  frames(120)
  assert.equal(bank.coins,before+5000)
  assert.equal(raid.cycle,2);assert.equal(raid.defeated,0)
  assert.equal(raid.order.length,20);assert.equal(raid.starter,3)
  summon();frames(41)
  assert.equal(bossHeading(),boss.kind.name+' · 第 22 轮')
  assert.equal(bank.selected,26)
  console.log('20 unique bosses, 40 fusion moves, purse pickup exactly once and next round passed')
}
vm.runInNewContext(game+';\n('+testExtreme.toString()+')()',context)

// Run with node tests/loot.cjs. Exercise the shipped game loop without a browser.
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
function testLoot(){
  function frames(n){for(let i=0;i<n&&mode==='play';i++)tick(1/60)}
  function fresh(id=-1){
    forceRandom()
    bank.selected=id
    if(id>=0)bank.bought[id]=true
    bank.up.fill(0);bank.coins=0
    challenge=false;reset();play();p.inv=999;spawn=999;need=999
  }
  function counts(){
    const bucket={}
    for(let i=0;i<1000;i++){
      let k=rollCrate((i+.5)/1000)
      bucket[k]=(bucket[k]||0)+1
    }
    return bucket
  }
  for(world=0;world<4;world++){
    fresh()
    assert.deepEqual(counts(),{coin:500,meat:200,magnet:200,bomb:100})
    for(let id=-1;id<30;id++){
      fresh(id)
      assert.equal(crates.length,1)
      let b=crates[0]
      frames(10)
      assert.equal(b.h,1)
      Object.assign(b,{x:110,y:0})
      frames(90)
      assert.equal(b.h,0,'Weapon '+id+' in world '+world)
      hit(b,10);smashAround(b,50)
      assert.equal(drops.length+coinsLeft,1)
      assert.equal(kills+count+xp,0)
      assert.equal(en.length,0)
      assert.equal(earned,0)
    }
    fresh()
    for(let lv=0;lv<=5;lv++){
      bank.up[3]=lv
      const radius=56+24*lv
      assert.equal(magnetReach(lv),radius)
      resetCoins()
      for(let dx of [radius,radius+1]){
        onFloor({x:dx,y:0,value:1,phase:0});coinsLeft++
      }
      updateCoins(.01);assert.equal(flyingCoins.length,1)
      updateCoins(.45);assert.equal(coinsLeft,1)
    }
    fresh()
    // A magnet on an empty field is left in place.
    spawnItem(p,'magnet');supplies(.01);assert.equal(drops.length,1)
    p.x=5000;supplies(.01);assert.equal(drops.length,1);p.x=0
    stop();assert(ui.innerHTML.includes('1 / 10 个磁铁'));play()
    reward({x:1,y:1})
    for(let i=0;i<500;i++)reward({x:900+i*10,y:-7000+i})
    boss={x:-10000,y:4300};reward(boss);boss=null
    updateCoins(.6,false);updateCoins(.01)
    assert.equal(flyingCoins.length,1)
    reward({x:-200,y:-200})
    supplies(.01)
    assert.equal(earned,552)
    assert.equal(JSON.parse(localStorage.getItem(saveKey)).coins,552)
    assert.equal(coinTiles.size+looseCoins.length+flyingCoins.length+crownCoins.length+coinsLeft,0)
    frames(90);assert.equal(earned,552)
    // Alternate map spawns with crates. Removing items must not replenish the budget.
    for(let i=1;i<10;i++){
      drops=[];crates=[]
      if(i%2){
        forceRandom(.1);dropCD=0;supplies(.1)
      }else{
        forceRandom(.75);placeCrate({x:160,y:0});hit(crates[0],1)
      }
      assert.equal(magnetsSpawned,i+1)
      assert.equal(drops[0].kind,'magnet')
    }
    drops=[];forceRandom(.1);dropCD=0;supplies(.1)
    spawnItem(p,'magnet')
    assert(!drops.some(d=>d.kind==='magnet'))
    assert.equal(magnetsSpawned,10)
    assert.equal(counts().magnet,undefined)
    for(let i=0;i<8;i++)for(let kind of ['meat','bomb'])spawnItem({x:125,y:0},kind)
    assert.equal(drops.filter(d=>d.kind==='meat').length,5)
    assert.equal(drops.filter(d=>d.kind==='bomb').length,2)
    assert.deepEqual(counts(),{coin:1000})
    fresh()
    assert.equal(magnetsSpawned,0)
    challenge=true;stage=5
    spawnItem({x:100,y:0},'bomb')
    summon()
    assert.equal(drops.length,0)
    frames(41);assert(boss)
    assert.equal(counts().bomb,undefined)
    forceRandom(.999);hit(crates[0],1);assert(!drops.some(d=>d.kind==='bomb'))
    spawnItem({x:-125,y:0},'magnet')
    Object.assign(boss,{guard:false,x:175,y:0});hit(boss,1e6)
    frames(62);assert.equal(mode,'chest')
    openChest();claim()
    assert(afterBattle)
    assert.equal(crownCoins.length,1)
    p.x=-125;frames(1)
    assert.equal(earned,50)
    frames(80);assert.equal(mode,'win')
    console.log('Passed map',world+1,'including all weapons, crate odds, pickups, limits and final boss')
  }
}
vm.runInNewContext(game+';\n('+testLoot.toString()+')()',context)

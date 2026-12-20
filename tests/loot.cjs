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
      const radius=80+24*lv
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
    stop();assert(ui.innerHTML.includes('地图和木箱磁铁 1 / 5'));play()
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
    for(let i=1;i<5;i++){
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
    assert.equal(magnetsSpawned,5)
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
    // All 4 default decks and all purchased loadouts include each universal card once.
    for(let id=-1;id<30;id++){
      fresh(id)
      for(let card of sharedCards){
        const k=card[3]
        assert.equal(deck().filter(a=>a[3]===k).length,1)
        assert.equal(rank(k),0)
        assert.equal(new Set([1,2,3,4,5].map(n=>tip(card,n))).size,5)
        assert(picture(k).includes('<svg'))
      }
    }
    fresh()
    for(let card of sharedCards){
      const k=card[3]
      for(let n=1;n<=5;n++){
        mode='pick';choose(k)
        assert.equal(rank(k),n)
      }
      mode='pick';choose(k);assert.equal(rank(k),5)
      play()
    }
    for(let j=0;j<8;j++){
      xp=need;upgrade()
      assert.equal(mode,'pick')
      for(let a of sharedCards)assert(!ui.innerHTML.includes(a[1]))
      play()
    }
    fresh();forceRandom(.99999);xp=need;upgrade()
    assert(ui.innerHTML.includes('四图通用'))
    assert(ui.innerHTML.includes('金币飞刃'))
    choose('coinBlade');assert.equal(rank('coinBlade'),1)
    function pile(n,x){
      for(let i=0;i<n;i++){
        onFloor({x,y:0,value:1,phase:0});coinsLeft++
      }
    }
    fresh()
    pile(60,80);pile(1,81);updateCoins(.01)
    assert.equal(flyingCoins.length,8)
    frames(120);assert.equal(earned,60);assert.equal(coinsLeft,1)
    for(let lv=0;lv<=5;lv++){
      for(let n=0;n<=5;n++){
        fresh();bank.up[3]=lv;p.fieldBoost=n
        const r=Math.round((80+lv*24)*[100,115,130,150,170,200][n]/100)
        const batch=n===5?120:[8,12,16,20,24,32][lv]+4*n
        pile(120,r);pile(1,r+1)
        updateCoins(.01)
        assert.equal(flyingCoins.length,batch)
        assert.equal(pullDelay,(18-2*n)/100)
        frames(220);assert.equal(earned,120);assert.equal(coinsLeft,1)
      }
    }
    // Treasure Bag changes income only. Test ordinary pickup, a magnet sweep
    // (including airborne coins), and boss crowns without stacking bonus credit.
    for(let n=1;n<=5;n++){
      fresh();p.coinBag=n;p.goldWard=1;p.coinBlade=1
      pile(9,80);pile(1,81);updateCoins(.01)
      assert.equal(flyingCoins.length,8);assert.equal(pullDelay,.18)
      frames(60)
      assert.equal(p.bagCredit,9);assert.equal(earned,9)
      assert.equal(coinsLeft,1);assert.equal(p.magnetFlash,0)
      pile(10,40);updateCoins(.01)
      boss={x:1000,y:50};reward(boss);boss=null
      spawnItem(p,'magnet');supplies(.01)
      assert.equal(coinsLeft,0)
      assert.equal(p.bagCredit,0);assert.equal(p.bagEarned,7*n)
      assert.equal(earned,70+7*n);assert.equal(bank.coins,earned)
      assert.equal(JSON.parse(localStorage.getItem(saveKey)).coins,earned)
      assert.equal(p.bladeCredit,70);assert.equal(p.wardLayers,1)
      assert.equal(coinFX.at(-1).bonus,7*n)
      frames(60);assert.equal(earned,70+7*n)
    }
    fresh()
    assert.equal(p.bagEarned+p.bagCredit,0)
    creditCoins(9,false)
    mode='pick';choose('coinBag')
    creditCoins(9,false)
    assert.equal(p.bagCredit,9);assert.equal(p.bagEarned,0)
    mode='pick';choose('coinBag')
    creditCoins(1,false)
    assert.equal(p.bagCredit,0);assert.equal(p.bagEarned,2)
    assert.equal(coinFX.at(-1).bonus,2)
    fresh();p.fieldBoost=5;p.coinBag=5
    pile(41,160);pile(1,161);updateCoins(.01)
    assert.equal(flyingCoins.length,41);assert.equal(pullDelay,.08)
    frames(60);assert.equal(earned,61);assert.equal(p.bagCredit,1)
    stop();assert(ui.innerHTML.includes('已奖励 20'));play()
    challenge=true;stage=6;afterBattle=true
    creditCoins(50,true)
    assert.equal(earned,136);assert.equal(p.bagEarned,45)
    assert.equal(p.bagCredit,1)
    result();assert(ui.innerHTML.includes('本局获得 136 金币'))
    assert(ui.innerHTML.includes('聚宝袋奖励 45 金币'))
    fresh()
    p.goldWard=5;p.coinBlade=5
    pile(50,8000);spawnItem(p,'magnet');supplies(.01)
    assert.equal(earned,50);assert.equal(p.wardLayers,2);assert.equal(p.bladeCredit,50)
    for(let i=2;i>0;i--){
      p.inv=0;hurt(10);assert.equal(p.hp,100);assert.equal(p.wardLayers,i-1)
    }
    p.inv=0;hurt(10);assert(p.hp<100)
    add(0);const foe=en[0]
    Object.assign(foe,{x:130,y:0,h:500,max:500,v:0})
    p.star=p.snow=p.throw=10
    frames(1);assert.equal(p.blades.length,5)
    frames(22);assert(foe.h<500);assert(foe.stun>0)
    assert.equal(bank.coins,50);assert.equal(p.blades.length,0)
    assert.equal(p.bladeCredit,35)
    // A 50-coin crown funds three volleys, including when no enemy is nearby yet.
    for(let n=1;n<=5;n++){
      fresh()
      for(let i=0;i<n;i++){mode='pick';choose('coinBlade')}
      creditCoins(50,true)
      frames(25);assert.equal(p.bladeCredit,50)
      const target={x:210,y:0,r:18,h:9999,stun:0}
      bladeStep(1/60,[target]);assert.equal(p.blades.length,n)
      target.h=0;bladeStep(1/60,[])
      assert.equal(p.bladeCredit,50)
      target.h=9999
      for(let i=0;i<240;i++)bladeStep(1/60,[target])
      assert.equal(p.bladeCredit,5)
      assert.equal(9999-target.h,3*n*(12+2*n))
      assert.equal(bank.coins,50)
      assert.equal(p.blades.length,0)
    }
    fresh();p.goldWard=1;creditCoins(32,false)
    assert.equal(p.wardLayers,1);assert.equal(p.wardCredit,1)
    p.inv=0;hurt(12);creditCoins(30,false)
    assert.equal(p.wardLayers,1)
    fresh()
    p.hp=10;p.inv=0;p.burning=1;webbed=1;p.rations=5
    spawnItem(p,'meat');supplies(.01)
    assert.equal(p.hp,55);assert.equal(p.burning+webbed,0);assert.equal(p.inv,2)
    mode='pick';choose('goldWard');assert.equal(p.inv,2)
    applySlow(.25);assert.equal(webbed,0)
    frames(125);applySlow(.25);assert.equal(webbed,.25)
    frames(20);assert.equal(webbed,0)
    p.hp=p.max;applySlow(.5);spawnItem(p,'meat');supplies(.01)
    assert.equal(webbed,0);assert.equal(p.inv,2)
    // Quotas cannot displace the boss's two guaranteed items, even in long endless runs.
    for(let campaign of [true,false]){
      fresh();challenge=campaign;crates=[]
      for(let i=0;i<5;i++){
        spawnItem({x:-300,y:i*35},'magnet')
        spawnItem({x:420,y:i*35},'meat')
      }
      assert(!availableDrop('magnet'));assert(!availableDrop('meat'))
      let waves=campaign?5:12
      for(let i=1;i<=waves;i++){
        add(6);const b=boss
        Object.assign(b,{x:185,y:0,guard:false})
        hit(b,1e6);hit(b,1e6)
        assert.equal(drops.filter(d=>d.kind==='meat').length,5)
        assert.equal(drops.filter(d=>d.kind==='magnet').length,5+i)
        assert.equal(drops.filter(d=>d.royal&&d.kind==='magnet').length,i)
        assert.equal(drops.filter(d=>d.royal&&d.kind==='meat'&&D(b,d)<75).length,1)
        assert.equal(crownCoins.length,i)
        assert.equal(kills,i)
        frames(62);assert.equal(mode,'chest');openChest();claim()
        assert.equal(afterBattle,campaign&&i===5)
        assert(drops.some(d=>d.royal&&d.kind==='meat'))
        if(i<waves)for(let d of drops)if(d.royal)d.x=600
      }
      p.hp=10
      const meat=drops.find(d=>d.kind==='meat'&&d.royal&&d.x<220)
      p.x=meat.x;p.y=meat.y;frames(1);assert.equal(p.hp,30)
      const mag=drops.find(d=>d.kind==='magnet'&&d.royal&&d.x<220)
      p.x=mag.x;p.y=mag.y;frames(1)
      assert.equal(earned,waves*50);assert.equal(coinsLeft,0)
      frames(90);assert.equal(mode,campaign?'win':'play')
    }
    console.log('Passed map',world+1,'including weapons, drops, all card ranks, campaign and 12 endless bosses')
  }
}
vm.runInNewContext(game+';\n('+testLoot.toString()+')()',context)

// node tests/resume.cjs. Preload fake-indexeddb/auto to also exercise browser storage transactions.
const assert=require('node:assert/strict')
const vm=require('node:vm')
const {readFileSync}=require('node:fs')
const game=readFileSync(require('node:path').join(__dirname,'../dist/index.html'),'utf8').split('<script>')[1].split('</script>')[0]
const permanent=new Map()
let slot
function newPage(width=390,height=800){
  const listeners={},frames=[]
  let box={width,height},observe
  const surface={
    getBoundingClientRect:()=>box,
    getContext(){return {setTransform(...m){surface.matrix=m}}}
  }
  function listen(event,callback){(listeners[event]??=[]).push(callback)}
  const ctx=vm.createContext({
    innerWidth:width,innerHeight:height,devicePixelRatio:2,
    requestAnimationFrame:f=>frames.push(f),
    ResizeObserver:class{constructor(f){observe=f}observe(el){assert.equal(el,surface)}},
    addEventListener:listen,visualViewport:{addEventListener:(k,f)=>listen('viewport'+k,f)},
    document:{querySelector:q=>q==='canvas'?surface:{}},
    localStorage:{getItem:k=>permanent.get(k),setItem:(k,v)=>permanent.set(k,v)},
    indexedDB:globalThis.indexedDB,assert,console,
    // A structured clone round trip crosses JS contexts, like reopening a tab.
    async memorySlot(action,state){
      if(action==='save'&&slot)throw new DOMException('Slot full','ConstraintError')
      if(action==='save'||action==='replace'){slot=structuredClone(state);return}
      if(!slot)return
      const saved=structuredClone(slot)
      if(action==='take')slot=undefined
      return saved
    }
  })
  function run(src){return vm.runInContext(src,ctx)}
  run(game)
  if(!globalThis.indexedDB)run(`runStorage=async(action,s)=>{
    const saved=await memorySlot(action,s)
    if(!saved)return
    if(!checkRun(saved))return {invalid:true}
    return action==='take'?saved:runDescription(saved)
  }`)
  return {
    run,ctx,
    fire(name,event={}){for(const cb of listeners[name]||[])cb(event)},
    setBox(w,h){box={width:w,height:h}},
    observe:()=>observe(),nextLayout:()=>frames.filter(f=>f.name==='resize').forEach(f=>f()),
    checkSize(w,h){
      const [a,,,b]=surface.matrix
      assert.equal(surface.width,Math.round(w*Math.min(2,ctx.devicePixelRatio)))
      assert.equal(surface.height,Math.round(h*Math.min(2,ctx.devicePixelRatio)))
      assert(Math.abs(a*w/surface.width-b*h/surface.height)<1e-9,'A circle must remain round')
      assert(Math.abs(run('W/H')-w/h)<1e-9)
    }
  }
}
async function runTests(){
  for(let map=0;map<4;map++)for(let kind=0;kind<3;kind++){
    let {run}=newPage()
    await run('refreshRunButton()')
    run(`world=${map};bank.coins=800;bank.bought[21]=bank.bought[2]=true;bank.selected=21;save();menu()
      if(${kind}===2){extremeMenu();startExtreme(10)}
      else start(${kind}===1)
      level=13;clock=55.25;stage=3;kills=168;count=25;xp=11;need=80;spawn=99
      p.hp=64;p.inv=.7;p.x=124;p.y=-72;p.w4=4;p.w9=5;p.coinBag=3;p.bagCredit=8
      owned.snow=2;timers.snow=3.25;bag=[3,1];previous=2
      add(0);Object.assign(en[0],{x:p.x+100,y:p.y,max:500,h:425})
      fire(p,0,0,20);shots[0].seen.add(en[0])
      moltenShot(p,0,4)
      objects.at(-1).lastHit.set(en[0],clock)
      ammo.push({x:p.x,y:p.y,a:0,d:10,len:100,power:4,origin:{x:p.x,y:p.y},target:en[0],delay:.05,seen:new Set()})
      reward({x:600,y:600});updateCoins(.6,false);reward(p)
      if(extreme){raid.cycle=2;raid.defeated=2;raid.spent.add('meat')}
      stop();assert(ui.innerHTML.includes('保存并退出'))`)
    const prev=run('equipped()')
    await run('saveAndExit()')
    run("assert.equal(mode,'home');assert(ui.innerHTML.includes('继续上局'));assert(ui.innerHTML.includes('等级 13'))")
    // Permanent purchases and changing the selected weapon do not rewrite the saved loadout.
    run('bank.selected=-1;bank.coins=777;save()')
    ;({run}=newPage(844,390))
    await run('refreshRunButton()')
    assert(run('resumeInfo.includes(realms['+map+'])'))
    await run('continueRun()')
    assert.equal(run('equipped()'),prev)
    assert.equal(run('world'),map)
    assert.equal(run('extreme'),kind===2)
    assert.equal(run('challenge'),kind===1)
    run(`assert.equal(mode,'play')
      assert.equal(bank.selected,-1);assert.equal(bank.coins,777)
      assert.equal(level,13);assert.equal(stage,3);assert.equal(clock,55.25)
      assert.equal(kills,168);assert.equal(count,25);assert.equal(xp,11);assert.equal(need,80)
      assert.equal(p.x,124);assert.equal(p.y,-72);assert.equal(p.hp,64)
      assert.equal(p.w4,4);assert.equal(p.w9,5);assert.equal(p.bagCredit,8)
      assert.equal(owned.snow,2);assert.equal(timers.snow,3.25);assert.equal(previous,2)
      assert.equal(en[0].h,425);assert(shots[0].seen.has(en[0]));assert.equal(ammo[0].target,en[0])
      assert.equal(objects[0].flow,rivers[0]);assert.equal(objects[0].lastHit.get(en[0]),clock)
      assert.equal(coinTiles.size,1);assert.equal(coinsLeft,2);assert.equal(looseCoins.length,1)
      if(extreme){assert(raid.spent.has('meat'));assert.equal(raid.cycle,2);assert.equal(raid.defeated,2)}
      for(let j=0;j<65;j++)tick(1/60)
      assert(clock>56&&Number.isFinite(p.hp)&&en.every(e=>Number.isFinite(e.h)))
      menu();assert(!ui.innerHTML.includes('继续上局'))`)
    assert.equal(await run("runStorage('peek')"),undefined)
  }
  console.log('Restored all three modes on four maps after reopening, with references and account progress intact')
  for(let kind of ['arrival','boss','fall','fusion','sweep']){
    let {run}=newPage()
    run(`menu();if('${kind}'==='fusion'){extremeMenu();startExtreme(1);raid.fusing=true;raid.defeated=bossCount}
      else start(true)
      need=spawn=1e6;p.inv=120
      summon()
      if('${kind}'!=='arrival'){
        for(let j=0;j<150;j++)tick(1/60)
        assert(boss)
        boss.guard=false;hit(boss,28)
        if('${kind}'==='fall')hit(boss,1e8)
        if('${kind}'==='sweep'){
          stage=5;hit(boss,1e8)
          for(let j=0;j<80;j++)if(mode==='play')tick(1/60)
          openChest();claim();assert(afterBattle)
        }
      }
      stop();quitRun()`)
    const hp=run('boss?.h')
    await run('saveAndExit()')
    ;({run}=newPage())
    await run('refreshRunButton()')
    await run('continueRun()')
    assert.equal(run('boss?.h'),hp)
    if(kind==='fall'){
      run("assert(fall&&chest);for(let j=0;j<80&&mode==='play';j++)tick(1/60);assert.equal(mode,'chest')")
    }else if(kind==='sweep'){
      run("assert(afterBattle);assert.equal(crownCoins.length,1);sweepCoins();finishSweep();assert.equal(mode,'win')")
    }else{
      run("assert(arena);for(let j=0;j<95;j++)tick(1/60);assert(boss&&en.includes(boss));assert(boss.kind.name)")
      if(kind==='fusion')run('assert(boss.fusion&&raid.fusing)')
    }
  }
  console.log('Boss arrival, active battle, death, fusion and post-victory pickups resume correctly')
  const {run}=newPage()
  run('start();level=6;stop()')
  await run('saveAndExit()')
  run('start(true);level=9;stop()')
  await run('saveAndExit()')
  run("assert.equal(mode,'overwrite');showPause();assert.equal(level,9)")
  assert.match(await run("runStorage('peek')"),/等级 6/)
  await run('saveAndExit()')
  await run('saveAndExit(true)')
  assert.match(await run("runStorage('peek')"),/等级 9/)
  await run('continueRun()')
  run("assert.equal(level,9);stop();runStorage=async()=>{throw new Error('quota')}")
  await run('saveAndExit()')
  run("assert.equal(mode,'pause');assert(ui.innerHTML.includes('保存失败'));assert.equal(level,9)")
  const first=newPage(),second=newPage()
  first.run('start();stop()')
  await first.run('saveAndExit()')
  await Promise.all([first.run('refreshRunButton()'),second.run('refreshRunButton()')])
  await Promise.all([first.run('continueRun()'),second.run('continueRun()')])
  assert.deepEqual([first.run('mode'),second.run('mode')].sort(),['home','play'])
  console.log('Replacement requires confirmation, failed writes stay paused, and the same slot cannot be replayed')
  const screen=newPage()
  screen.checkSize(390,800)
  screen.run('start();document.hidden=true;document.onvisibilitychange()')
  screen.setBox(0,0);screen.observe();screen.checkSize(390,800)
  screen.setBox(390,650)
  screen.run('document.hidden=false;document.onvisibilitychange()')
  screen.checkSize(390,650)
  screen.fire('orientationchange')
  screen.setBox(844,390);screen.nextLayout();screen.checkSize(844,390)
  screen.setBox(380,680);screen.fire('viewportresize');screen.checkSize(380,680)
  screen.setBox(375,755);screen.fire('pageshow',{persisted:true});screen.checkSize(375,755)
  screen.ctx.devicePixelRatio=1.5
  screen.setBox(391,727.5);screen.observe();screen.checkSize(391,727.5)
  screen.run("assert.equal(mode,'pause');play();assert.equal(mode,'play')")
  console.log('Hidden tab, restored page, rotation, browser chrome and pixel ratio keep the canvas proportional')
}
runTests().catch(error=>{console.error(error);process.exitCode=1})

import type {Command, Dog, Fighter, Match, Perk, Player, Recruit, Side, Skill} from '@friendly/protocol'
import {command} from './commands'
import {B,ticks} from './config'
import {enemies,unavailable} from './combat'
import {has,price} from './economy'
import {at,bed,bowl,dist,gate,inYard,opponents,spout} from './map'
import {contested} from './movement'
import {distanceLeft} from './routes'

type Play = (cmd:Command)=>boolean

// These are decision thresholds, not extra resources. There is deliberately
// no hidden bot memory to lose on a reconnect or when replaying a snapshot.
const plan = {
  expand: 12, upgrade: 24, secondUpgrade: 36, raid: 42, heavy: 2,
  healAtHome: 0.65, challengeBoss: 0.6,
  escortAfter: 5, sprintAfter: 4,
} as const

function chooseBonus(p:Player, play:Play){
 const prefer:Perk[]=['wet','fetch','teeth','portion','fastMark','skin','fit','plumber','lastBite','zoom','tank','nap','handy','race','green','energy','pack','slipper','freshBall','sale']
 if(p.patience<=2*B.perks.below)prefer.unshift('lastBite')
 const perk=prefer.find(k=>p.choices.includes(k))
 if(perk)play({type:'perk',perk})
}

function protect(m:Match,p:Player,incoming:Dog[],play:Play){
 const s=p.hero.id
 const towers=m.towers.filter(t=>t.side===s)
 const threatened=p.patience<B.start.patience/2||incoming.length>B.wave.puppies&&incoming.some(d=>!d.neutral)
 const threshold=threatened?B.economy.cap:p.income
 const build=(kind:'water'|'granny'|'ball',x:number,y:number)=>
  p.coins>=price(p,kind)&&play({type:'build',kind,at:at(s,x,y,m.players.length)})
 if(!towers.length)return build('water',1,9)
 else if(towers.length===1&&threshold>=plan.expand)return build('water',-1,10)
 else if(!towers[0].up&&threshold>=plan.upgrade)play({type:'upgrade',id:towers[0].id})
 else if(towers[1]&&!towers[1].up&&threshold>=plan.secondUpgrade)play({type:'upgrade',id:towers[1].id})
 else if(towers.length===2&&p.patience<=B.perks.below){
  if(has(p,'slipper'))build('granny',1,11)
  else build('ball',-1,8)
 }
 return true
}

function sendParty(m:Match,p:Player,play:Play){
 const s=p.hero.id
 const targets=opponents(m,s)
 if(!targets.length)return
 // If a group has already left the gate, send its escort to the same yard.
 const group=m.dogs.filter(d=>d.sender===s&&!d.yard)
 const target=group.at(-1)?.defender??targets.sort((a,b)=>m.players[a].patience-m.players[b].patience)[0]
 const send=(kind:Recruit)=>p.coins>=B.recruits[kind].cost&&play({type:'send',kind,target})
 if(m.tick>=ticks(B.limit-B.wave.each)){
  if(!group.some(d=>d.kind==='husky')&&p.coins>=B.recruits.husky.cost)send('husky')
  else send('york')
  return
 }
 if(p.income<plan.raid){
  // Smaller purchases pay for themselves quickly and leave room for a tower.
  send(p.income<plan.expand||p.coins<B.recruits.york.cost?'puppy':'york')
  return
 }
 const from=gate(s,m.players.length)
 const pack=group.filter(d=>d.kind==='bulldog')
 const lead=pack.at(-1)
 const scout=group.find(d=>d.kind==='husky')
 if(lead&&pack.length<plan.heavy&&dist(lead.pos,from)<plan.escortAfter){
  send('bulldog')
 }else if(lead&&dist(lead.pos,from)<plan.escortAfter&&!group.some(d=>d.kind==='lab')&&p.coins>=B.recruits.lab.cost+B.recruits.husky.cost){
  send('lab')
 }else if(lead&&!scout&&dist(lead.pos,from)>=plan.escortAfter){
  send('husky')
 }else if(scout&&dist(scout.pos,from)>=plan.sprintAfter){
  if(p.coins>=B.recruits.husky.cost&&!scout.used)send('husky')
  else send('york')
 }else if(!group.length){
  // A light pair is enough against an open gate. Save up for an armoured
  // group against established defences. Faster dogs leave a few seconds later.
  const exposed=m.towers.filter(t=>t.side===target).length<2
  if(exposed)send('lab')
  else if(p.coins>=plan.heavy*B.recruits.bulldog.cost+B.recruits.husky.cost)send('bulldog')
 }
}

function cast(m:Match,p:Player,nearby:Fighter[],danger:Dog[],play:Play){
 const h=p.hero
 const ready=(key:Skill)=>h.readyAt[key]<=m.tick&&h.energy>=B.skills[key].energy
 const target=nearby[0]
 if(ready('r')&&p.level>=B.xp.ultimate&&(nearby.length>=2||
  (target&&target.hp>=B.recruits.husky.hp)||(h.breed==='husky'&&danger.length>=2))){
  if(play({type:'skill',key:'r'}))return
 }
 if(!target)return
 if(ready('q')){
  const aim=h.breed==='husky'?{to:target.pos}:{target:target.id}
  if(play({type:'skill',key:'q',...aim}))return
 }
 if(!ready('w'))return
 if(h.breed==='lab'&&danger.length&&inYard(h.id,h.pos,m.players.length)){
  play({type:'skill',key:'w',to:target.pos})
 }else if(h.breed==='chi'&&dist(h.pos,target.pos)<=B.heroes.chi.wRange){
  play({type:'skill',key:'w'})
 }else if(h.breed==='husky'&&h.hp<h.maxHp*B.bot.healthToRetreat&&h.hit>m.tick-ticks(B.combat.delay)){
  play({type:'skill',key:'w'})
 }
}

function explore(m:Match,p:Player,danger:Dog[],play:Play){
 const h=p.hero,s=h.id,n=m.players.length
 if(unavailable(h,m.tick)||h.intent.type==='recall')return
 const busy=h.focus>0&&!(h.intent.type==='mark'&&contested(m,h.intent.target))
 const nearby=enemies(m,s).filter(t=>dist(t.pos,h.pos)<=B.heroes[h.breed].qRange)
  .sort((a,b)=>dist(h.pos,a.pos)-dist(h.pos,b.pos))
 if(busy&&!danger.length)return
 cast(m,p,nearby,danger,play)
 if(unavailable(h,m.tick))return
 const home=dist(h.pos,bed(s,n))<=B.combat.bedRange
 const drink=()=>play({type:'interact',target:dist(h.pos,bowl(s,n))<dist(h.pos,spout(s,n))?'bowl':'fountain'})
 if(home&&h.hp<h.maxHp*plan.healAtHome){
  if(h.bladder<B.mark.cost)drink()
  return
 }
 if(h.hp<h.maxHp*B.bot.healthToRetreat){
  if(h.hit>m.tick-ticks(B.combat.delay))play({type:'move',to:bed(s,n)})
  else play({type:'recall'})
  return
 }
 const attack=(target:number)=>{
  if(h.intent.type!=='attack'||h.intent.target!==target)play({type:'attack',target})
 }
 const urgent=danger.filter(d=>d.maxHp>=B.recruits.husky.hp)
 if(urgent.length||danger.length>B.wave.puppies&&danger.some(d=>!d.neutral)){
  attack((urgent[0]??danger[0]).id)
  return
 }
 const enemy=nearby.find(t=>'breed'in t&&dist(t.pos,h.pos)<=B.combat.range+B.perks.fetch)
 if(enemy){attack(enemy.id);return}
 if(busy)return
 if(m.boss&&m.boss.hp>0&&h.hp>=h.maxHp*plan.challengeBoss){
  attack(m.boss.id)
  return
 }
 if(h.bladder<B.mark.cost){drink();return}
 // Prefer valuable nearby points and stealing from an opponent. Ties follow
 // the player's own viewing direction rather than the absolute object id.
 const value=(o:Match['places'][number])=>{
  const revenue=B.economy[o.kind]+(o.kind==='hydrant'&&has(p,'plumber')?B.perks.plumber:0)
  return (1+revenue+(o.owner===null?0:1))/(1+dist(o.pos,h.pos))**2
 }
 const obj=m.places.filter(o=>o.owner!==s).sort((a,b)=>value(b)-value(a))[0]
 if(obj)play({type:'interact',target:obj.id})
 else if(danger.length)attack(danger[0].id)
 else play({type:'move',to:gate(s,n)})
}

export function bot(m:Match,s:Side){
 if(m.tick%ticks(B.bot.each)!==0)return
 const p=m.players[s]
 const play:Play=cmd=>command(m,s,cmd)===null
 if(p.choices.length)chooseBonus(p,play)
 const danger=m.dogs.filter(d=>d.defender===s&&d.hp>0&&(d.yard||dist(d.pos,gate(s,m.players.length))<B.bot.danger))
  .sort((a,b)=>distanceLeft(a)-distanceLeft(b))
 const canSend=protect(m,p,danger,play)
 if(m.phase==='prep')return
 if(canSend)sendParty(m,p,play)
 explore(m,p,danger,play)
}

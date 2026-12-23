(function(root){
const PICK=[
 {id:1,name:'First pin',n:3,types:['std','std','std'],seed:11,mode:'xray',tol:.5,easy:1,par:60,
  brief:'Three plain pins. Everything is visible, even the binding pin (outlined in orange).',
  how:['Put a little <b>tension</b> on the plug: drag the gauge on the right, press ↑/↓ or W/S, or use the mouse wheel. Light is right.','Press and hold on a pin, then drag <b>up</b>. The orange-outlined pin is binding: lift it until its brass/steel split meets the dashed <b>shear line</b>.','When a pin sets the plug gives a little. Find the next binding pin. Set them all and the plug turns.']},
 {id:2,name:'Binding order',n:4,types:['std','std','std','std'],seed:23,mode:'xray',tol:.4,easy:1,par:75,
  brief:'Four pins. Tolerances make exactly one pin bind at a time, and the order is not left to right.',
  how:['The plug can only turn until it jams on the <b>binding pin</b>. Set it, the plug advances, and a different pin binds.','Too much tension and nothing will lift. Too little and set pins fall back down.']},
 {id:3,name:'Five pins',n:5,types:['std','std','std','std','std'],seed:37,mode:'xray',tol:.34,par:90,
  brief:'Five pins, a tighter window. You can still see inside.',
  how:['Ease off the tension if a pin will not move. You can also sweep the pick across several pins at once: that is <b>raking</b>.']},
 {id:4,name:'Feel it',n:5,types:['std','std','std','std','std'],seed:41,mode:'tips',tol:.3,par:100,
  brief:'The cutaway is gone. You see only the pin tips in the keyway and the plug turning. Feel for the pin that does not want to move.',
  how:['A <b>binding</b> pin rises stiffly and its tip will not stay if you let go. An unbound pin springs. A ring appears on the pick when a pin refuses to move: too much tension.','Each time a pin sets you will hear a click and see the plug advance.']},
 {id:5,name:'Spool',n:4,types:['std','spool','std','spool'],seed:57,mode:'xray',tol:.3,par:110,
  brief:'Spool pins have a waist. When the waist reaches the shear line the plug turns further — a <b>false set</b> — but it will not open.',
  how:['In a false set the plug has turned a long way and one pin is stuck. You must <b>ease the tension</b> so the plug rotates back a little (counter-rotation) while you keep pushing the spool pin up past its waist.','Ease too far and every pin you set drops. It is a knife edge, and it is the whole game.']},
 {id:6,name:'False set',n:5,types:['std','spool','std','spool','spool'],seed:63,mode:'tips',tol:.28,par:150,
  brief:'Three spools, no cutaway. Learn to recognise a false set by the plug: it turns much too far.',
  how:['A normal pin sets after a small turn. When the plug lurches far (well past the first few percent) and nothing more lifts, you are in a false set.']},
 {id:7,name:'Serrated',n:5,types:['std','serrated','std','serrated','std'],seed:71,mode:'xray',tol:.3,par:140,
  brief:'Serrated pins have several small ledges that catch the shear line one after another. Each is a tiny false set.',
  how:['You will feel several little clicks as the serrations pass. Only the last, deepest click is the true set. Keep the tension light and keep lifting.']},
 {id:8,name:'Mushrooms',n:6,types:['mushroom','std','spool','std','mushroom','serrated'],seed:83,mode:'tips',tol:.27,par:200,
  brief:'Six pins and every kind of security pin. No cutaway.',
  how:['Mushroom pins catch like spools but their flare grabs harder. Work in binding order, ease tension for each false set.']},
 {id:9,name:'In the dark',n:6,types:['spool','std','spool','serrated','std','mushroom'],seed:97,mode:'blind',tol:.26,par:240,
  brief:'Blind. No pins, no cutaway. The plug, the pick and your ears are all you have.',
  how:['The pick stops where the pin stops. Watch the front view for how far the plug has turned and listen for each set.']},
 {id:10,name:'The vault door',n:7,types:['spool','mushroom','serrated','spool','std','mushroom','spool'],seed:113,mode:'blind',tol:.24,par:360,
  brief:'Seven pins, blind, a tight window and four kinds of security pin.',
  how:['There is nothing new to learn. Breathe, count the clicks and keep your tension light.']},
];
const TYPES=['std','spool','mushroom','serrated'];
function randomSpec(seed,n,diff,mode){
  const r=Shear.rng(seed*7919+n*13+diff);
  const types=[];for(let i=0;i<n;i++){let t='std';if(diff>0&&r()<.35+.15*diff)t=['spool','spool','mushroom','serrated'][Math.floor(r()*4)];types.push(t);}
  return {id:0,name:'Random lock #'+seed,n,types,seed,mode,tol:[.42,.32,.27,.23][diff],easy:diff===0?1:0,par:60+n*25*(1+diff),brief:'A lock made from seed '+seed+'. Share the link: everyone gets the same lock.',how:[]};
}
root.LEVELS={PICK,randomSpec};
})(window);

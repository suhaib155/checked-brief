// The brief of 22 December 2026 and its recorded test results. The page shows this
// copy, with a clear label, only when the live data doesn't answer.
const SWAP=[['Bitcoin, from the second source','Bitcoin is at $48,201, up 0.2% since the last brief.'],['Ether, from the second source','Ether is at $1,561, up 1.0% since the last brief.']];
const MOODHEAD='Crypto mood sits at 12 out of 100, lower than 58 of the last 90 days';
// old and wrong: what the checks said. ms: time for no answer, old, wrong. does: what readers got. owner: start of the alert.
const S=[
 {k:'oracle',n:'Price contracts',full:'Chainlink price contracts on Ethereum',old:'9.3 hours old, limit 75 minutes',wrong:'BTC at $480,938 is 970% away from the day before',ms:[963,3,3],does:SWAP,head:MOODHEAD,owner:'Prices: switched to the backup source.'},
 {k:'dex',n:'Exchange pools',full:'Uniswap pools on Ethereum',old:'3.0 hours old, limit 5 minutes',wrong:'Off by 10.1%, limit 1.5%',ms:[1085,7,4],does:[],owner:'Price backup: not usable right now.'},
 {k:'supply',n:'Dollar tokens',full:'USDT and USDC contracts on Ethereum',old:'3.0 hours old, limit 5 minutes',wrong:'A 40% change in one day is not believable',ms:[1004,2,2],does:[['Dollar tokens, last good reading','USDT and USDC on Ethereum total $126.6 billion, down $155 million in 24 hours. The largest single issue was $100 million of USDC (last good reading, 22 Dec, 22:01 UTC).']],owner:'Dollar tokens: used the last good reading from 22 Dec, 22:01 UTC.'},
 {k:'chain',n:'Network',full:"Ethereum's latest block",old:'3.0 hours old, limit 5 minutes',wrong:'A base fee of 1,000,000 gwei is outside 0 to 2,000',ms:[1001,3,2],does:[['Ethereum base fee, last good reading',"Ethereum's base fee is 0.31 gwei, so a plain transfer costs about $0.01 (last good reading, 22 Dec, 22:01 UTC)."]],owner:'Ethereum base fee: used the last good reading from 22 Dec, 22:01 UTC.'},
 {k:'cftc',n:'Futures',full:'CFTC Commitments of Traders',old:'46 days old, limit 12 days',wrong:'One side adds up to more than all open contracts',ms:[1013,3,2],does:[['Hedge funds in CME bitcoin futures, last good reading','Leveraged funds, mostly hedge funds, hold 2,942 more short than long contracts in CME bitcoin futures, 253 more than the report before (last good reading, 16 Dec, 21:00 UTC).']],owner:'Futures positions: used the last good reading from 16 Dec, 21:00 UTC.'},
 {k:'treasury',n:'US rates',full:'US Treasury par yield curve',old:'12 days old, limit 5 days',wrong:'A 10 year yield of 50.20% is outside the believable range',ms:[996,2,2],does:[['10 year US yield, last good reading','The 10 year US Treasury yield closed at 5.02% on 22 Dec, unchanged. The 2 year is at 4.85% (last good reading, 22 Dec, 21:00 UTC).']],owner:'10 year US yield: used the last good reading from 22 Dec, 21:00 UTC.'},
 {k:'register',n:'Filings',full:'Federal Register',old:'34 days old, limit 6 days',wrong:'Filings came back without titles or dates',ms:[1081,3,2],does:[['US filings, left out','No filings are shown until the source is right again.']],owner:'Filings: left out of the brief.'},
 {k:'mood',n:'Mood',full:'Alternative.me Fear and Greed Index',old:'6 days old, limit 30 hours',wrong:'A score of 512 is outside 0 to 100',ms:[1002,3,2],does:[['Fear and Greed Index, last good reading','The Fear and Greed Index from Alternative.me is at 12 out of 100 (Extreme Fear), 2 below the day before (last good reading, 22 Dec, 00:00 UTC).']],owner:'Fear and Greed Index: used the last good reading from 22 Dec, 00:00 UTC.'}];
const DRAFTS={
Telegram:`Daily market brief, 22 Dec

Bitcoin is up 7.0% to $48,094

• Bitcoin is at $48,094, up 7.0% in 24 hours.
• Ether is at $1,563, up 5.7% in 24 hours.
• USDT and USDC on Ethereum total $126.6 billion, down $149 million in 24 hours. The largest single issue was $100 million of USDC.
• Leveraged funds, mostly hedge funds, hold 2,942 more short than long contracts in CME bitcoin futures, 253 more than the report before (positions on 16 Dec).
• The 10 year US Treasury yield closed at 5.02% on 22 Dec, unchanged. The 2 year is at 4.85%.
• The Fear and Greed Index from Alternative.me is at 12 out of 100 (Extreme Fear), 2 below the day before.
• Ethereum's base fee is 0.53 gwei, so a plain transfer costs about $0.02.

Checked 22 Dec, 22:09 UTC. 8 of 8 sources passed. Information only, not advice.`,
X:`Bitcoin is up 7.0% to $48,094.

Bitcoin: $48,094 (up 7.0%)
Ether: $1,563 (up 5.7%)
10 year US yield: 5.02%
Fear and Greed (Alternative.me): 12 (down 2)

Checked 22 Dec, 22:09 UTC. Not advice.`};
const BTC=[[0,44953],[26,45013],[51,44945],[76,44824],[97,45088],[111,45329],[128,45584],[147,45826],[167,45580],[185,45321],[187,45057],[189,44810],[214,44836],[239,44859],[263,45122],[266,45351],[284,45581],[290,45352],[316,45430],[318,45671],[344,45471],[351,45205],[363,45433],[371,45187],[396,45094],[404,45322],[430,45413],[455,45527],[458,45259],[483,45133],[509,44977],[517,45210],[543,45282],[563,45545],[564,45991],[565,46509],[569,46268],[571,46621],[575,46886],[581,47226],[588,47603],[592,47887],[594,47646],[600,48094]];
const ETH=[[0,1479],[15,1487],[26,1479],[46,1487],[71,1487],[74,1479],[95,1488],[112,1496],[117,1504],[129,1512],[134,1504],[159,1503],[164,1494],[183,1483],[184,1474],[186,1465],[189,1457],[190,1466],[195,1457],[205,1465],[214,1457],[217,1449],[242,1451],[261,1460],[267,1467],[272,1475],[288,1467],[313,1472],[314,1480],[334,1472],[359,1470],[373,1462],[398,1467],[401,1475],[425,1467],[439,1475],[454,1467],[462,1475],[474,1467],[484,1458],[509,1463],[515,1471],[540,1478],[546,1486],[555,1478],[559,1487],[559,1495],[560,1504],[565,1521],[567,1512],[570,1520],[575,1530],[581,1520],[582,1529],[586,1537],[594,1546],[599,1555],[600,1563]];

const ORDER=['oracle','dex','supply','chain','cftc','treasury','register','mood'];
const L=(id,source,label,big,unit,move,rank,text,asOf)=>({id,source,label,big,unit,move,rank,text,asOf,status:'ok',note:''});
const r=(n,of,words)=>({n,of,words});
export const brief={
  run:'2026-12-22T22:09:02.024Z',headline:'Bitcoin is up 7.0% to $48,094',passed:8,total:8,filingState:'ok',filings:[],
  hash:'edaa1b010633d89979583ea44aa2a68e5291ebbd7ab11ba36d7c1df7a8fac1b1',
  lines:[
    L('btc','oracle','Bitcoin','$48,094','','up 7.0%',r(88,90,'Bigger than 88 of the last 90 daily moves'),'Bitcoin is at $48,094, up 7.0% in 24 hours.','2026-12-22T21:51:47.000Z'),
    L('eth','oracle','Ether','$1,563','','up 5.7%',r(85,90,'Bigger than 85 of the last 90 daily moves'),'Ether is at $1,563, up 5.7% in 24 hours.','2026-12-22T22:05:35.000Z'),
    L('mood','mood','Fear and Greed Index','12','out of 100, Extreme Fear','down 2',r(58,90,'Lower than 58 of the last 90 days'),'','2026-12-22T00:00:00.000Z'),
    L('cftc','cftc','Hedge funds in CME bitcoin futures','2,942','contracts net short','up 253',r(5,52,'Bigger than 5 of the last 52 report changes'),'','2026-12-16T21:00:00.000Z'),
    L('supply','supply','Dollar tokens','$126.6B','','down $149M',null,'USDT and USDC on Ethereum total $126.6 billion, down $149 million in 24 hours. The largest single issue was $100 million of USDC.','2026-12-22T22:08:47.000Z'),
    L('treasury','treasury','10 year US yield','5.02%','','flat',r(0,90,''),'','2026-12-22T21:00:00.000Z'),
    L('chain','chain','Ethereum base fee','0.53','gwei','',null,"Ethereum's base fee is 0.53 gwei, so a plain transfer costs about $0.02.",'2026-12-22T22:08:47.000Z')],
  spark:{btc:BTC,eth:ETH},drafts:{telegram:DRAFTS.Telegram,x:DRAFTS.X},
  guard:{numbers:['48,094','7.0','24','1,563','5.7','126.6','149','100','2,942','253','16','10','2','5.02','4.85','0','22','12','58','90','0.53','0.02','2026','09','8']},
  sources:Object.fromEntries(S.map(s=>[s.k,{name:s.full,short:s.n,pass:true}])),
};
// Same shape as the live test: what failed, what readers got, what the owner was told.
export function test(source,fault){
  const f=['down','old','wrong'].indexOf(fault),s=S.find(x=>x.k===source),said=['Error 503, after 2 tries',s.old,s.wrong][f];
  const clash=source==='dex'&&f===2,fails=clash?{dex:said,oracle:said}:{[source]:said};
  const warn='Published with a warning, because the second source disagrees.';
  return {
    recorded:true,took:s.ms[f],passed:8-Object.keys(fails).length,total:8,
    caught:ORDER.filter(k=>fails[k]).map(k=>`${S.find(x=>x.k===k).n}: ${fails[k]}`),failed:Object.keys(fails),
    changed:clash?[['Bitcoin, sources disagree','$48,094. '+warn],['Ether, sources disagree','$1,563. '+warn]]:s.does,
    headline:clash?MOODHEAD:s.head,alerts:[clash?`Prices: published with a warning. ${s.full}: ${said}.`:`${s.owner} ${s.full}: ${said}.`],held:false,
  };
}

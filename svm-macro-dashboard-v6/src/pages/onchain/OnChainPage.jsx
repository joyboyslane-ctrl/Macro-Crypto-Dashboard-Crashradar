import { useState, useCallback } from "react";
import { AreaChart, Area, BarChart, Bar, ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts";
import T from "@/lib/theme";
import { fmt } from "@/lib/format";

function Card({ children, style = {} }) {
  return <div style={{ background: T.bg2, border: `1px solid ${T.border}`, borderRadius: 12, ...style }}>{children}</div>;
}

const ONCHAIN_COINS={
  BTC:{name:"Bitcoin",color:"#f7931a",basePrice:67420,mcap:1280,supply:19.7e6,halvingCycle:true},
  ETH:{name:"Ethereum",color:"#627eea",basePrice:3580,mcap:430,supply:120e6,halvingCycle:false},
  BNB:{name:"BNB",color:"#f3ba2f",basePrice:412,mcap:88,supply:145e6,halvingCycle:false},
  SOL:{name:"Solana",color:"#9945ff",basePrice:148,mcap:76,supply:580e6,halvingCycle:false},
  XRP:{name:"XRP",color:"#00aae4",basePrice:0.52,mcap:68,supply:57e9,halvingCycle:false},
  DOGE:{name:"Dogecoin",color:"#c2a633",basePrice:0.142,mcap:44,supply:144e9,halvingCycle:false},
  ADA:{name:"Cardano",color:"#0033ad",basePrice:0.44,mcap:22,supply:35e9,halvingCycle:false},
  AVAX:{name:"Avalanche",color:"#e84142",basePrice:34.2,mcap:18,supply:440e6,halvingCycle:false},
  LINK:{name:"Chainlink",color:"#2a5ada",basePrice:14.8,mcap:14,supply:587e6,halvingCycle:false},
  DOT:{name:"Polkadot",color:"#e6007a",basePrice:7.2,mcap:12,supply:1.4e9,halvingCycle:false},
};

function genData(coinKey,days=365*3){
  const cfg=ONCHAIN_COINS[coinKey];
  const data=[];const now=Date.now();
  let price=cfg.basePrice*0.18,mvrv=0.9,sopr=0.99,nvt=50,hr=coinKey==="BTC"?220:null;
  let addr=cfg.mcap*8000;
  const cyclePos=i=>{const d=i%(365*4);return Math.sin((d/(365*4))*Math.PI*2-Math.PI/2)*0.5+0.5;};
  for(let i=days;i>=0;i--){
    const t=new Date(now-i*86400e3);
    const dateStr=t.toLocaleDateString("en",{month:"short",day:"numeric",year:"2-digit"});
    const cp=cyclePos(days-i);
    const trend=cfg.halvingCycle?cp:(0.3+Math.sin((days-i)/280)*0.35+Math.sin((days-i)/90)*0.1);
    price=Math.max(cfg.basePrice*0.05,price*(1+(Math.random()-0.482)*0.04+(trend-0.5)*0.003));
    mvrv=Math.max(0.4,Math.min(6.5,mvrv*0.98+(0.7+trend*3.2)*0.02+(Math.random()-0.5)*0.08));
    sopr=Math.max(0.97,Math.min(1.04,sopr*0.97+(1+(mvrv-2)*0.005)*0.03+(Math.random()-0.5)*0.004));
    nvt=Math.max(15,Math.min(150,nvt*0.96+(30+mvrv*20)*0.04+(Math.random()-0.5)*3));
    if(hr!==null)hr=Math.max(100,hr*(1+(Math.random()-0.46)*0.008+0.0004));
    addr=Math.max(addr*0.4,addr*(1+(Math.random()-0.48)*0.02+trend*0.001));
    const exchFlow=(mvrv-2.0)*400+(Math.random()-0.5)*600;
    const issuance=cfg.halvingCycle?((days-i)>365*2?450*365:900*365):cfg.supply*0.003;
    const sf=cfg.halvingCycle?(cfg.supply/issuance):null;
    const sfModelPrice=sf?Math.exp(Math.log(sf)*3.3-0.3):null;
    data.push({date:dateStr,ts:t.getTime(),price,mvrv,sopr,nvt,hashrate:hr,
      activeAddr:Math.round(addr),exchangeFlow:Math.round(exchFlow),sf,sfModelPrice});
  }
  const prices=data.map(d=>d.price);
  const ma=(arr,i,n)=>{if(i<n-1)return null;let s=0;for(let j=i-n+1;j<=i;j++)s+=arr[j];return s/n;};
  let rEma=prices[0];const kR=2/(365+1);
  data.forEach((d,i)=>{
    rEma=prices[i]*kR+rEma*(1-kR);
    d.realizedPrice=rEma;
    const ma365=ma(prices,i,Math.min(365,i+1))??rEma;
    d.balancedPrice=Math.max(rEma*0.35,rEma-Math.abs(rEma-ma365)*0.9);
    d.terminalPrice=rEma*21*0.62;
    if(cfg.halvingCycle){d.ma111=ma(prices,i,111);d.ma350x2=ma(prices,i,350)!=null?ma(prices,i,350)*2:null;}
  });
  return data;
}
const CACHE={};
function getData(k){if(!CACHE[k])CACHE[k]=genData(k);return CACHE[k];}

const RANGE_DAYS={"3M":90,"6M":180,"1Y":365,"2Y":730,"3Y":1095};

// ── MVRV Z-SCORE PANEL ───────────────────────────────────────────────────────
function MvrvPanel({data,coin,cfg}){
  const withZ=data.map((d,i,arr)=>{
    const w=arr.slice(Math.max(0,i-364),i+1).map(x=>x.mvrv);
    const mean=w.reduce((s,v)=>s+v,0)/w.length;
    const std=Math.sqrt(w.reduce((s,v)=>s+(v-mean)**2,0)/w.length)||0.01;
    return{...d,mvrvZ:+((d.mvrv-mean)/std).toFixed(3)};
  });
  const last=withZ.at(-1);const zVal=last?.mvrvZ??0;
  const zColor=zVal>7?"#ff2244":zVal>4?T.orange:zVal>0?T.yellow:zVal>-1.5?T.green:"#00ffcc";
  const zSignal=zVal>7?"EXTREME TOP":zVal>4?"OVERHEATED":zVal>0?"NEUTRAL":zVal>-1.5?"VALUE ZONE":"DEEP VALUE";
  const TT=({active,payload,label})=>{
    if(!active||!payload?.length)return null;
    const z=payload.find(p=>p.dataKey==="mvrvZ")?.value;
    const m=payload.find(p=>p.dataKey==="mvrv")?.value;
    const zc=z>7?"#ff2244":z>4?T.orange:z>0?T.yellow:T.green;
    return<div style={{background:T.bg3,border:`1px solid ${T.border2}`,borderRadius:8,padding:"10px 14px",fontSize:11,lineHeight:1.8}}>
      <div style={{color:T.text2,marginBottom:4}}>{label}</div>
      <div>MVRV: <b style={{color:cfg.color,fontFamily:"monospace"}}>{m?.toFixed(3)}</b></div>
      <div>Z-Score: <b style={{color:zc,fontFamily:"monospace"}}>{z?.toFixed(3)}</b></div>
    </div>;
  };
  return(
    <Card style={{padding:24}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:4}}>
            <div style={{width:4,height:22,borderRadius:2,background:T.blue}}/>
            <span style={{fontSize:16,fontWeight:800,color:T.text0,letterSpacing:"-0.02em"}}>MVRV Z-Score</span>
            <span style={{fontSize:11,color:cfg.color,background:cfg.color+"22",padding:"2px 8px",borderRadius:4,fontWeight:700}}>{cfg.name}</span>
          </div>
          <div style={{fontSize:11,color:T.text2,maxWidth:580,lineHeight:1.5}}>Z &gt; 7 = every BTC cycle top. Z &lt; −1.5 = generational bottoms. Bars = Z-score coloured by zone, line = raw MVRV.</div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:11,color:T.text2,marginBottom:2}}>Z-Score Now</div>
          <div style={{fontSize:28,fontWeight:900,color:zColor,fontFamily:"monospace",lineHeight:1}}>{zVal.toFixed(2)}</div>
          <span style={{fontSize:10,color:zColor,background:zColor+"22",padding:"3px 10px",borderRadius:12,fontWeight:800,marginTop:4,display:"inline-block"}}>{zSignal}</span>
        </div>
      </div>
      <div style={{display:"flex",gap:14,marginBottom:10,flexWrap:"wrap"}}>
        {[["Z>7","#ff2244","Top"],["Z 4–7",T.orange,"Hot"],["Z 0–4",T.yellow,"Neutral"],["Z −1.5–0",T.green,"Value"],["Z<−1.5","#00ffcc","Deep"]].map(([l,c,s])=>(
          <div key={l} style={{display:"flex",alignItems:"center",gap:5}}><div style={{width:10,height:10,borderRadius:2,background:c+"88"}}/><span style={{fontSize:10,color:T.text2}}><b style={{color:c}}>{l}</b> {s}</span></div>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={130}>
        <BarChart data={withZ} barSize={3} margin={{left:0,right:50,top:4,bottom:0}}>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false}/>
          <XAxis dataKey="date" hide/>
          <YAxis tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} width={38} domain={["auto","auto"]}/>
          <ReferenceLine y={7} stroke="#ff2244" strokeDasharray="4 3" strokeWidth={1} label={{value:"7",fill:"#ff2244",fontSize:8,position:"right"}}/>
          <ReferenceLine y={4} stroke={T.orange} strokeDasharray="4 3" strokeWidth={1} label={{value:"4",fill:T.orange,fontSize:8,position:"right"}}/>
          <ReferenceLine y={0} stroke={T.text2} strokeDasharray="2 4" strokeWidth={0.8}/>
          <ReferenceLine y={-1.5} stroke="#00ffcc" strokeDasharray="4 3" strokeWidth={1} label={{value:"-1.5",fill:"#00ffcc",fontSize:8,position:"right"}}/>
          <Bar dataKey="mvrvZ" radius={[1,1,0,0]}>
            {withZ.map((d,i)=>{const z=d.mvrvZ;const c=z>7?"#ff2244":z>4?T.orange:z>0?T.yellow:z>-1.5?T.green:"#00ffcc";return<Cell key={i} fill={c+"cc"}/>;})}</Bar>
          <Tooltip content={<TT/>}/>
        </BarChart>
      </ResponsiveContainer>
      <ResponsiveContainer width="100%" height={90}>
        <AreaChart data={withZ} margin={{left:0,right:50,top:0,bottom:0}}>
          <defs><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={T.blue} stopOpacity={0.4}/><stop offset="100%" stopColor={T.blue} stopOpacity={0}/></linearGradient></defs>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border} vertical={false}/>
          <XAxis dataKey="date" tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} interval={Math.floor(withZ.length/7)}/>
          <YAxis tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} width={38}/>
          <ReferenceLine y={3.7} stroke={T.red} strokeDasharray="4 3" strokeWidth={1}/>
          <ReferenceLine y={1.0} stroke={T.green} strokeDasharray="4 3" strokeWidth={1}/>
          <Area type="monotone" dataKey="mvrv" stroke={T.blue} strokeWidth={2} fill="url(#mg)" dot={false}/>
          <Tooltip content={<TT/>}/>
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
}

// ── PI CYCLE TOP PANEL ───────────────────────────────────────────────────────
function PiCyclePanel({data,coin,range}){
  const isBTC=coin==="BTC";
  const btcData=isBTC?data:getData("BTC").slice(-RANGE_DAYS[range]);
  const crosses=[];
  for(let i=1;i<btcData.length;i++){
    const p=btcData[i-1],c=btcData[i];
    if(p.ma111!=null&&p.ma350x2!=null&&c.ma111!=null&&c.ma350x2!=null){
      if(p.ma111<p.ma350x2&&c.ma111>=c.ma350x2)crosses.push({date:c.date,type:"TOP",price:c.price});
      if(p.ma111>p.ma350x2&&c.ma111<=c.ma350x2)crosses.push({date:c.date,type:"BOTTOM",price:c.price});
    }
  }
  const last=btcData.at(-1);
  const gap=last?.ma111!=null&&last?.ma350x2!=null?((last.ma111/last.ma350x2-1)*100):null;
  const gapColor=gap==null?T.text2:Math.abs(gap)<3?"#ff4466":gap>0?T.orange:T.green;
  const TT=({active,payload,label})=>{
    if(!active||!payload?.length)return null;
    return<div style={{background:T.bg3,border:`1px solid ${T.border2}`,borderRadius:8,padding:"10px 14px",fontSize:11,lineHeight:1.8}}>
      <div style={{color:T.text2,marginBottom:4}}>{label}</div>
      {payload.map(p=><div key={p.dataKey}><span style={{color:p.color}}>▮</span> {p.name}: <b style={{fontFamily:"monospace",color:p.color}}>${p.value>=1?fmt(p.value,0):p.value?.toFixed(4)}</b></div>)}
    </div>;
  };
  return(
    <Card style={{padding:24}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:4}}>
            <div style={{width:4,height:22,borderRadius:2,background:"#ff6b35"}}/>
            <span style={{fontSize:16,fontWeight:800,color:T.text0,letterSpacing:"-0.02em"}}>Pi Cycle Top</span>
            <span style={{fontSize:11,color:"#f7931a",background:"#f7931a22",padding:"2px 8px",borderRadius:4,fontWeight:700}}>BTC Only</span>
            {!isBTC&&<span style={{fontSize:10,color:T.text2,background:T.bg3,padding:"2px 8px",borderRadius:4}}>Showing BTC data</span>}
          </div>
          <div style={{fontSize:11,color:T.text2,maxWidth:600,lineHeight:1.5}}>111-DMA crossing above 2×350-DMA = cycle top signal (fired Dec 2013, Dec 2017, Apr 2021).</div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:11,color:T.text2,marginBottom:2}}>111-DMA vs 2×350-DMA</div>
          <div style={{fontSize:20,fontWeight:900,color:gapColor,fontFamily:"monospace"}}>{gap!=null?(gap>0?"+":"")+gap.toFixed(2)+"%":"–"}</div>
          <span style={{fontSize:10,color:gapColor,background:gapColor+"22",padding:"3px 10px",borderRadius:12,fontWeight:800,marginTop:4,display:"inline-block"}}>
            {gap==null?"–":Math.abs(gap)<3?"⚠ NEAR CROSS":gap>0?"111 > 2×350":"111 < 2×350"}
          </span>
        </div>
      </div>
      {crosses.length>0&&(
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
          {crosses.slice(-3).map((ev,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:6,background:ev.type==="TOP"?T.redDim:T.greenDim,border:`1px solid ${ev.type==="TOP"?T.red:T.green}44`,borderRadius:8,padding:"5px 12px"}}>
              <span style={{fontSize:12}}>{ev.type==="TOP"?"🔴":"🟢"}</span>
              <div><div style={{fontSize:10,fontWeight:700,color:ev.type==="TOP"?T.red:T.green}}>{ev.type}</div><div style={{fontSize:10,color:T.text2}}>{ev.date} · <span style={{fontFamily:"monospace"}}>${fmt(ev.price,0)}</span></div></div>
            </div>
          ))}
        </div>
      )}
      <div style={{display:"flex",gap:18,marginBottom:10}}>
        {[["Price","#00d4aa","0"],["111-DMA","#ff6b35","0"],["2×350-DMA","#8b5cf6","5 3"]].map(([l,c,d])=>(
          <div key={l} style={{display:"flex",alignItems:"center",gap:6}}><svg width={26} height={8}><line x1="0" y1="4" x2="26" y2="4" stroke={c} strokeWidth={2} strokeDasharray={d}/></svg><span style={{fontSize:10,color:T.text2}}>{l}</span></div>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={270}>
        <ComposedChart data={btcData} margin={{left:0,right:16,top:4,bottom:0}}>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
          <XAxis dataKey="date" tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} interval={Math.floor(btcData.length/8)}/>
          <YAxis tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} width={68} tickFormatter={v=>"$"+(v>=1000?(v/1000).toFixed(0)+"K":v.toFixed(0))}/>
          <Tooltip content={<TT/>}/>
          <Area type="monotone" dataKey="price" fill="#00d4aa08" stroke="#00d4aa" strokeWidth={1.5} dot={false} name="BTC Price"/>
          <Line type="monotone" dataKey="ma111" stroke="#ff6b35" strokeWidth={2.2} dot={false} name="111-DMA" connectNulls/>
          <Line type="monotone" dataKey="ma350x2" stroke="#8b5cf6" strokeWidth={2.2} dot={false} name="2×350-DMA" connectNulls strokeDasharray="6 3"/>
          {crosses.map((ev,i)=><ReferenceLine key={i} x={ev.date} stroke={ev.type==="TOP"?T.red:T.green} strokeWidth={1} strokeDasharray="3 4" label={{value:ev.type==="TOP"?"▲":"▼",fill:ev.type==="TOP"?T.red:T.green,fontSize:9,position:"top"}}/>)}
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

// ── STOCK-TO-FLOW PANEL ──────────────────────────────────────────────────────
function StockToFlowPanel({data,coin,range}){
  const isBTC=coin==="BTC";
  const btcData=isBTC?data:getData("BTC").slice(-RANGE_DAYS[range]);
  const sfData=btcData.filter(d=>d.sfModelPrice!=null);
  const last=sfData.at(-1);
  const sfRatio=last?last.price/last.sfModelPrice:null;
  const sfCol=sfRatio==null?T.text2:sfRatio>2?"#ff2244":sfRatio>1.4?T.red:sfRatio>1.1?T.orange:sfRatio<0.6?"#00ffcc":sfRatio<0.85?T.green:T.yellow;
  const sfLbl=sfRatio==null?"–":sfRatio>2?"EXTREME OV.":sfRatio>1.4?"OVERVALUED":sfRatio>1.1?"ABOVE MODEL":sfRatio<0.6?"DEEP UNDER":sfRatio<0.85?"UNDERVALUED":"ON MODEL";
  const TT=({active,payload,label})=>{
    if(!active||!payload?.length)return null;
    const pr=payload.find(p=>p.dataKey==="price")?.value;
    const mo=payload.find(p=>p.dataKey==="sfModelPrice")?.value;
    const ra=pr&&mo?(pr/mo).toFixed(2):null;
    const rc=ra>2?"#ff2244":ra>1.4?T.red:ra>1.1?T.orange:ra<0.6?"#00ffcc":ra<0.85?T.green:T.yellow;
    return<div style={{background:T.bg3,border:`1px solid ${T.border2}`,borderRadius:8,padding:"10px 14px",fontSize:11,lineHeight:1.8}}>
      <div style={{color:T.text2,marginBottom:4}}>{label}</div>
      <div>Price: <b style={{color:T.green,fontFamily:"monospace"}}>${pr>=1?fmt(pr,0):pr?.toFixed(4)}</b></div>
      <div>S2F Model: <b style={{color:T.yellow,fontFamily:"monospace"}}>${mo>=1?fmt(mo,0):mo?.toFixed(4)}</b></div>
      {ra&&<div>Ratio: <b style={{color:rc,fontFamily:"monospace"}}>{ra}×</b></div>}
    </div>;
  };
  return(
    <Card style={{padding:24}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:4}}>
            <div style={{width:4,height:22,borderRadius:2,background:T.yellow}}/>
            <span style={{fontSize:16,fontWeight:800,color:T.text0,letterSpacing:"-0.02em"}}>Stock-to-Flow Model</span>
            <span style={{fontSize:11,color:"#f7931a",background:"#f7931a22",padding:"2px 8px",borderRadius:4,fontWeight:700}}>BTC Only</span>
            {!isBTC&&<span style={{fontSize:10,color:T.text2,background:T.bg3,padding:"2px 8px",borderRadius:4}}>Showing BTC data</span>}
          </div>
          <div style={{fontSize:11,color:T.text2,maxWidth:600,lineHeight:1.5}}>PlanB S2F: supply ÷ annual issuance. Model price = e^(ln(SF)×3.3−0.3). Log scale. Colour = deviation from model.</div>
        </div>
        <div style={{display:"flex",gap:10}}>
          {[["S2F Ratio",last?.sf?.toFixed(1)??"–",T.text0],["Model $",last?.sfModelPrice?"$"+fmt(last.sfModelPrice,0):"–",T.yellow],["P/Model",sfRatio?sfRatio.toFixed(2)+"×":"–",sfCol]].map(([l,v,c])=>(
            <div key={l} style={{background:T.bg3,borderRadius:8,padding:"10px 14px",textAlign:"center",minWidth:88}}>
              <div style={{fontSize:9,color:T.text2,fontWeight:700,marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>{l}</div>
              <div style={{fontSize:15,fontWeight:900,color:c,fontFamily:"monospace"}}>{v}</div>
            </div>
          ))}
          <div style={{background:T.bg3,borderRadius:8,padding:"10px 14px",textAlign:"center",minWidth:100,display:"flex",flexDirection:"column",justifyContent:"center"}}>
            <div style={{fontSize:9,color:T.text2,fontWeight:700,marginBottom:4,textTransform:"uppercase",letterSpacing:"0.06em"}}>Signal</div>
            <span style={{fontSize:11,color:sfCol,background:sfCol+"22",padding:"3px 8px",borderRadius:8,fontWeight:800}}>{sfLbl}</span>
          </div>
        </div>
      </div>
      <div style={{display:"flex",gap:14,flexWrap:"wrap",marginBottom:10}}>
        {[["P/M>2","#ff2244"],["P/M 1.4–2",T.red],["P/M 1.1–1.4",T.orange],["P/M 0.85–1.1",T.yellow],["P/M 0.6–0.85",T.green],["P/M<0.6","#00ffcc"]].map(([l,c])=>(
          <div key={l} style={{display:"flex",alignItems:"center",gap:5}}><div style={{width:8,height:8,borderRadius:"50%",background:c}}/><span style={{fontSize:9,color:T.text2}}>{l}</span></div>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={sfData} margin={{left:0,right:16,top:4,bottom:0}}>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
          <XAxis dataKey="date" tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} interval={Math.floor(sfData.length/8)}/>
          <YAxis tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} width={72} scale="log" domain={["auto","auto"]} tickFormatter={v=>"$"+(v>=1000?(v/1000).toFixed(0)+"K":v>=1?fmt(v,0):v.toFixed(3))}/>
          <Tooltip content={<TT/>}/>
          <Line type="monotone" dataKey="price" stroke="#00d4aa" strokeWidth={2} dot={false} name="BTC Price"/>
          <Line type="monotone" dataKey="sfModelPrice" stroke={T.yellow} strokeWidth={2} strokeDasharray="7 3" dot={false} name="S2F Model" connectNulls/>
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

// ── PRICE MODELS PANEL ───────────────────────────────────────────────────────
function PriceModelsPanel({data,coin,cfg}){
  const last=data.at(-1);
  if(!last)return null;
  const{price:p,realizedPrice:rp,balancedPrice:bp,terminalPrice:tp}=last;
  const zone=p<bp?{lbl:"BELOW BALANCED — Deep Accum.",col:"#00ffcc"}:p<rp?{lbl:"BELOW REALIZED — Value Zone",col:T.green}:p<tp?{lbl:"ABOVE REALIZED — Bull Market",col:T.yellow}:{lbl:"ABOVE TERMINAL — Overextended",col:T.red};
  const TT=({active,payload,label})=>{
    if(!active||!payload?.length)return null;
    const get=key=>payload.find(pp=>pp.dataKey===key)?.value;
    return<div style={{background:T.bg3,border:`1px solid ${T.border2}`,borderRadius:8,padding:"10px 14px",fontSize:11,lineHeight:1.9,minWidth:200}}>
      <div style={{color:T.text2,fontWeight:600,marginBottom:6}}>{label}</div>
      {[["price","Price",cfg.color],["terminalPrice","Terminal",T.red],["realizedPrice","Realized","#00d4aa"],["balancedPrice","Balanced",T.purple]].map(([k,n,c])=>
        get(k)!=null?<div key={k}><span style={{color:c}}>▮</span> {n}: <b style={{fontFamily:"monospace",color:c}}>${get(k)>=1?fmt(get(k),0):get(k)?.toFixed(5)}</b></div>:null)}
    </div>;
  };
  const pctFrom=m=>m?((p/m-1)*100).toFixed(1):null;
  return(
    <Card style={{padding:24}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14,flexWrap:"wrap",gap:10}}>
        <div>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:4}}>
            <div style={{width:4,height:22,borderRadius:2,background:cfg.color}}/>
            <span style={{fontSize:16,fontWeight:800,color:T.text0,letterSpacing:"-0.02em"}}>Price Models</span>
            <span style={{fontSize:11,color:cfg.color,background:cfg.color+"22",padding:"2px 8px",borderRadius:4,fontWeight:700}}>{cfg.name}</span>
          </div>
          <div style={{fontSize:11,color:T.text2,maxWidth:600,lineHeight:1.5}}>
            <b style={{color:"#00d4aa"}}>Realized</b> = avg holder cost basis (365d EMA). &nbsp;<b style={{color:T.purple}}>Balanced</b> = deep value floor. &nbsp;<b style={{color:T.red}}>Terminal</b> = Realized×21×0.62 — IntoTheCryptoverse cycle top model.
          </div>
        </div>
        <div style={{background:zone.col+"18",border:`1px solid ${zone.col}44`,borderRadius:10,padding:"10px 16px",textAlign:"center",flexShrink:0}}>
          <div style={{fontSize:9,color:T.text2,fontWeight:700,marginBottom:3,textTransform:"uppercase",letterSpacing:"0.06em"}}>Current Zone</div>
          <div style={{fontSize:12,fontWeight:800,color:zone.col,maxWidth:200}}>{zone.lbl}</div>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:16}}>
        {[[" Price",p,cfg.color,null,"Market price"],["Terminal",tp,T.red,pctFrom(tp),"×21×0.62 top model"],["Realized",rp,"#00d4aa",pctFrom(rp),"Avg cost basis"],["Balanced",bp,T.purple,pctFrom(bp),"Deep value floor"]].map(([l,v,c,pct,sub])=>{
          const pv=pct!=null?parseFloat(pct):null;
          return<div key={l} style={{background:T.bg3,borderRadius:10,padding:"12px 14px",border:`1px solid ${T.border}`}}>
            <div style={{fontSize:9,color:T.text2,fontWeight:700,marginBottom:5,textTransform:"uppercase",letterSpacing:"0.06em"}}>{l}</div>
            <div style={{fontSize:17,fontWeight:900,color:c,fontFamily:"monospace",marginBottom:3}}>{v>=1?"$"+fmt(v,0):"$"+v?.toFixed(5)}</div>
            {pv!=null&&<div style={{fontSize:10,color:pv>=0?T.green:T.red,fontWeight:700}}>{pv>=0?"▲ +":"▼ "}{pct}%</div>}
            <div style={{fontSize:9,color:T.text2,marginTop:3}}>{sub}</div>
          </div>;
        })}
      </div>
      <div style={{display:"flex",gap:18,marginBottom:10,flexWrap:"wrap"}}>
        {[[cfg.name,cfg.color,"0"],["Terminal",T.red,"7 3"],["Realized","#00d4aa","0"],["Balanced",T.purple,"3 3"]].map(([l,c,d])=>(
          <div key={l} style={{display:"flex",alignItems:"center",gap:6}}><svg width={26} height={8}><line x1="0" y1="4" x2="26" y2="4" stroke={c} strokeWidth={2} strokeDasharray={d}/></svg><span style={{fontSize:10,color:T.text2}}>{l}</span></div>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data} margin={{left:0,right:16,top:4,bottom:0}}>
          <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={cfg.color} stopOpacity={0.25}/><stop offset="100%" stopColor={cfg.color} stopOpacity={0.02}/></linearGradient></defs>
          <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
          <XAxis dataKey="date" tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} interval={Math.floor(data.length/8)}/>
          <YAxis tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} width={72} tickFormatter={v=>"$"+(v>=1000?(v/1000).toFixed(0)+"K":v>=1?fmt(v,0):v.toFixed(4))}/>
          <Tooltip content={<TT/>}/>
          <Area type="monotone" dataKey="terminalPrice" fill="#ff446610" stroke="none"/>
          <Line type="monotone" dataKey="terminalPrice" stroke={T.red} strokeWidth={2} strokeDasharray="7 3" dot={false} name="Terminal" connectNulls/>
          <Line type="monotone" dataKey="realizedPrice" stroke="#00d4aa" strokeWidth={2} dot={false} name="Realized" connectNulls/>
          <Line type="monotone" dataKey="balancedPrice" stroke={T.purple} strokeWidth={2} strokeDasharray="3 3" dot={false} name="Balanced" connectNulls/>
          <Area type="monotone" dataKey="price" fill="url(#pg)" stroke={cfg.color} strokeWidth={2.5} dot={false} name={cfg.name+" Price"}/>
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

// ── MAIN ON-CHAIN APP ────────────────────────────────────────────────────────
export default function OnChainPage(){
  const[coin,setCoin]=useState("BTC");
  const[metric,setMetric]=useState("mvrv");
  const[range,setRange]=useState("1Y");
  const cfg=ONCHAIN_COINS[coin];
  const allData=getData(coin);
  const data=allData.slice(-RANGE_DAYS[range]);
  const last=data.at(-1);

  const metrics={
    mvrv:{label:"MVRV Ratio",color:T.blue,btcOnly:false},
    sopr:{label:"SOPR",color:T.green,btcOnly:false},
    nvt:{label:"NVT Signal",color:T.orange,btcOnly:false},
    hashrate:{label:"Hashrate",color:T.purple,btcOnly:true},
    activeAddr:{label:"Active Addr.",color:T.yellow,btcOnly:false},
    exchangeFlow:{label:"Exch. Netflow",color:T.red,btcOnly:false},
  };
  const em=(metrics[metric]?.btcOnly&&coin!=="BTC")?"mvrv":metric;
  const m=metrics[em];
  const fmtV=(v,k)=>{
    if(v==null)return"N/A";
    if(k==="activeAddr")return(v/1000).toFixed(0)+"K";
    if(k==="hashrate")return v.toFixed(0)+" EH/s";
    if(k==="exchangeFlow")return(v>0?"+":"")+v.toLocaleString();
    return typeof v==="number"?v.toFixed(v<10?3:1):v;
  };
  const getSig=(k,v)=>{
    if(v==null)return{txt:"N/A",col:T.text2};
    if(k==="mvrv")return v>3.7?{txt:"SELL",col:T.red}:v>2.4?{txt:"CAUTION",col:T.orange}:v>1?{txt:"NEUTRAL",col:T.yellow}:{txt:"BUY",col:T.green};
    if(k==="sopr")return v>1.005?{txt:"PROFIT",col:T.orange}:v<0.995?{txt:"LOSS SELL",col:T.red}:{txt:"BREAK-EVEN",col:T.green};
    if(k==="nvt")return v>90?{txt:"OVERVAL.",col:T.red}:v<45?{txt:"UNDERVAL.",col:T.green}:{txt:"FAIR",col:T.yellow};
    if(k==="exchangeFlow")return v<-200?{txt:"ACCUM.",col:T.green}:v>200?{txt:"DISTRIB.",col:T.red}:{txt:"NEUTRAL",col:T.yellow};
    return{txt:"–",col:T.text2};
  };
  const sig=getSig(em,last?.[em]);
  const refLines={
    mvrv:[{y:3.7,color:T.red,l:"Top"},{y:1.0,color:T.green,l:"Buy"}],
    sopr:[{y:1.0,color:T.text2,l:"0"}],
    nvt:[{y:90,color:T.red,l:"Over"},{y:45,color:T.green,l:"Healthy"}],
    exchangeFlow:[{y:0,color:T.text2,l:"0"}],
  };

  return(
    <div style={{minHeight:"100vh",background:T.bg0,color:T.text0,fontFamily:"sans-serif"}}>
      <style>{`*{box-sizing:border-box;margin:0;padding:0}::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-thumb{background:#1f2d45;border-radius:2px}`}</style>

      {/* Header */}
      <div style={{background:T.bg1,borderBottom:`1px solid ${T.border}`,padding:"14px 20px",display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",position:"sticky",top:0,zIndex:50}}>
        <div style={{width:28,height:28,background:`linear-gradient(135deg,#00d4aa,#00a8ff)`,borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:900,color:"#000",flexShrink:0}}>M</div>
        <span style={{fontSize:15,fontWeight:800,color:T.text0,letterSpacing:"-0.04em",fontFamily:"monospace"}}>MARCO<span style={{color:"#00d4aa"}}>.</span></span>
        <span style={{fontSize:13,color:T.text2,marginLeft:4}}>On-Chain Analytics</span>
        <div style={{marginLeft:"auto",display:"flex",gap:6,flexWrap:"wrap"}}>
          {Object.entries(ONCHAIN_COINS).map(([k,v])=>(
            <button key={k} onClick={()=>setCoin(k)} style={{padding:"5px 11px",borderRadius:7,border:`1px solid ${coin===k?v.color:T.border}`,background:coin===k?v.color+"22":"transparent",color:coin===k?v.color:T.text2,fontSize:11,fontWeight:coin===k?800:500,cursor:"pointer",display:"flex",alignItems:"center",gap:4}}>
              <span style={{width:5,height:5,borderRadius:"50%",background:v.color,display:"inline-block"}}/>
              {k}
            </button>
          ))}
        </div>
      </div>

      <div style={{padding:20,display:"flex",flexDirection:"column",gap:16,maxWidth:1600,margin:"0 auto"}}>

        {/* Range + price */}
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
          <span style={{fontSize:11,color:T.text2,fontWeight:700}}>Range:</span>
          {["3M","6M","1Y","2Y","3Y"].map(r=>(
            <button key={r} onClick={()=>setRange(r)} style={{padding:"4px 11px",borderRadius:6,border:`1px solid ${range===r?cfg.color:T.border}`,background:range===r?cfg.color+"22":"transparent",color:range===r?cfg.color:T.text2,fontSize:11,fontWeight:700,cursor:"pointer"}}>{r}</button>
          ))}
          <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:12,color:T.text2}}>{cfg.name}</span>
            <span style={{fontSize:16,fontWeight:900,color:cfg.color,fontFamily:"monospace"}}>${last?.price<1?last?.price?.toFixed(4):fmt(last?.price)}</span>
          </div>
        </div>

        {/* Metric cards */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:8}}>
          {Object.entries(metrics).map(([k,v])=>{
            const isBtcOnly=v.btcOnly&&coin!=="BTC";
            const isActive=em===k;
            const val=last?.[k];
            const s=getSig(k,val);
            return(
              <div key={k} onClick={()=>!isBtcOnly&&setMetric(k)} style={{background:isActive?v.color+"12":isBtcOnly?T.bg1:T.bg2,border:`1px solid ${isActive?v.color+"99":T.border}`,borderRadius:10,padding:"12px 14px",cursor:isBtcOnly?"not-allowed":"pointer",opacity:isBtcOnly?0.38:1,transition:"all .15s"}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                  <div style={{fontSize:9,color:isActive?v.color:T.text2,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",lineHeight:1.3}}>{v.label}</div>
                  {isBtcOnly&&<span style={{fontSize:8,color:T.text2,background:T.bg3,padding:"1px 5px",borderRadius:3,fontWeight:700,height:"fit-content"}}>BTC</span>}
                </div>
                <div style={{fontSize:16,fontWeight:900,color:isActive?v.color:T.text0,fontFamily:"monospace",marginBottom:4}}>{isBtcOnly?"–":fmtV(val,k)}</div>
                {!isBtcOnly&&<span style={{fontSize:9,color:s.col,background:s.col+"22",padding:"2px 6px",borderRadius:3,fontWeight:700}}>{s.txt}</span>}
              </div>
            );
          })}
        </div>

        {/* Main metric chart */}
        <Card style={{padding:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14,flexWrap:"wrap",gap:10}}>
            <div>
              <div style={{fontSize:14,fontWeight:800,color:T.text0,marginBottom:3}}>{m.label} <span style={{fontSize:11,color:T.text2,fontWeight:400}}>{cfg.name}</span></div>
            </div>
            <div style={{textAlign:"right"}}>
              <div style={{fontSize:20,fontWeight:900,color:m.color,fontFamily:"monospace"}}>{fmtV(last?.[em],em)}</div>
              <span style={{fontSize:10,color:sig.col,background:sig.col+"22",padding:"3px 10px",borderRadius:12,fontWeight:700}}>{sig.txt}</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data}>
              <defs><linearGradient id="og" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={m.color} stopOpacity={0.3}/><stop offset="100%" stopColor={m.color} stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke={T.border}/>
              <XAxis dataKey="date" tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} interval={Math.floor(data.length/8)}/>
              <YAxis tick={{fill:T.text2,fontSize:9}} axisLine={false} tickLine={false} width={58}/>
              {(refLines[em]||[]).map(r=><ReferenceLine key={r.y} y={r.y} stroke={r.color} strokeDasharray="4 4" label={{value:r.l,fill:r.color,fontSize:9,position:"insideBottomRight"}}/>)}
              <Area type="monotone" dataKey={em} stroke={m.color} strokeWidth={2} fill="url(#og)" dot={false}/>
              <Tooltip contentStyle={{background:T.bg3,border:`1px solid ${T.border}`,borderRadius:8,fontSize:11}}/>
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        {/* MVRV comparison */}
        <Card style={{padding:20}}>
          <div style={{fontSize:13,fontWeight:800,color:T.text0,marginBottom:14}}>MVRV Comparison — Top 10</div>
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {Object.entries(ONCHAIN_COINS).map(([k,v])=>{
              const mv=getData(k).at(-1).mvrv;
              const col=mv>3.7?T.red:mv>2.4?T.orange:mv>1?T.yellow:T.green;
              return(
                <div key={k} style={{display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:11,fontWeight:700,color:v.color,minWidth:36}}>{k}</span>
                  <div style={{flex:1,height:7,background:T.border,borderRadius:4,overflow:"hidden"}}>
                    <div style={{width:Math.min(100,(mv/5)*100)+"%",height:"100%",background:col,borderRadius:4}}/>
                  </div>
                  <span style={{fontSize:11,fontFamily:"monospace",color:col,fontWeight:700,minWidth:30,textAlign:"right"}}>{mv.toFixed(2)}</span>
                  <span style={{fontSize:9,color:col,background:col+"22",padding:"1px 6px",borderRadius:3,fontWeight:700,minWidth:60,textAlign:"center"}}>{mv>3.7?"SELL":mv>2.4?"CAUTION":mv>1?"HOLD":"BUY"}</span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* ── 4 Standalone Panels ── */}
        <MvrvPanel data={data} coin={coin} cfg={cfg}/>
        <PiCyclePanel data={data} coin={coin} range={range}/>
        <StockToFlowPanel data={data} coin={coin} range={range}/>
        <PriceModelsPanel data={data} coin={coin} cfg={cfg}/>

      </div>
    </div>
  );
}

"use strict";
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const icon = name => '<svg class="i" aria-hidden="true"><use href="#'+name+'"/></svg>';
const pressed = (button, active) => button.setAttribute("aria-pressed", String(active));

// The decorative field is drawn once at the current viewport size.
function drawSilk() {
  const canvas = $("#silk");
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(width * scale / 1440, height * scale / 900);
  if (width <= 760) ctx.setTransform(width * scale / 1080,0,0,height * scale / 1540,-245 * width * scale / 1080, height * scale * .406);
  const colors = ["#7373ff","#9d79ff","#b084ff","#9582ff","#6364fe","#7863fa","#a778f1"];
  function sweep(count, curve, density) {
    for(let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const gradient = ctx.createLinearGradient(0,0,1440,0);
      colors.forEach((color,index) => gradient.addColorStop(index/(colors.length-1),color));
      ctx.strokeStyle = gradient;
      ctx.globalAlpha = density * (.35 + .65 * Math.pow(Math.cos(t*5),2));
      ctx.lineWidth = i%5 ? .86 : 1.48;
      ctx.beginPath();
      ctx.moveTo(-40,curve[0](t));
      for (const points of curve.slice(1)) ctx.bezierCurveTo(...points(t));
      ctx.stroke();
    }
  }
  sweep(105, [
    t => 703+t*170,
    t => [240, 882-t*57, 415, 832-t*80, 705, 601+t*125],
    t => [1000, 366+t*250, 1200, 242+t*450, 1490, 380+t*207]
  ],.16);
  sweep(130, [
    t => 830+t*64,
    t => [277,809-t*70,449,862-t*220,770,653+t*22],
    t => [1083,449+t*140,1180,836-t*285,1490,623-t*400]
  ],.125);
  sweep(72, [
    t => 767+t*65,
    t => [293,923-t*140,407,650-t*3,728,593+t*130],
    t => [1082,530+t*283,1298,478+t*311,1490,329+t*238]
  ],.16);
}
new ResizeObserver(drawSilk).observe($("#silk"));

const stage = $("#training");
const fields = {weight:{min:2.5,max:200,step:2.5,unit:"千克"},reps:{min:1,max:40,step:1,unit:"次"}};
// The phone and detail view always read the same in-memory trial.
const initial = {weight:60, reps:8, state:0};
const demo = {...initial, step:"active", started:Date.now()};
const examples = [
  {
    feeling:"还剩 2 次余力", color:"#6250d9", tint:"#efedff",
    bpm:[142,141,139,135,130,126,123,120,118,115,113,112,110],
    observation:"一分钟回落 32 次/分，接近模拟对照的 30 次/分。"
  },
  {
    feeling:"还剩 2 次余力", color:"#bc481f", tint:"#fff0e6",
    bpm:[166,165,163,160,156,153,150,147,145,142,140,138,136],
    observation:"组末心率比模拟对照高 22 次/分。先多休息，再确认呼吸和动作控制。"
  },
  {
    feeling:"最后一次吃力", color:"#a34187", tint:"#fcecf7",
    bpm:[144,144,142,143,141,139,138,137,137,135,134,133,132],
    observation:"一分钟只回落 12 次/分，模拟对照为 30 次/分。到达参考休息时长后仍可继续休息。"
  },
  {
    feeling:"已力竭", color:"#136c78", tint:"#e3f5f5",
    bpm:[143,140,137,132,127,123,119,115,112,111,109,108,107],
    observation:"心率已回落，但不能据此判断可以继续。休息后自行决定是否结束卧推。"
  }
];
// Fictional plan: first set 60 kg × 8, same 8-rep goal, 120 s reference rest.
// Only a prior successful set can supply a lower load. Heart rate cannot generate kg.
function recommendation({weight,reps,state}) {
  const shortfall = 8-reps;
  const action = "先复核，再确认下一组";
  if (state===3) return {action, why:"第 "+reps+" 次已力竭。先休息，再确认是否继续和下一组重量。"};
  if (state===1) return {action:"继续休息 · 暂停加重", why:shortfall>0
    ? "距目标还差 "+shortfall+" 次，心率也偏高。先休息，再复核重量。"
    : "完成 "+reps+" 次。先别加重，休息后再确认能否继续。"};
  if (shortfall>0) {
    if (weight>60) return {action:"下一组降低负重", target:"60 kg × 8 次", why:"还差 "+shortfall+" 次达标。休息并确认后，可参考首组完成的 60 kg。"};
    return {action, why:"比目标少 "+shortfall+" 次。先休息，确认是否需要调低重量或调整次数。"};
  }
  if (state===2) return {action:"继续休息 · 暂停加重", why:"末次吃力，心率回落较慢。可延长休息，复核后再决定是否继续。"};
  if (weight>60) return {action, why:"比首组增加 "+(weight-60)+" kg。先核对实际重量和感受，再决定是否沿用。"};
  return {action:"保持负荷", target:weight+" kg × 8 次", why:reps>8
    ? "比目标多做 "+(reps-8)+" 次。保留余力，下一组按原目标次数练。"
    : "已完成目标，还有余力。休息后确认状态，保持本组重量。"};
}

const scenarios = all(".scenarios button");
const choices = all(".choices button");
const y = bpm => 8 + (168 - bpm) * 1.32;
const line = samples => samples.map((bpm,i) => (i ? "L" : "M") + (6+i*29) + " " + y(bpm)).join(" ");
$("#typical").setAttribute("d",line([144,144,142,139,136,132,129,125,123,121,118,116,114]));
function showAnalysis() {
  const {weight,reps,state} = demo;
  const sample = examples[state];
  const {action,target,why} = recommendation(demo);
  const end = sample.bpm[sample.bpm.length-1];
  scenarios.forEach((button,i) => pressed(button,i===state));
  for (const el of [stage,$("#analysis")]) el.style.setProperty("--tone",sample.color);
  $("#analysis").style.setProperty("--tint",sample.tint);
  const actual = weight+" 千克 × "+reps+" 次";
  $("#saved p").textContent = actual;
  $("#effort").textContent = sample.feeling;
  $("#recovery").textContent = "60 秒后 "+end+" BPM";
  $("#target").textContent = target || "";
  $("#target").hidden = !target;
  $("#action").textContent = action;
  $("#why").textContent = why;
  $("#reportLabel").textContent = {active:"试练示例 · 模拟数据",confirm:"待保存 · 示例预览",saved:"你的试练 · 模拟心率"}[demo.step];
  $("#performed").textContent = "卧推 · "+actual;
  $("#feeling").textContent = sample.feeling;
  $("#range").textContent = sample.bpm[0]+" → "+end;
  const path = line(sample.bpm);
  $("#curve").setAttribute("d",path);
  $("#area").setAttribute("d",path+"L354 96H6Z");
  $("#last").setAttribute("cy",y(end));
  $("#decision").textContent = target ? action+" · "+target : action;
  $("#explanation").textContent = why+" "+sample.observation;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("#curve").animate([{strokeDasharray:"0 1"},{strokeDasharray:"1 1"}],{duration:480,easing:"ease-out"});
  }
}
function setMode(mode) {
  for (const button of all("[data-mode]")) pressed(button,button.dataset.mode===mode);
  $("#focus").hidden = mode !== "focus" || demo.step!=="active";
  $("#sets").hidden = mode !== "sets";
  $("#saved").hidden = mode!=="focus" || demo.step!=="saved";
  $(".exercise").hidden = demo.step==="saved" && mode==="focus";
  $("#backToReport").hidden = demo.step!=="saved";
  $("#working").hidden = demo.step!=="active";
  $("#confirm").hidden = demo.step!=="confirm";
}
for (const button of all("[data-mode]")) button.onclick = () => setMode(button.dataset.mode);
function updateValues() {
  showAnalysis();
  choices.forEach((button,i)=>pressed(button,i===demo.state));
  for (const stepper of all(".stepper")) {
    const key = stepper.dataset.field;
    const value = demo[key];
    const field = fields[key];
    stepper.querySelector("output").textContent = value+" "+field.unit;
    stepper.firstElementChild.disabled = value <= field.min;
    stepper.lastElementChild.disabled = value >= field.max;
  }
  $(".values div:last-child b").textContent = demo.reps;
  $(".watchData").textContent = demo.weight+" 千克 × "+demo.reps+" 次";
  $("#sets tbody").innerHTML = "<tr><td>1</td><td>60 千克</td><td>8 次</td></tr><tr><td>2</td><td>"+demo.weight+" 千克</td><td>"+demo.reps+" 次</td></tr><tr><td>3</td><td>待完成</td><td>·</td></tr>";
}
for (const stepper of all(".stepper")) {
  const key = stepper.dataset.field;
  const field = fields[key];
  stepper.querySelectorAll("button").forEach((button,i) => {
    button.onclick = () => {
      demo[key] = Math.max(field.min,Math.min(field.max,demo[key]+(i?field.step:-field.step)));
      updateValues();
    };
  });
}
function tick() {
  const seconds = Math.floor((Date.now()-demo.started)/1000);
  const resting = demo.step === "saved";
  const time = resting ? 60 : 1112 + seconds;
  const bpm = resting ? examples[demo.state].bpm.at(-1) : [128,128,129,130,129,128,127,126,127][seconds%9];
  for (const node of all(".bpm")) node.textContent = bpm;
  for (const node of all(".elapsed")) node.textContent = [Math.floor(time/60),time%60].map(n=>String(n).padStart(2,"0")).join(":");
}
function renderStep(step) {
  demo.step = stage.dataset.step = step;
  if (step === "active") {
    Object.assign(demo,initial,{started:Date.now()});
  }
  $("#exerciseTitle").textContent = {active:"杠铃卧推",confirm:"核对本组",saved:"本组已保存"}[step];
  $(".watchLabel").textContent = {active:"杠铃卧推",confirm:"核对本组",saved:"组后 60 秒"}[step];
  $("#hint").textContent = {active:"交互演示 · 使用模拟训练数据",confirm:"目标 8 次 · 调整实做数据，选择模拟状态",saved:"模拟组后 60 秒 · 仅供体验，不调用 AI"}[step];
  $("#group").textContent = step === "saved" ? "休息中" : "第 2 / 3 组";
  $("#try").innerHTML = step === "active" ? icon("Play")+" 试练一组" : icon("RotateCcw")+" 重新演示";
  setMode("focus");
  updateValues();
  tick();
}
function goToStep(step) {
  renderStep(step);
  const control = $(step === "active" ? "#working button" : step === "confirm" ? "#confirm button" : "#seeAnalysis");
  control.focus({preventScroll:true});
  stage.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
}
$("#try").onclick = () => goToStep(demo.step==="active"?"confirm":"active");
for (const button of all("[data-action]")) button.onclick = () => goToStep(demo.step==="active"?"confirm":"saved");
$("#backToReport").onclick = () => setMode("focus");
$("#edit").onclick = $("#adjust").onclick = () => goToStep("confirm");
choices.forEach((button,i)=>button.onclick=()=>{
  demo.state = i;
  updateValues();
});
scenarios.forEach((button,i)=>button.onclick=()=>{
  demo.state = i;
  if (demo.step==="active") demo.reps = i===3 ? 6 : 8;
  updateValues();
  tick();
});
renderStep("active");
setInterval(tick,1000);

for (const topic of all(".topics button")) {
  topic.onclick = () => {
    for (const button of all(".topics button")) {
      pressed(button,button===topic);
      $("#"+button.getAttribute("aria-controls")).hidden = button!==topic;
    }
    if (innerWidth<=760) $(".showroom").scrollIntoView({block:"nearest"});
  };
}
const analysisTab = $('[aria-controls="analysis"]');
for (const link of all('a[href="#features"]')) link.onclick = () => {
  if ($("#analysis").hidden) analysisTab.click();
};

$("#seeAnalysis").onclick = () => {
  if ($("#analysis").hidden) analysisTab.click();
};

const workouts=[[7,6,5],[7,7,6],[8,7,7],[8,8,8]];
const totals=workouts.map(sets=>sets.reduce((a,b)=>a+b,0));
const dates=["11/24","12/01","12/08","12/15"];
function showSession(index) {
  all(".chart button").forEach((button,i)=>pressed(button,i===index));
  $(".summary b").textContent=dates[index]+" · 60 千克";
  $(".summary span").textContent=index ? "比上次多做 "+(totals[index]-totals[index-1])+" 次" : "首次记录";
  $("#progress tbody").innerHTML=workouts[index].map((reps,i)=>"<tr><td>第 "+(i+1)+" 组</td><td>60 千克</td><td>"+reps+" 次</td></tr>").join("");
}
totals.forEach((total,index)=>{
  const bar=document.createElement("button");
  bar.innerHTML=total+" 次<i style='height:"+total*4+"px'></i>"+dates[index];
  bar.onclick=()=>showSession(index);
  $(".chart").append(bar);
});
showSession(3);
const conversation=[
  ["昨天练了什么？","昨天练了胸部，共 9 组。杠铃卧推、上斜哑铃卧推、绳索夹胸各 3 组。"],
  ["前天呢？","前天练了背部，共 8 组。高位下拉和坐姿划船各 4 组。"],
  ["昨天卧推最后一组做了几次？","昨天杠铃卧推最后一组是 60 千克，做了 8 次。"]
];
let turn=0;
function showChat() {
  $("#answers").replaceChildren();
  for(const pair of conversation.slice(Math.max(0,turn-1),turn+1)) {
    pair.forEach((text,i)=>{
      const line=document.createElement("p");
      line.className=i?"reply":"question";
      line.textContent=text;
      $("#answers").append(line);
    });
  }
  $("#coach .ask").textContent=turn===conversation.length-1 ? "重新开始" : "追问「"+conversation[turn+1][0]+"」";
}
$("#coach .ask").onclick=()=>{turn=(turn+1)%conversation.length;showChat();};
showChat();

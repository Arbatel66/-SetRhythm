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
const demo = {step:"active",weight:60,reps:8,started:Date.now()};
function setMode(mode) {
  for (const button of all("[data-mode]")) pressed(button,button.dataset.mode===mode);
  $("#focus").hidden = mode !== "focus";
  $("#sets").hidden = mode !== "sets";
}
for (const button of all("[data-mode]")) button.onclick = () => setMode(button.dataset.mode);
function updateValues() {
  for (const stepper of all(".stepper")) {
    const key = stepper.dataset.field;
    const value = demo[key];
    const field = fields[key];
    stepper.querySelector("output").textContent = value+" "+field.unit;
    stepper.firstElementChild.disabled = value <= field.min;
    stepper.lastElementChild.disabled = value >= field.max;
  }
  const value = demo.weight+" 千克 × "+demo.reps+" 次";
  $(".watchData").textContent = value;
  $("#saved p").textContent = value;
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
  const time = resting ? seconds : 1112 + seconds;
  const bpm = resting ? Math.max(94,128-Math.round(seconds*.65)) : [128,128,129,130,129,128,127,126,127][seconds%9];
  for (const node of all(".bpm")) node.textContent = bpm;
  for (const node of all(".elapsed")) node.textContent = [Math.floor(time/60),time%60].map(n=>String(n).padStart(2,"0")).join(":");
}
function renderStep(step) {
  demo.step = stage.dataset.step = step;
  if (step === "active") Object.assign(demo,{weight:60,reps:8});
  if (step !== "confirm") demo.started = Date.now();
  $("#working").hidden = step !== "active";
  $("#confirm").hidden = step !== "confirm";
  $("#saved").hidden = step !== "saved";
  $("#exerciseTitle").textContent = {active:"杠铃卧推",confirm:"核对本组",saved:"本组已保存"}[step];
  $(".watchLabel").textContent = {active:"杠铃卧推",confirm:"核对本组",saved:"组间休息"}[step];
  $("#hint").textContent = {active:"交互演示 · 使用模拟训练数据",confirm:"调整实际重量和次数，然后保存本组",saved:"已记录第 2 组 · 点按「组表」查看记录"}[step];
  $("#group").textContent = step === "saved" ? "休息中" : "第 2 / 3 组";
  $("#try").innerHTML = step === "active" ? icon("Play")+" 试练一组" : icon("RotateCcw")+" 重新演示";
  setMode("focus");
  updateValues();
  tick();
}
function goToStep(step) {
  renderStep(step);
  const control = $(step === "active" ? "#working button" : step === "confirm" ? "#confirm button" : "#saved button");
  control.focus({preventScroll:true});
  stage.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
}
$("#try").onclick = () => goToStep(demo.step==="active"?"confirm":"active");
for (const button of all("[data-action]")) button.onclick = () => goToStep(({active:"confirm",confirm:"saved",saved:"active"})[demo.step]);
updateValues();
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
const selected = new Set();
const normalize = value => value.toLowerCase().replace(/\s/g,"");
const query = $("#query");
const results = $("#results");
const favorites = ["杠铃平板卧推","腿举","上斜史密斯机卧推","绳索面拉"];
function rank(name) {
  const index = favorites.indexOf(name);
  return index<0 ? favorites.length : index;
}
const catalog = exercises.slice().sort(([a],[b]) => rank(a)-rank(b));
function showSelection() {
  $("#clear").disabled = !selected.size;
  $("#picked").textContent = selected.size ? "已选 "+selected.size+" 个 · "+[...selected].join("、") : "点按动作，加入示例计划";
  $("#picked").title = $("#picked").textContent;
}
function showResults() {
  const q=normalize(query.value);
  const matching = (term) => normalize(term).includes(q);
  const rows=catalog.filter(row=>row.some(matching));
  if (!q) rows.sort(([a],[b])=>Number(selected.has(b))-Number(selected.has(a)));
  $("#count").textContent = rows.length+" 个动作";
  const fragment = document.createDocumentFragment();
  for(const [name,...aliases] of rows) {
    const button = document.createElement("button");
    const title = document.createElement("strong");
    const subtitle = document.createElement("small");
    title.textContent = name;
    subtitle.textContent = aliases.sort((a,b)=>Number(matching(b))-Number(matching(a))).slice(0,3).join(" · ");
    button.append(title,subtitle);
    function mark() {
      pressed(button,selected.has(name));
      button.querySelector("svg")?.remove();
      button.insertAdjacentHTML("beforeend",icon(selected.has(name)?"CircleCheck":"Plus"));
    }
    button.onclick = () => {
      if(selected.has(name)) selected.delete(name);
      else selected.add(name);
      mark();
      showSelection();
    };
    mark();
    fragment.append(button);
  }
  if(!rows.length) {
    const message=document.createElement("p");
    message.textContent="没有匹配的动作，换个名称试试。";
    fragment.append(message);
  }
  results.replaceChildren(fragment);
  results.scrollTop=0;
  showSelection();
}
query.oninput = showResults;
for(const example of all(".examples button")) example.onclick = () => {
  query.value = example.textContent;
  showResults();
};
$("#clear").onclick = () => { selected.clear(); query.value=""; showResults(); };
showResults();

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

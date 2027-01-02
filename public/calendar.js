// FullCalendar handles month boundaries, local time and pointer interactions.
const calendarTypes={day:"timeGridDay",week:"timeGridWeek",month:"dayGridMonth"}
let layout="month"
let calendar,targetMinute=null
const nowMinutes=()=>new Date().getHours()*60+new Date().getMinutes()
const durationOf=x=>Number.isInteger(x.duration)&&x.duration>0?x.duration:25
const shortDate = date => new Intl.DateTimeFormat(appLocale(), { month: "short", day: "numeric" }).format(date)
const weekdayName = date => new Intl.DateTimeFormat(appLocale(), { weekday: "short" }).format(date)
function dayStart(key){return new Date(key+"T00:00:00")}
function wallMinutes(d){return d.getHours()*60+d.getMinutes()}
function stopCalendar(){
  const pos=document.querySelector("#agenda .fc-timegrid-body")?.parentElement?.scrollTop
  calendar?.destroy()
  calendar=null
  return pos
}
function goDay(date){
  day.value=iso(date)
  layout="day"
  const earliest=state.items.filter(x=>x.date===day.value&&x.time).map(x=>mins(x.time))
  targetMinute=earliest.length?Math.min(...earliest):day.value===iso()?nowMinutes():540
  render()
}
function eventsForDay(items, date) {
  return items.filter(item => item.date === date && item.time)
    .sort((a, b) => a.time.localeCompare(b.time));
}
function timetable(items){
 const selected=eventsForDay(items, day.value)
 return '<div class="schedule"><div id="agenda"></div></div>'+
  (selected.length?'<h2>'+shortDate(dayStart(day.value))+' · '+tr('当日安排')+'</h2>'+selected.map(card).join(""):"")
}
function timing(start,end){
 const nextDay=new Date(start);nextDay.setDate(start.getDate()+1)
 const startMinute=wallMinutes(start)
 const last=iso(start)===iso(end)?wallMinutes(end):iso(nextDay)===iso(end)&&wallMinutes(end)===0?1440:-1
 return {date:iso(start),time:hhmm(startMinute),duration:last-startMinute}
}
function scheduleAt(date,duration){
 if(duration<=0)return alert(tr("请将安排放在同一天内"))
 const start=wallMinutes(date)
 edit(null,2)
 $("date").value=iso(date)
 $("time").value=hhmm(start)
 $("duration").value=Math.min(duration,1440-start)
 $("title").focus()
}
async function reschedule(info){
 const event=info.event
 const timingData=timing(event.start,event.end)
 if(timingData.duration<=0||clash(mins(timingData.time),timingData.date,event.id,timingData.duration)){
   info.revert()
   return alert(tr("请选择同一天内没有冲突的时段"))
 }
 const ok=await change(s=>{
   const x=s.items.find(item=>item.id===event.id)
   if(!x)throw Error(tr("记录已更新"))
   Object.assign(x,timingData)
 })
 if(!ok)info.revert()
}
function bindCalendar(oldScroll){
 const month=layout==="month"
 document.querySelectorAll("[data-layout]").forEach(b=>{
   b.classList.toggle("active",layout===b.dataset.layout)
   b.onclick=()=>{layout=b.dataset.layout;render()}
 })
 const start=dayStart(day.value)
 const events=state.items.filter(x=>x.date&&x.time).map(x=>{
   const from=new Date(x.date+"T"+x.time)
   const end=new Date(from)
   end.setMinutes(end.getMinutes()+durationOf(x))
   return {id:x.id,title:x.title,start:from,end,editable:x.kind!==3,
    classNames:[x.kind===3?"finished":"tone-"+(Number(x.color)||0)]}
 })
 const sameDay=(a,b)=>iso(a)===iso(b)
 const currentWeek=new Date()
 currentWeek.setDate(currentWeek.getDate()-(currentWeek.getDay()+6)%7)
 const inWeek=new Date(currentWeek)
 inWeek.setDate(inWeek.getDate()+7)
 const currentRange=layout==="day"?day.value===iso():day.value>=iso(currentWeek)&&day.value<iso(inWeek)
 const firstMinute=targetMinute??(currentRange?nowMinutes():540)
 const scroll=oldScroll!=null&&targetMinute==null?oldScroll:null
 targetMinute=null
 calendar=new FullCalendar.Calendar($("agenda"),{
   initialView:calendarTypes[layout],initialDate:start,locale:appLanguage.toLowerCase(),firstDay:1,
   headerToolbar:false,nowIndicator:true,allDaySlot:false,events,editable:true,
   eventOverlap:false,selectOverlap:false,selectable:!month,selectMirror:true,
   navLinks:month,navLinkDayClick:date=>goDay(date),
   dayMaxEvents:3,moreLinkText:n=>copyForLanguage("另 "+n+" 项", "+"+n+" more", "+"+n+" lagi"),fixedWeekCount:false,
   moreLinkClick:arg=>goDay(arg.date),
   height:window.innerWidth<680?540:Math.max(560,Math.min(910,window.innerHeight-224)),
   windowResize:()=>calendar?.setOption('height',window.innerWidth<680?540:Math.max(560,Math.min(910,window.innerHeight-224))),
   slotDuration:"00:15",snapDuration:"00:15",scrollTime:hhmm(Math.max(0,firstMinute-90))+":00",
   slotLabelInterval:"01:00",slotLabelFormat:{hour:"2-digit",minute:"2-digit",hour12:false},
   dayHeaderContent:arg=>{
     const label=weekdayName(arg.date)
     if(month)return label
     const button=document.createElement("button")
     button.className="dayHead"
     button.innerHTML=label+" <b>"+arg.date.getDate()+"</b>"
     if (layout === "week") button.append(...calendarGoal(arg.date))
     button.onclick=()=>goDay(arg.date)
     return {domNodes:[button]}
   },
   dayCellContent:arg=>String(arg.date.getDate()),
   dayCellDidMount:arg=>{
     if (!month) return
     const top = arg.el.querySelector(".fc-daygrid-day-top")
     if (top && appLanguage === "zh-CN") {
       const label = lunarLabel(iso(arg.date))
       top.after(element("small", label.text, label.special ? "lunar lunar-special" : "lunar"))
     }
     const goals = calendarGoal(arg.date)
     if (!top || !goals.length) return
     top.classList.add("has-calendar-goal")
     top.append(...goals)
   },
   eventTimeFormat:{hour:"2-digit",minute:"2-digit",hour12:false},
   displayEventEnd:!month,eventMinHeight:21,
   eventDidMount:arg=>{
     if(!arg.event.start)return
     const item=state.items.find(x=>x.id===arg.event.id)
     if(item?.kind===2&&!month)arg.el.append(pomodoroButton(item.title,item))
     const end=arg.event.end
     arg.el.title=arg.event.title+" · "+hhmm(wallMinutes(arg.event.start))+(end?"–"+hhmm(sameDay(arg.event.start,end)?wallMinutes(end):1440):"")
   },
   dateClick:info=>{
     if(month)return goDay(info.date)
     const n=wallMinutes(info.date)
     if(!clash(n,iso(info.date),null,Math.min(25,1440-n)))scheduleAt(info.date,25)
     else alert(tr("这个时段已有安排，请选择其他时间"))
   },
   select:info=>{
     calendar.unselect()
     if(month||info.end-info.start<=900000)return
     scheduleAt(info.start,timing(info.start,info.end).duration)
   },
   eventClick:info=>edit(state.items.find(x=>x.id===info.event.id)),
   eventDrop:reschedule,eventResize:reschedule,
   eventAllow:(range,ev)=>month||timing(range.start,range.end).duration>0,
   datesSet:info=>{
      const start=info.view.currentStart, end=new Date(info.view.currentEnd.getTime()-1)
      $("range").textContent=layout==="month"?new Intl.DateTimeFormat(appLocale(), {year:"numeric",month:"long"}).format(start):
       layout==="day"?shortDate(start)+" "+weekdayName(start):shortDate(start)+" – "+shortDate(end)
   }
 })
 calendar.render()
 if(scroll!=null){
   const scroller=document.querySelector("#agenda .fc-timegrid-body")?.parentElement
   if(scroller)scroller.scrollTop=scroll
 }
}

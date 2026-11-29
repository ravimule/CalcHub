import { n, out, sel, tool, txt, type Tool } from '../engine'

const DAY = 86_400_000
export const calendarField = (key: string, label: string, defaultValue: string) => ({
  ...txt(key, label, defaultValue), type: 'date' as const,
})
const clockField = (key: string, label: string, defaultValue: string) => ({
  ...txt(key, label, defaultValue), type: 'time' as const,
})

export function parseDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) throw Error('Enter a date between years 0001 and 9999.')
  const date = new Date(value + 'T00:00:00Z')
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) throw Error('Enter a valid calendar date.')
  return +date / DAY
}
export function dayString(day: number) {
  const date = new Date(day * DAY)
  if (!Number.isFinite(+date) || date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) throw Error('The result is outside years 0001–9999.')
  return date.toISOString().slice(0, 10)
}
const localNow = new Date()
export const todayString = [localNow.getFullYear(), String(localNow.getMonth() + 1).padStart(2, '0'), String(localNow.getDate()).padStart(2, '0')].join('-')
const today = parseDay(todayString)
const reference = calendarField('reference', 'Reference date', todayString)
const birth = calendarField('birth', 'Date of birth', '1995-07-14')
const start = calendarField('start', 'Start date', todayString)
const end = calendarField('end', 'End date', dayString(today + 30))

function leap(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}
function anniversary(original: string, year: number) {
  const monthDay = original.slice(5)
  return String(year).padStart(4,'0') + '-' + (monthDay === '02-29' && !leap(year) ? '02-28' : monthDay)
}
function minutes(time: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('Enter a 24-hour time in hours and minutes.')
  return Number(time.slice(0,2)) * 60 + Number(time.slice(3))
}
function zoneFormatter(zone: string) {
  try {
    return new Intl.DateTimeFormat('en-GB', {timeZone: zone, year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  } catch { throw Error('Enter a time zone recognised by this browser, such as Europe/London.') }
}
function zoneWallTime(format: Intl.DateTimeFormat, instant: number) {
  const parts = Object.fromEntries(format.formatToParts(instant).map(p => [p.type,p.value]))
  return Date.parse(parts.year.padStart(4,'0') + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute + ':' + parts.second + 'Z')
}
// Discover offsets on both sides of a potential clock transition. Round-trip each
// candidate so a skipped or repeated wall-clock time cannot silently shift.
function toInstant(date: string, time: string, zone: string, overlap: string) {
  const wall = parseDay(date) * DAY + minutes(time) * 60_000
  const fmt = zoneFormatter(zone)
  const offsets = new Set([-2,-1,0,1,2].map(d => {const nearby = wall + d * DAY; return zoneWallTime(fmt,nearby) - nearby}))
  const matches = [...offsets].map(offset => wall - offset).filter(ms => Number.isFinite(ms) && zoneWallTime(fmt,ms) === wall).sort((a,b) => a-b)
  if (!matches.length) throw Error('This local time does not exist in the selected zone. Choose a time outside the clock change.')
  return matches[overlap === 'Later' ? matches.length - 1 : 0]
}
const dateNotes = {notes:'Dates use the Gregorian calendar. Date-only calculations count calendar days independently of daylight-saving changes.'}

export function unixTool(category: string, slug: string) {
  return tool(category,'Unix timestamp converter','Convert between a Unix epoch timestamp and an exact UTC date and time.',
    [sel('mode','Conversion',['Timestamp to UTC','UTC to timestamp']),txt('stamp','Unix timestamp','1709164800'),sel('unit','Timestamp unit',['Seconds','Milliseconds']),txt('iso','UTC date and time','2024-02-29T00:00:00.000Z')],
    'Unix time counts seconds or milliseconds since 1970-01-01 at 00:00 UTC. Negative timestamps represent earlier instants.',
    v => {
      const seconds = v.unit === 'Seconds'
      if (v.mode === 'Timestamp to UTC') {
        if (!/^-?\d{1,15}$/.test(v.stamp)) throw Error('Enter a whole-number timestamp.')
        const ms = Number(v.stamp) * (seconds ? 1000 : 1)
        dayString(Math.floor(ms/DAY))
        return out('UTC date and time',new Date(ms).toISOString())
      }
      const match = /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d):([0-5]\d)(?:\.(\d{1,3}))?Z$/.exec(v.iso)
      if (!match) throw Error('Use UTC ISO format, for example 2024-02-29T00:00:00.000Z.')
      parseDay(match[1])
      const ms = Date.parse(v.iso)
      return out('Unix timestamp',String(seconds ? Math.floor(ms / 1000) : ms),v.unit.toLowerCase())
    },{slug,keywords:'epoch posix datetime UTC timestamp',notes:'Leap seconds are excluded. Seconds output rounds down to the beginning of the second.'})
}

export const dates: Tool[] = [
  tool('dates','Age calculator','Find completed years and the number of days since a birthday.',
    [birth, reference],'Compare the reference date with the birthday anniversary in that year. Subtract one year if the anniversary is still ahead.',
    v => {
      const elapsed = parseDay(v.reference) - parseDay(v.birth)
      if (elapsed < 0) throw Error('The reference date must be on or after the date of birth.')
      const year = Number(v.reference.slice(0,4))
      const age = year - Number(v.birth.slice(0,4)) - Number(v.reference < anniversary(v.birth,year))
      return out('Completed age',age,'years',[['Calendar days lived',elapsed]])
    },{notes:'In non-leap years the February 29 anniversary is treated as February 28. Legal age conventions may differ.'}),
  tool('dates','Birthday countdown','Count calendar days until a birthday, including an anniversary that falls today.',
    [birth,reference],'Find the birthday anniversary in the reference year. Move to the following year if it has already passed.',
    v => {
      const day = parseDay(v.reference)
      if (day < parseDay(v.birth)) throw Error('The reference date must be on or after birth.')
      const year = Number(v.reference.slice(0,4))
      let next = anniversary(v.birth,year)
      if (next < v.reference) next = anniversary(v.birth,year+1)
      return out('Days to birthday',parseDay(next)-day,'days',[['Birthday',next]])
    },{notes:'February 29 birthdays use February 28 in non-leap years. On the birthday itself, the countdown is zero.'}),
  tool('dates','Date difference calculator','Measure the signed distance between two calendar dates.',
    [start,end],'Subtract the start day number from the end day number. Earlier end dates yield a negative interval.',
    v => {const d=parseDay(v.end)-parseDay(v.start); return out('Date difference',d,'days',[['Complete weeks',Math.trunc(d/7)],['Remaining days',d%7]])},dateNotes),
  tool('dates','Days between dates','Count the days in an ordered interval with your choice of endpoint convention.',
    [start,end,sel('include','Count end date',['No','Yes'])],'Subtract dates to count the half-open interval starting on the first day. Add one when including the final day.',
    v => {const d=parseDay(v.end)-parseDay(v.start); if(d<0) throw Error('End date must be on or after start date.'); return out('Days in interval',d+Number(v.include==='Yes'),'days')},dateNotes),
  tool('dates','Date addition and subtraction','Move a calendar date forwards or backwards by a whole number of days or weeks.',
    [start,sel('operation','Direction',['Add','Subtract']),n('amount','Amount',30,0,3650000,1),sel('unit','Unit',['Days','Weeks'])],
    'Convert weeks to seven days. Add or subtract this interval from the start date.',
    v => out('Resulting date',dayString(parseDay(v.start)+(v.operation==='Add'?1:-1)*Number(v.amount)*(v.unit==='Weeks'?7:1))),dateNotes),
  tool('dates','Working days calculator','Count Monday through Friday between two dates, including both endpoints.',
    [start,end,txt('holidays','Excluded dates (space-separated, or none)','none')],
    'Each complete week adds five weekdays. Check the remaining dates and remove distinct weekday holidays inside the interval.',
    v => {
      const from=parseDay(v.start), to=parseDay(v.end)
      if(to<from) throw Error('End date must be on or after start date.')
      const length=to-from+1
      const weekday=(d:number)=>{const w=new Date(d*DAY).getUTCDay(); return w!==0 && w!==6}
      let work=Math.floor(length/7)*5
      for(let d=to-length%7+1;d<=to;d++) if(weekday(d)) work++
      const input=v.holidays.trim()
      const holidays = new Set(input && input.toLowerCase()!=='none' ? input.split(/[\s,]+/).map(parseDay) : [])
      const excluded=[...holidays].filter(d=>d>=from&&d<=to&&weekday(d)).length
      return out('Working days',work-excluded,'days',[['Weekday holidays',excluded],['Calendar days',length]])
    },{notes:'The workweek is Monday to Friday. Enter local or company holidays as YYYY-MM-DD.'}),
  tool('dates','Time duration calculator','Measure elapsed hours and minutes across one or more calendar days.',
    [start,clockField('startTime','Start time','09:00'),calendarField('finish','Finish date',todayString),clockField('endTime','Finish time','17:30')],
    'Convert each date and clock time to minutes on a uniform day, then subtract the start from the finish.',
    v => {
      const total=(parseDay(v.finish)-parseDay(v.start))*1440+minutes(v.endTime)-minutes(v.startTime)
      if(total<0) throw Error('Finish must be on or after the start. Select the next date for an overnight interval.')
      return out('Elapsed time',Math.floor(total/60)+' h '+total%60+' min','',[['Total minutes',total]])
    },{notes:'Wall-clock duration assumes 24-hour days. Convert to UTC before comparing instants across a daylight-saving change.'}),
  tool('dates','Hours and minutes calculator','Convert a duration into total minutes and decimal hours.',
    [n('hours','Whole hours',2,0,1000000,1),n('minutes','Minutes',45,0,1000000,1)],
    'Multiply whole hours by 60 and add the minutes. Divide the total by 60 for decimal hours.',
    v => {const total=Number(v.hours)*60+Number(v.minutes);return out('Total minutes',total,'min',[['Decimal hours',total/60],['Normalized duration',Math.floor(total/60)+' h '+total%60+' min']])}),
  tool('dates','Countdown calculator','Find the time remaining from a reference moment to an event in UTC.',
    [calendarField('from','Reference date (UTC)',todayString),clockField('fromTime','Reference time (UTC)','12:00'),calendarField('target','Event date (UTC)',dayString(today+7)),clockField('at','Event time (UTC)','18:30')],
    'Subtract the two UTC instants. Divide total minutes into full days, hours and remaining minutes.',
    v => {
      const total=(parseDay(v.target)-parseDay(v.from))*1440+minutes(v.at)-minutes(v.fromTime)
      if(total<0) throw Error('The event precedes the reference time.')
      return out('Time remaining',Math.floor(total/1440)+' d '+Math.floor(total%1440/60)+' h '+total%60+' min','',[['Total hours',total/60]])
    },{notes:'This is a countdown between the two entered UTC times. Change the reference time to update the interval.'}),
  tool('dates','Time zone converter','Convert a local date and time between browser-supported IANA time zones.',
    [start,clockField('time','Local time','12:30'),txt('from','Source time zone','Asia/Kolkata'),txt('to','Destination time zone','Europe/London'),sel('overlap','Repeated clock time',['Earlier','Later'])],
    'Resolve the source wall-clock time using the date-specific time-zone offset. Format that instant with the destination zone’s rules.',
    v => {const instant=toInstant(v.start,v.time,v.from.trim(),v.overlap);return out('Destination time',zoneFormatter(v.to.trim()).format(instant),'',[['Destination zone',v.to],['UTC',new Date(instant).toISOString()]])},
    {notes:'When clocks move backward, select the earlier or later occurrence. Skipped local times are rejected. Historical rules depend on the browser’s time-zone database.'}),
  tool('dates','Leap year calculator','Check whether a Gregorian calendar year includes February 29.',
    [n('year','Year',2028,1,9999,1)],'A year divisible by four is a leap year unless it is divisible by 100. Years divisible by 400 are always leap years.',
    v => {const yes=leap(Number(v.year));return out('Year type',yes?'Leap year':'Common year','',[['Days in February',yes?29:28],['Days in year',yes?366:365]])}),
  unixTool('dates','unix-timestamp-converter'),
]

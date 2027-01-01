// NIST DAYTIME response parser; the asterisk marks time of reception.
export function parseDaytime(text){
  const m=text.match(/\b(\d{5}) (\d\d)-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d) \d\d ([012]) (\d) (\d+(?:\.\d+)?) UTC\(NIST\) \*/);
  if(!m||m[9]!=='0')throw Error('Invalid or unhealthy NIST response');
  const [mjd,yy,month,day,hour,minute,second,leap,,advance]=m.slice(1).map(Number);
  const midnight=(mjd-40587)*86400000, d=new Date(midnight);
  if(d.getUTCFullYear()%100!==yy||d.getUTCMonth()+1!==month||d.getUTCDate()!==day||hour>23||minute>59||second>59||advance>1000)throw Error('Invalid time fields');
  return {utcMs:midnight+((hour*60+minute)*60+second)*1000-advance,leap,advance};
}

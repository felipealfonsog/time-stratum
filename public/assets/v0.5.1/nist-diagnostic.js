// A GitHub runner measurement is never used as a live browser clock anchor.
export function validateNistDiagnostic(data){
  if(data?.state!=='sampled'||data.host!=='time.nist.gov'||data.transport!=='NTP/UDP'||data.observer!=='GitHub Actions runner'
    ||!Number.isInteger(data.stratum)||data.stratum<1||data.stratum>15
    ||!Number.isFinite(data.sampleUtcMs)||data.sampleUtcMs<Date.UTC(2000,0,1)||data.sampleUtcMs>Date.UTC(2100,0,1)
    ||![data.rttMs,data.uncertaintyMs,data.offsetMs].every(Number.isFinite)||data.rttMs<0||data.rttMs>5000||data.uncertaintyMs<0)throw Error('Invalid NIST diagnostic');
  return data;
}

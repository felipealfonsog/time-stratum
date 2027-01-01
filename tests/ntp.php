<?php
declare(strict_types=1);
require __DIR__.'/../src/NtpClient.php';
function check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }
foreach ([1798761600.123, 2085978500.875, 2200000000.25] as $t) {
    check(abs(NtpClient::decode(NtpClient::encode($t),$t)-$t)<0.00001,'NTP era round trip');
}
$t1=1798761600.0;$t4=$t1+0.1;$t2=$t1+0.06;$t3=$t1+0.07;
$origin=NtpClient::encode($t1);
$packet=chr(0x24).chr(1).chr(8).chr(236).pack('NN',0,0).'NIST'.str_repeat("\0",8).$origin.NtpClient::encode($t2).NtpClient::encode($t3);
$r=NtpClient::parse($packet,$origin,$t1,$t4);
check(abs($r['offsetMs']-15)<0.01,'offset');
check(abs($r['rttMs']-90)<0.01,'delay');
foreach ([$packet[0].chr(0).substr($packet,2),chr(0xe4).substr($packet,1),substr($packet,0,24).str_repeat('x',8).substr($packet,32),substr($packet,0,47)] as $invalid) {
    $rejected=false;try { NtpClient::parse($invalid,$origin,$t1,$t4); } catch(RuntimeException $e) { $rejected=true; }
    check($rejected,'malformed response rejected');
}
echo "NTP packet tests passed\n";

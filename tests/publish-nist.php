<?php
declare(strict_types=1);
require __DIR__.'/../src/NtpClient.php';
$base=['host'=>'time.nist.gov','transport'=>'NTP/UDP','observer'=>'GitHub Actions runner'];
try {
    $sample=(new NtpClient())->query('time.nist.gov');
    $out=$base+['state'=>'sampled','sampleUtcMs'=>$sample['sampleWallMs']+$sample['offsetMs'],
        'stratum'=>$sample['stratum'],'rttMs'=>$sample['rttMs'],'uncertaintyMs'=>$sample['uncertaintyMs'],
        'offsetMs'=>$sample['offsetMs']];
} catch(Throwable $e) {
    $out=$base+['state'=>'unavailable','attemptedUtcMs'=>microtime(true)*1000];
}
echo json_encode($out,JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR).PHP_EOL;

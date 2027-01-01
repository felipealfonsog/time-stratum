<?php
declare(strict_types=1);
$start = hrtime(true);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
require_once __DIR__.'/../../src/TimeService.php';
$sources = require __DIR__.'/../../config/servers.php';
$id = $_GET['source']??'nist';
if ($_SERVER['REQUEST_METHOD']!=='GET' || !is_string($id) || !isset($sources[$id])) {
    http_response_code(400); echo json_encode(['error'=>'Invalid request']); exit;
}
try {
    $cache = getenv('TIME_STRATUM_CACHE_DIR') ?: sys_get_temp_dir().'/time-stratum-'.substr(hash('sha256',__DIR__),0,16);
    $sample = (new TimeService($sources,$cache))->select($id,($_GET['fallback']??'1')==='1');
    if (!$sample) throw new RuntimeException('No valid upstream sample');
    $sendMono = hrtime(true);
    $age = ($sendMono-$sample['sampleMonoNs'])/1e6;
    $send = $sample['sampleWallMs']+$sample['offsetMs']+$age;
    $receive = $send-($sendMono-$start)/1e6;
    echo json_encode(['state'=>$sample['state'],'requested'=>$id,'source'=>$sample['id'],
        'host'=>$sample['host'],'timescale'=>$sample['timescale'],
        'receiveMs'=>$receive,'sendMs'=>$send,'sampleAgeMs'=>$age,
        'ntpRttMs'=>$sample['rttMs'],'stratum'=>$sample['stratum'],'leap'=>$sample['leap'],
        'upstreamOffsetMs'=>$sample['offsetMs'],
        'uncertaintyMs'=>$sample['uncertaintyMs']+$age*0.0001], JSON_THROW_ON_ERROR);
} catch (Throwable $e) {
    http_response_code(503);
    echo json_encode(['state'=>'unavailable','error'=>'No valid NTP reference available']);
}

<?php
declare(strict_types=1);
require_once __DIR__.'/NtpClient.php';

final class TimeService {
    public function __construct(private array $sources, private string $cacheDir) {}

    private function sample(string $id): ?array {
        $source = $this->sources[$id];
        if (!is_dir($this->cacheDir) && !@mkdir($this->cacheDir,0700,true) && !is_dir($this->cacheDir))
            throw new RuntimeException('Cache unavailable');
        $fp = fopen($this->cacheDir.'/'.hash('sha256',$id.'|'.$source['host']).'.json','c+');
        if (!$fp) throw new RuntimeException('Cache unavailable');
        try {
            if (!flock($fp,LOCK_EX)) throw new RuntimeException('Cache lock failed');
            $record = json_decode(stream_get_contents($fp),true) ?: [];
            $now = microtime(true);
            $poll = max(256,(int)($source['poll']??256));
            $previous = $record['sample']??null;
            if ($previous && self::age($previous) === null) $previous = null;
            $last = $record['attempt']??0;
            if ($now-$last >= $poll || $last>$now+30) {
                // Hold the lock through the query: concurrent visitors never multiply upstream traffic.
                $record = ['attempt'=>$now,'sample'=>$previous,'failed'=>false];
                try {
                    $record['sample'] = (new NtpClient())->query($source['host']);
                } catch (Throwable $e) { $record['failed'] = true; }
                rewind($fp); ftruncate($fp,0);
                fwrite($fp,json_encode($record,JSON_THROW_ON_ERROR)); fflush($fp);
            }
            $sample = $record['sample']??null;
            $age = $sample ? self::age($sample) : null;
            if ($age === null || $age>3600000) return null;
            return $sample + ['id'=>$id,'host'=>$source['host'],'timescale'=>$source['timescale'],
                'ageMs'=>$age,'state'=>(!empty($record['failed']) || $age>($poll+30)*1000)?'holdover':'synchronized'];
        } finally { flock($fp,LOCK_UN); fclose($fp); }
    }

    public static function age(array $sample): ?float {
        $age = (hrtime(true)-$sample['sampleMonoNs'])/1e6;
        $wallAge = microtime(true)*1000-$sample['sampleWallMs'];
        // Discard inconsistent anchors (e.g. changed host, reboot, clock step).
        return $age>=0 && abs($wallAge-$age)<30000 ? $age : null;
    }

    public function select(string $id, bool $fallback): ?array {
        $first = $this->sample($id);
        if ($first && $first['state']==='synchronized') return $first;
        if ($fallback) {
             $attempts = 0;
            foreach ($this->sources as $other=>$source) {
                if ($other===$id || ($source['fallback']??true)===false || $source['timescale']!==$this->sources[$id]['timescale']) continue;
                if ($attempts++ >= 2) break;
                $candidate = $this->sample($other);
                if ($candidate && $candidate['state']==='synchronized') return $candidate;
            }
        }
        return $first;
    }
}

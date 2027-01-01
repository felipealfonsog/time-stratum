<?php
declare(strict_types=1);

final class NtpClient {
    private const EPOCH = 2208988800;
    private const ERA = 4294967296;

    public static function encode(float $unix): string {
        $ntp = $unix + self::EPOCH;
        $whole = floor($ntp);
        return pack('NN', (int)fmod($whole, self::ERA), (int)floor(($ntp - $whole) * self::ERA));
    }

    public static function decode(string $bytes, float $near): float {
        $p = unpack('Nsec/Nfrac', $bytes);
        $base = $p['sec'] - self::EPOCH + $p['frac'] / self::ERA;
        return $base + round(($near - $base) / self::ERA) * self::ERA;
    }

    public static function parse(string $packet, string $origin, float $t1, float $t4): array {
        if (strlen($packet) < 48) throw new RuntimeException('Short NTP response');
        $flags = ord($packet[0]);
        $leap = $flags >> 6;
        $version = ($flags >> 3) & 7;
        $stratum = ord($packet[1]);
        if ($leap === 3 || !in_array($version, [3,4], true) || ($flags & 7) !== 4)
            throw new RuntimeException('Invalid or unsynchronized NTP server');
        if ($stratum < 1 || $stratum > 15) throw new RuntimeException('Kiss-of-death or invalid stratum');
        if (!hash_equals($origin, substr($packet, 24, 8))) throw new RuntimeException('Origin mismatch');
        $r = substr($packet,32,8); $s = substr($packet,40,8);
        if ($r === str_repeat("\0",8) || $s === str_repeat("\0",8)) throw new RuntimeException('Missing timestamp');
        $t2 = self::decode($r,$t4); $t3 = self::decode($s,$t4);
        $delay = ($t4-$t1)-($t3-$t2);
        if ($t3 < $t2 || $delay < -0.002 || $delay > 5) throw new RuntimeException('Implausible NTP delay');
        $delay = max(0,$delay);
        $offset = (($t2-$t1)+($t3-$t4))/2;
        $rd = unpack('N',substr($packet,4,4))[1];
        if ($rd >= 2147483648) $rd -= 4294967296;
        $disp = unpack('N',substr($packet,8,4))[1]/65536;
        $rootDelay = $rd/65536;
        return ['offsetMs'=>$offset*1000,'rttMs'=>$delay*1000,'stratum'=>$stratum,
            'leap'=>$leap,'rootDispersionMs'=>$disp*1000,'rootDelayMs'=>$rootDelay*1000,
            'uncertaintyMs'=>($delay/2+max(0,$rootDelay)/2+$disp)*1000];
    }

    public function query(string $host): array {
        $socket = @stream_socket_client('udp://'.$host.':123', $errno, $error, 2);
        if (!$socket) throw new RuntimeException('NTP connection unavailable');
        try {
            stream_set_timeout($socket,2);
            $t1 = microtime(true);
            $m1 = hrtime(true);
            $origin = self::encode($t1);
            $request = chr(0x23).str_repeat("\0",39).$origin;
            if (fwrite($socket,$request) !== 48) throw new RuntimeException('NTP write failed');
            $packet = fread($socket,512);
            $m4 = hrtime(true);
            $t4 = $t1 + ($m4-$m1)/1e9;
            if ($packet === false || strlen($packet)<48) throw new RuntimeException('NTP timeout');
            // Reject local wall-clock steps during a measurement.
            if (abs(microtime(true)-$t4)>0.05) throw new RuntimeException('Backend clock changed');
            return self::parse($packet,$origin,$t1,$t4) + [
                'sampleWallMs'=>$t4*1000,'sampleMonoNs'=>$m4
            ];
        } finally { fclose($socket); }
    }
}

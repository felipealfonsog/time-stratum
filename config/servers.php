<?php
// Only trusted operators may edit this allowlist. Never accept arbitrary hosts from HTTP requests.
return [
    'nist' => ['host' => 'time.nist.gov', 'label' => 'NIST', 'timescale' => 'UTC', 'poll' => 256],
    'cloudflare' => ['host' => 'time.cloudflare.com', 'label' => 'Cloudflare', 'timescale' => 'UTC', 'poll' => 256],
    'pool' => ['host' => 'pool.ntp.org', 'label' => 'NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'google' => ['host' => 'time.google.com', 'label' => 'Google', 'timescale' => 'Leap-smear', 'poll' => 256],
    // 'custom' => ['host' => 'ntp.example.org', 'label' => 'My server', 'timescale' => 'UTC', 'poll' => 256],
];

<?php
// Only trusted operators may edit this allowlist. Never accept arbitrary hosts from HTTP requests.
return [
    'nist' => ['host' => 'time.nist.gov', 'label' => 'USA · NIST', 'timescale' => 'UTC', 'poll' => 256],
    'nrc' => ['host' => 'time.nrc.ca', 'label' => 'Canada · NRC', 'timescale' => 'UTC', 'poll' => 256],
    'nrc-chu' => ['host' => 'time.chu.nrc.ca', 'label' => 'Canada · NRC CHU', 'timescale' => 'UTC', 'poll' => 256],
    'ptb' => ['host' => 'ptbtime1.ptb.de', 'label' => 'Germany · PTB', 'timescale' => 'UTC', 'poll' => 256],
    'ptb2' => ['host' => 'ptbtime2.ptb.de', 'label' => 'Germany · PTB 2', 'timescale' => 'UTC', 'poll' => 256],
    'npl' => ['host' => 'ntp1.npl.co.uk', 'label' => 'United Kingdom · NPL', 'timescale' => 'UTC', 'poll' => 256],
    'metas' => ['host' => 'ntp.metas.ch', 'label' => 'Switzerland · METAS', 'timescale' => 'UTC', 'poll' => 256],
    'nict' => ['host' => 'ntp.nict.jp', 'label' => 'Japan · NICT', 'timescale' => 'UTC', 'poll' => 256],
    'brazil' => ['host' => 'a.st1.ntp.br', 'label' => 'Brazil · NTP.br', 'timescale' => 'UTC', 'poll' => 256],
    'cloudflare' => ['host' => 'time.cloudflare.com', 'label' => 'Cloudflare public NTP (optional)', 'timescale' => 'UTC', 'poll' => 256],
    'pool' => ['host' => 'pool.ntp.org', 'label' => 'Global NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'cl' => ['host' => 'cl.pool.ntp.org', 'label' => 'Chile · NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'au' => ['host' => 'au.pool.ntp.org', 'label' => 'Australia · NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'nz' => ['host' => 'nz.pool.ntp.org', 'label' => 'New Zealand · NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'za' => ['host' => 'za.pool.ntp.org', 'label' => 'South Africa · NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'eu' => ['host' => 'europe.pool.ntp.org', 'label' => 'Europe · NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'asia' => ['host' => 'asia.pool.ntp.org', 'label' => 'Asia · NTP Pool', 'timescale' => 'UTC (server dependent)', 'poll' => 256],
    'msl' => ['host' => 'pool.msltime.measurement.govt.nz', 'label' => 'New Zealand · MSL (NZ networks only)', 'timescale' => 'UTC', 'poll' => 256, 'fallback' => false],
    'google' => ['host' => 'time.google.com', 'label' => 'Google', 'timescale' => 'Leap-smear', 'poll' => 256],
    // 'custom-ntp' => ['host' => 'ntp.example.org', 'label' => 'My server', 'timescale' => 'UTC', 'poll' => 256],
];

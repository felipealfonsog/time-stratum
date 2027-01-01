<?php
declare(strict_types=1);
require __DIR__.'/../src/NtpClient.php';
// Opt-in only; performs one real query. Respect provider polling policies.
try { echo json_encode((new NtpClient())->query('time.nist.gov'),JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR).PHP_EOL; }
catch(Throwable $e){fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);}

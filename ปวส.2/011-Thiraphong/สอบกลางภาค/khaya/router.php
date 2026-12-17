<?php // ใช้กับ: php -S localhost:8000 router.php  (กันการดาวน์โหลดฐานข้อมูล)
$p = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
if (preg_match('#(^|/)(data|lib)(/|$)#i', $p)) { http_response_code(403); exit('Forbidden'); }
return false;

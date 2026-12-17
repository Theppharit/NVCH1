<?php
require __DIR__ . '/lib/app.php';
check_csrf();
if ($_SERVER['REQUEST_METHOD'] === 'POST') { $_SESSION = []; session_destroy(); }
go('index.php');
